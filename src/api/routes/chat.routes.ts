/**
 * 聊天 API 路由
 * 提供生成內容、流式生成和 Token 計數功能
 */

import express, { Router, Request, Response } from 'express';
import { Logger } from '@/utils/logger.js';
import { GeminiCrawler } from '@/core/gemini-crawler.js';
import { ConversationStore } from '@/storage/conversation-store.js';
import {
  GenerateContentRequestSchema,
  CountTokensRequestSchema,
} from '@/api/schemas/chat-schemas.js';
import { asyncHandler } from '@/api/middlewares/error-handler.js';
import { validateModelParameter } from '@/api/middlewares/validator.js';
import { getModelDisplayName } from '@/api/routes/models.routes.js';

const logger = Logger.createLogger('ChatRoutes');

/**
 * 創建聊天路由
 * @param crawler Gemini 爬蟲實例
 * @param conversationStore 對話存儲實例
 * @returns Express 路由
 */
export function createChatRoutes(
  crawler: GeminiCrawler,
  conversationStore: ConversationStore
): Router {
  const router = express.Router();

  /**
   * POST /v1/models/:model:generateContent
   * :model 可含斜線，例如 models/gemini-2.0-flash-exp
   */
  router.post(
    '/v1/models/:model([^:]+)\\:generateContent',
    validateModelParameter,
    asyncHandler(async (req: Request, res: Response) => {
      try {
        // 驗證請求格式
        const requestData = GenerateContentRequestSchema.parse(req.body);
        const { model } = req.params;
        const conversationId = req.query.conversationId as string | undefined;

        logger.info('Generate content request', {
          model,
          contentLength: (requestData.contents[0]?.parts[0] as any)?.text?.length || 0,
          conversationId,
        });

        // 檢查爬蟲是否已初始化
        if (!crawler.isReady()) {
          logger.error('Crawler not ready');
          res.status(503).json({
            code: 503,
            message: 'Service not available: Crawler not initialized',
            status: 'error',
          });
          return;
        }

        // 提取消息文本
        const textPart = requestData.contents[0]?.parts.find(
          (part) => 'text' in part
        );
        const messageText = (textPart as any)?.text;

        if (!messageText) {
          logger.warn('No text content in request');
          res.status(400).json({
            code: 400,
            message: 'Request must contain at least one text part',
            status: 'error',
          });
          return;
        }

        // 發送消息（若指定 model 會先切換頁面上的模式再發送）
        const modelDisplayName = getModelDisplayName(model) ?? undefined;
        const effectiveConversationId = conversationId ?? 'default';
        const response = await crawler.sendMessage(messageText, {
          conversationId: effectiveConversationId,
          timeout: requestData.generationConfig?.maxOutputTokens
            ? Math.max(requestData.generationConfig.maxOutputTokens * 10, 60000)
            : 60000,
          modelDisplayName,
        });

        // 先以「從頁面擷取的完整對話」寫入 store，再從 store 取最後一則 model 作為 API 回傳（避免撈到第一則）
        let responseToReturn = response;
        try {
          const fullConversation = crawler.getLastFullConversation();
          const toSave =
            fullConversation.length > 0
              ? fullConversation
              : [
                  { role: 'user' as const, content: messageText },
                  { role: 'model' as const, content: response },
                ];
          logger.info('[capture] 寫入 store 前', {
            conversationId: effectiveConversationId,
            messageCount: toSave.length,
            fromPage: fullConversation.length > 0,
          });
          toSave.forEach((m, i) => {
            const snippet = m.content.slice(0, 60).replace(/\n/g, ' ');
            logger.info(`[capture] 即將寫入[${i}] ${m.role} len=${m.content.length}`, { snippet });
          });
          await conversationStore.setConversationMessages(
            effectiveConversationId,
            toSave,
            'API 對話'
          );
          logger.info('[capture] 已寫入 store', {
            conversationId: effectiveConversationId,
            messageCount: toSave.length,
          });
          // 從剛寫入的對話取最後一則 model 作為回傳內容
          const lastModel = toSave.filter((m) => m.role === 'model').pop();
          if (lastModel?.content) responseToReturn = lastModel.content;
        } catch (saveError) {
          const errorMsg = saveError instanceof Error ? saveError.message : String(saveError);
          logger.warn('Failed to save conversation', {
            conversationId: effectiveConversationId,
            error: errorMsg,
          });
        }

        // 構建響應（使用從 store 取出的最後一則）
        const generateResponse = {
          candidates: [
            {
              content: {
                role: 'model',
                parts: [{ text: responseToReturn }],
              },
              finishReason: 'STOP',
              index: 0,
            },
          ],
          usageMetadata: {
            promptTokenCount: Math.ceil(messageText.length / 4),
            candidatesTokenCount: Math.ceil(responseToReturn.length / 4),
            totalTokenCount: Math.ceil((messageText.length + responseToReturn.length) / 4),
          },
        };

        logger.info('Content generated successfully', {
          model,
          responseLength: responseToReturn.length,
          conversationId,
        });

        res.json(generateResponse);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error('Failed to generate content', {
          error: errorMsg,
          path: req.path,
        });

        // Zod 驗證錯誤已由上層處理，這裡處理其他錯誤
        if (error instanceof Error && error.message.includes('validation')) {
          res.status(400).json({
            code: 400,
            message: 'Invalid request format',
            status: 'error',
            details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
          });
          return;
        }

        res.status(500).json({
          code: 500,
          message: 'Failed to generate content',
          status: 'error',
          details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
        });
      }
    })
  );

  /**
   * POST /v1/models/:model:streamGenerateContent
   * :model 可含斜線，例如 models/gemini-2.0-flash-exp
   */
  router.post(
    '/v1/models/:model([^:]+)\\:streamGenerateContent',
    validateModelParameter,
    asyncHandler(async (req: Request, res: Response) => {
      try {
        // 驗證請求格式
        const requestData = GenerateContentRequestSchema.parse(req.body);
        const { model } = req.params;
        const conversationId = req.query.conversationId as string | undefined;
        const effectiveConversationId = conversationId ?? 'default';

        logger.info('Stream content request', {
          model,
          conversationId: effectiveConversationId,
        });

        // 檢查爬蟲是否已初始化
        if (!crawler.isReady()) {
          logger.error('Crawler not ready for streaming');
          res.status(503).json({
            code: 503,
            message: 'Service not available: Crawler not initialized',
            status: 'error',
          });
          return;
        }

        // 提取消息文本
        const textPart = requestData.contents[0]?.parts.find(
          (part) => 'text' in part
        );
        const messageText = (textPart as any)?.text;

        if (!messageText) {
          res.status(400).json({
            code: 400,
            message: 'Request must contain at least one text part',
            status: 'error',
          });
          return;
        }

        // 設置 SSE 響應頭
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('Access-Control-Allow-Origin', '*');

        // 發送消息（若指定 model 會先切換頁面上的模式）
        const modelDisplayName = getModelDisplayName(model) ?? undefined;
        await crawler.sendMessage(messageText, {
          conversationId: effectiveConversationId,
          timeout: requestData.generationConfig?.maxOutputTokens
            ? Math.max(requestData.generationConfig.maxOutputTokens * 10, 60000)
            : 60000,
          modelDisplayName,
        });

        // 先寫入 store，再從 store 取最後一則 model 作為流式回傳內容
        let responseToStream = '';
        try {
          const fullConversation = crawler.getLastFullConversation();
          const toSave =
            fullConversation.length > 0
              ? fullConversation
              : [
                  { role: 'user' as const, content: messageText },
                  { role: 'model' as const, content: '' },
                ];
          await conversationStore.setConversationMessages(
            effectiveConversationId,
            toSave,
            'API 對話'
          );
          const lastModel = toSave.filter((m) => m.role === 'model').pop();
          if (lastModel?.content) responseToStream = lastModel.content;
        } catch (saveError) {
          const errorMsg = saveError instanceof Error ? saveError.message : String(saveError);
          logger.warn('Failed to save streamed conversation', {
            conversationId: effectiveConversationId,
            error: errorMsg,
          });
        }

        // 流式發送響應（分塊，使用從 store 取出的最後一則）
        const chunkSize = 50;
        let sentChars = 0;
        while (sentChars < responseToStream.length) {
          const chunk = responseToStream.substring(sentChars, sentChars + chunkSize);
          sentChars += chunkSize;
          const data = {
            candidates: [
              {
                content: {
                  role: 'model',
                  parts: [{ text: chunk }],
                },
                finishReason: sentChars >= responseToStream.length ? 'STOP' : null,
                index: 0,
              },
            ],
          };
          res.write(`data: ${JSON.stringify(data)}\n\n`);
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        logger.info('Stream completed successfully', {
          model,
          responseLength: responseToStream.length,
          conversationId: effectiveConversationId,
        });

        res.end();
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error('Failed to stream content', {
          error: errorMsg,
        });

        // 如果尚未發送響應頭，返回錯誤
        if (!res.headersSent) {
          res.status(500).json({
            code: 500,
            message: 'Failed to stream content',
            status: 'error',
            details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
          });
        } else {
          // 流式傳輸已開始，只能寫入事件
          res.write(
            `data: ${JSON.stringify({
              error: 'Stream interrupted',
            })}\n\n`
          );
          res.end();
        }
      }
    })
  );

  /**
   * POST /v1/models/:model:countTokens
   * :model 可含斜線，例如 models/gemini-2.0-flash-exp
   */
  router.post(
    '/v1/models/:model([^:]+)\\:countTokens',
    validateModelParameter,
    asyncHandler(async (req: Request, res: Response) => {
      try {
        // 驗證請求格式
        const requestData = CountTokensRequestSchema.parse(req.body);
        const { model } = req.params;

        logger.info('Count tokens request', { model });

        // 簡單的 Token 計算（基於字符數）
        let totalTokens = 0;

        for (const content of requestData.contents) {
          for (const part of content.parts) {
            if ('text' in part) {
              // 假設 1 token = 4 個字符
              totalTokens += Math.ceil(part.text.length / 4);
            }
          }
        }

        logger.info('Tokens counted successfully', {
          model,
          totalTokens,
        });

        res.json({
          totalTokens,
        });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error('Failed to count tokens', {
          error: errorMsg,
        });

        res.status(400).json({
          code: 400,
          message: 'Invalid request format',
          status: 'error',
          details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
        });
      }
    })
  );

  return router;
}

export default createChatRoutes;
