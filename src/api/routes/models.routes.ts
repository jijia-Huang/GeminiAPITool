/**
 * 模型管理 API 路由
 * 提供可用模型列表和詳情
 */

import express, { Router, Request, Response } from 'express';
import { Logger } from '@/utils/logger.js';
import { ModelInfoSchema } from '@/api/schemas/chat-schemas.js';

const logger = Logger.createLogger('ModelsRoutes');

/**
 * 可用模型列表
 */
const AVAILABLE_MODELS = [
  {
    name: 'models/gemini-2.0-flash-exp',
    displayName: 'Gemini 2.0 Flash (Experimental)',
    description: 'Latest experimental Gemini model with improved reasoning and speed',
    inputTokenLimit: 1000000,
    outputTokenLimit: 4096,
    supportedGenerationMethods: ['generateContent', 'streamGenerateContent', 'countTokens'],
  },
  {
    name: 'models/gemini-2.0-flash',
    displayName: 'Gemini 2.0 Flash',
    description: 'Fast and efficient Gemini model',
    inputTokenLimit: 1000000,
    outputTokenLimit: 4096,
    supportedGenerationMethods: ['generateContent', 'streamGenerateContent', 'countTokens'],
  },
  {
    name: 'models/gemini-1.5-pro',
    displayName: 'Gemini 1.5 Pro',
    description: 'Advanced reasoning model',
    inputTokenLimit: 1000000,
    outputTokenLimit: 4096,
    supportedGenerationMethods: ['generateContent', 'streamGenerateContent', 'countTokens'],
  },
  {
    name: 'models/gemini-1.5-flash',
    displayName: 'Gemini 1.5 Flash',
    description: 'Fast and efficient model',
    inputTokenLimit: 1000000,
    outputTokenLimit: 4096,
    supportedGenerationMethods: ['generateContent', 'streamGenerateContent', 'countTokens'],
  },
];

/**
 * 創建模型路由
 */
export function createModelsRoutes(): Router {
  const router = express.Router();

  /**
   * GET /v1/models
   * 列出所有可用模型
   */
  router.get('/v1/models', (req: Request, res: Response) => {
    try {
      logger.debug('Listing available models');

      // 解析分頁參數
      const pageSize = parseInt(String(req.query.pageSize || '10'), 10);
      const page = parseInt(String(req.query.page || '1'), 10);

      // 計算分頁
      const startIdx = (page - 1) * pageSize;
      const endIdx = startIdx + pageSize;
      const paginatedModels = AVAILABLE_MODELS.slice(startIdx, endIdx);

      logger.info('Models listed successfully', {
        total: AVAILABLE_MODELS.length,
        returned: paginatedModels.length,
        page,
        pageSize,
      });

      res.json({
        models: paginatedModels,
        total: AVAILABLE_MODELS.length,
        page,
        pageSize,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to list models', { error: errorMsg });

      res.status(500).json({
        code: 500,
        message: 'Failed to list models',
        status: 'error',
        details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
      });
    }
  });

  /**
   * GET /v1/models/:model
   * 獲取特定模型的詳細信息
   */
  router.get('/v1/models/:model', (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      logger.debug('Getting model details', { model });

      // 查找模型
      const modelInfo = AVAILABLE_MODELS.find((m) => m.name === model);

      if (!modelInfo) {
        logger.warn('Model not found', { model });

        res.status(404).json({
          code: 404,
          message: `Model ${model} not found`,
          status: 'error',
        });
        return;
      }

      logger.info('Model details retrieved successfully', { model });

      res.json(modelInfo);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      logger.error('Failed to get model details', { error: errorMsg });

      res.status(500).json({
        code: 500,
        message: 'Failed to get model details',
        status: 'error',
        details: process.env.NODE_ENV === 'development' ? errorMsg : undefined,
      });
    }
  });

  return router;
}

export default createModelsRoutes;
