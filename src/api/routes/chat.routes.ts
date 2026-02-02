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
import { v4 as uuidv4 } from 'uuid';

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
   * 同步生成內容端點
   */
  router.post(
    '/v1/models/:model\\:generateContent',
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

        // 發送消息
        const response = await crawler.sendMessage(messageText, {
          conversationId,
          timeout: requestData.generationConfig?.maxOutputTokens
            ? Math.max(requestData.generationConfig.maxOutputTokens * 10, 60000)
            : 60000,
        });

        // 保存對話
        if (conversationId) {
          try {
            const userMessage = {
              id: uuidv4(),
              role: 'user',
              content: messageText,
              timestamp: Date.now(),
            };

            const modelMessage = {
              id: uuidv4(),
              role: 'model',
              content: response,
              timestamp: Date.now(),
            };

            await conversationStore.addMessage(conversationId, userMessage);
            await conversationStore.addMessage(conversationId, modelMessage);

            logger.debug('Messages saved to conversation', {
              conversationId,
              messageCount: 2,
            });
          } catch (saveError) {
            const errorMsg = saveError instanceof Error ? saveError.message : String(saveError);
            logger.warn('Failed to save messages to conversation', {
              conversationId,
              error: errorMsg,
            });
            // 不因為保存失敗而中斷流程
          }
        }

        // 構建響應
        const generateResponse = {
          candidates: [
            {
              content: {
                role: 'model',
                parts: [{ text: response }],
              },
              finishReason: 'STOP',
              index: 0,
            },
          ],
          usageMetadata: {
            promptTokenCount: Math.ceil(messageText.length / 4),
            candidatesTokenCount: Math.ceil(response.length / 4),
            totalTokenCount: Math.ceil((messageText.length + response.length) / 4),
          },
        };

        logger.info('Content generated successfully', {
          model,
          responseLength: response.length,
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
   * 流式生成內容端點
   */
  router.post(
    '/v1/models/:model\\:streamGenerateContent',
    validateModelParameter,
    asyncHandler(async (req: Request, res: Response) => {
      try {
        // 驗證請求格式
        const requestData = GenerateContentRequestSchema.parse(req.body);
        const { model } = req.params;
        const conversationId = req.query.conversationId as string | undefined;

        logger.info('Stream content request', {
          model,
          conversationId,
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

        // 發送消息並流式輸出
        const response = await crawler.sendMessage(messageText, {
          conversationId,
          timeout: requestData.generationConfig?.maxOutputTokens
            ? Math.max(requestData.generationConfig.maxOutputTokens * 10, 60000)
            : 60000,
        });

        // 流式發送響應（分塊）
        const chunkSize = 50;
        let sentChars = 0;

        while (sentChars < response.length) {
          const chunk = response.substring(sentChars, sentChars + chunkSize);
          sentChars += chunkSize;

          const data = {
            candidates: [
              {
                content: {
                  role: 'model',
                  parts: [{ text: chunk }],
                },
                finishReason: sentChars >= response.length ? 'STOP' : null,
                index: 0,
              },
            ],
          };

          res.write(`data: ${JSON.stringify(data)}\n\n`);

          // 模擬流式延遲
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        // 保存對話
        if (conversationId) {
          try {
            const userMessage = {
              id: uuidv4(),
              role: 'user',
              content: messageText,
              timestamp: Date.now(),
            };

            const modelMessage = {
              id: uuidv4(),
              role: 'model',
              content: response,
              timestamp: Date.now(),
            };

            await conversationStore.addMessage(conversationId, userMessage);
            await conversationStore.addMessage(conversationId, modelMessage);
          } catch (saveError) {
            const errorMsg = saveError instanceof Error ? saveError.message : String(saveError);
            logger.warn('Failed to save streamed messages', {
              conversationId,
              error: errorMsg,
            });
          }
        }

        logger.info('Stream completed successfully', {
          model,
          responseLength: response.length,
          conversationId,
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
   * 計數 Token 端點
   */
  router.post(
    '/v1/models/:model\\:countTokens',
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
