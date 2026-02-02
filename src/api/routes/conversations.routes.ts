/**
 * 對話管理 API 路由
 * 提供對話的 CRUD 操作和相關管理功能
 */

import express, { Router, Request, Response, NextFunction } from 'express';
import { Logger } from '@/utils/logger.js';
import { ConversationStore } from '@/storage/conversation-store.js';
import {
  Conversation,
  ConversationMessage,
  QueryFilter,
} from '@/types/storage.types.js';
import { v4 as uuidv4 } from 'uuid';

const logger = Logger.createLogger('ConversationRoutes');

/**
 * 創建對話管理路由
 * @param conversationStore 對話存儲實例
 * @returns Express 路由
 */
export function createConversationRoutes(
  conversationStore: ConversationStore
): Router {
  const router = express.Router();

  /**
   * 處理錯誤的中間件
   */
  const handleError = (
    error: unknown,
    res: Response,
    context: string
  ): void => {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(`${context} failed`, { error: errorMsg });

    if (error instanceof Error && error.message.includes('not found')) {
      res.status(404).json({
        code: 404,
        message: error.message,
        status: 'error',
      });
    } else {
      res.status(500).json({
        code: 500,
        message: 'Internal server error',
        status: 'error',
        details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
      });
    }
  };

  /**
   * GET /v1/conversations
   * 列出所有對話
   */
  router.get('/v1/conversations', async (req: Request, res: Response) => {
    try {
      logger.debug('Getting conversations list', { query: req.query });

      // 解析查詢參數
      const filter: QueryFilter = {};

      if (req.query.search) {
        filter.search = String(req.query.search);
      }

      if (req.query.sortBy) {
        filter.sortBy = String(req.query.sortBy) as
          | 'createdAt'
          | 'updatedAt'
          | 'title';
      }

      if (req.query.order) {
        filter.order = String(req.query.order) as 'asc' | 'desc';
      }

      if (req.query.page || req.query.limit) {
        filter.pagination = {
          page: parseInt(String(req.query.page || '1'), 10),
          limit: parseInt(String(req.query.limit || '10'), 10),
        };
      }

      // 列出對話
      const result = await conversationStore.list(filter);

      logger.info('Conversations retrieved successfully', {
        total: result.total,
        returned: result.items.length,
      });

      res.json({
        code: 200,
        message: 'Conversations retrieved successfully',
        status: 'success',
        data: result,
      });
    } catch (error) {
      handleError(error, res, 'Get conversations list');
    }
  });

  /**
   * GET /v1/conversations/:id
   * 獲取對話詳情
   */
  router.get('/v1/conversations/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      logger.debug('Getting conversation details', { id });

      // 驗證 ID
      if (!id) {
        res.status(400).json({
          code: 400,
          message: 'Conversation ID is required',
          status: 'error',
        });
        return;
      }

      // 獲取對話
      const conversation = await conversationStore.get(id);

      if (!conversation) {
        res.status(404).json({
          code: 404,
          message: `Conversation ${id} not found`,
          status: 'error',
        });
        return;
      }

      logger.info('Conversation retrieved successfully', { id });

      res.json({
        code: 200,
        message: 'Conversation retrieved successfully',
        status: 'success',
        data: conversation,
      });
    } catch (error) {
      handleError(error, res, 'Get conversation details');
    }
  });

  /**
   * POST /v1/conversations
   * 創建新對話
   */
  router.post('/v1/conversations', async (req: Request, res: Response) => {
    try {
      const { title, description } = req.body;
      logger.debug('Creating new conversation', { title, description });

      // 驗證請求體
      if (!title) {
        res.status(400).json({
          code: 400,
          message: 'Title is required',
          status: 'error',
        });
        return;
      }

      if (typeof title !== 'string' || title.trim().length === 0) {
        res.status(400).json({
          code: 400,
          message: 'Title must be a non-empty string',
          status: 'error',
        });
        return;
      }

      // 創建對話
      const conversation = await conversationStore.create(
        title,
        description
      );

      logger.info('Conversation created successfully', {
        id: conversation.id,
        title,
      });

      res.status(201).json({
        code: 201,
        message: 'Conversation created successfully',
        status: 'success',
        data: conversation,
      });
    } catch (error) {
      handleError(error, res, 'Create conversation');
    }
  });

  /**
   * DELETE /v1/conversations/:id
   * 刪除對話
   */
  router.delete(
    '/v1/conversations/:id',
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        logger.debug('Deleting conversation', { id });

        // 驗證 ID
        if (!id) {
          res.status(400).json({
            code: 400,
            message: 'Conversation ID is required',
            status: 'error',
          });
          return;
        }

        // 檢查對話是否存在
        const conversation = await conversationStore.get(id);
        if (!conversation) {
          res.status(404).json({
            code: 404,
            message: `Conversation ${id} not found`,
            status: 'error',
          });
          return;
        }

        // 刪除對話
        await conversationStore.delete(id);

        logger.info('Conversation deleted successfully', { id });

        res.json({
          code: 200,
          message: 'Conversation deleted successfully',
          status: 'success',
        });
      } catch (error) {
        handleError(error, res, 'Delete conversation');
      }
    }
  );

  /**
   * PATCH /v1/conversations/:id
   * 更新對話標題
   */
  router.patch(
    '/v1/conversations/:id',
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const { title } = req.body;
        logger.debug('Updating conversation', { id, newTitle: title });

        // 驗證 ID
        if (!id) {
          res.status(400).json({
            code: 400,
            message: 'Conversation ID is required',
            status: 'error',
          });
          return;
        }

        // 驗證標題
        if (!title) {
          res.status(400).json({
            code: 400,
            message: 'Title is required',
            status: 'error',
          });
          return;
        }

        if (typeof title !== 'string' || title.trim().length === 0) {
          res.status(400).json({
            code: 400,
            message: 'Title must be a non-empty string',
            status: 'error',
          });
          return;
        }

        // 檢查對話是否存在
        const conversation = await conversationStore.get(id);
        if (!conversation) {
          res.status(404).json({
            code: 404,
            message: `Conversation ${id} not found`,
            status: 'error',
          });
          return;
        }

        // 更新標題
        await conversationStore.updateTitle(id, title);

        // 獲取更新後的對話
        const updatedConversation = await conversationStore.get(id);

        logger.info('Conversation updated successfully', { id });

        res.json({
          code: 200,
          message: 'Conversation updated successfully',
          status: 'success',
          data: updatedConversation,
        });
      } catch (error) {
        handleError(error, res, 'Update conversation');
      }
    }
  );

  /**
   * POST /v1/conversations/:id/messages
   * 添加消息到對話
   */
  router.post(
    '/v1/conversations/:id/messages',
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const { role, content, metadata } = req.body;
        logger.debug('Adding message to conversation', { id, role });

        // 驗證 ID
        if (!id) {
          res.status(400).json({
            code: 400,
            message: 'Conversation ID is required',
            status: 'error',
          });
          return;
        }

        // 驗證消息內容
        if (!role || !content) {
          res.status(400).json({
            code: 400,
            message: 'Role and content are required',
            status: 'error',
          });
          return;
        }

        if (!['user', 'model'].includes(role)) {
          res.status(400).json({
            code: 400,
            message: 'Role must be either "user" or "model"',
            status: 'error',
          });
          return;
        }

        // 檢查對話是否存在
        const conversation = await conversationStore.get(id);
        if (!conversation) {
          res.status(404).json({
            code: 404,
            message: `Conversation ${id} not found`,
            status: 'error',
          });
          return;
        }

        // 創建消息
        const message: ConversationMessage = {
          id: uuidv4(),
          role,
          content,
          timestamp: Date.now(),
          metadata,
        };

        // 添加消息
        await conversationStore.addMessage(id, message);

        logger.info('Message added to conversation', {
          id,
          messageId: message.id,
        });

        res.status(201).json({
          code: 201,
          message: 'Message added successfully',
          status: 'success',
          data: message,
        });
      } catch (error) {
        handleError(error, res, 'Add message to conversation');
      }
    }
  );

  /**
   * GET /v1/conversations/:id/export
   * 導出對話為 Markdown
   */
  router.get(
    '/v1/conversations/:id/export',
    async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const format = (req.query.format as string) || 'markdown';

        logger.debug('Exporting conversation', { id, format });

        // 驗證 ID
        if (!id) {
          res.status(400).json({
            code: 400,
            message: 'Conversation ID is required',
            status: 'error',
          });
          return;
        }

        // 檢查對話是否存在
        const conversation = await conversationStore.get(id);
        if (!conversation) {
          res.status(404).json({
            code: 404,
            message: `Conversation ${id} not found`,
            status: 'error',
          });
          return;
        }

        // 目前只支持 Markdown 格式
        if (format !== 'markdown') {
          res.status(400).json({
            code: 400,
            message: 'Only "markdown" format is supported',
            status: 'error',
          });
          return;
        }

        // 導出為 Markdown
        const markdown = await conversationStore.export(id);

        logger.info('Conversation exported successfully', { id, format });

        // 設置響應頭
        res.set({
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="conversation_${id}.md"`,
        });

        res.send(markdown);
      } catch (error) {
        handleError(error, res, 'Export conversation');
      }
    }
  );

  /**
   * GET /v1/conversations/search
   * 搜索對話
   */
  router.get(
    '/v1/conversations/search',
    async (req: Request, res: Response) => {
      try {
        const { q } = req.query;
        logger.debug('Searching conversations', { query: q });

        // 驗證搜索查詢
        if (!q) {
          res.status(400).json({
            code: 400,
            message: 'Search query (q) is required',
            status: 'error',
          });
          return;
        }

        // 搜索對話
        const results = await conversationStore.search(String(q));

        logger.info('Conversations searched successfully', {
          query: q,
          count: results.length,
        });

        res.json({
          code: 200,
          message: 'Search completed successfully',
          status: 'success',
          data: {
            query: q,
            results,
            count: results.length,
          },
        });
      } catch (error) {
        handleError(error, res, 'Search conversations');
      }
    }
  );

  return router;
}

export default createConversationRoutes;
