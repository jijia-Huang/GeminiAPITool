/**
 * 模型管理 API 路由
 * 提供可用模型列表和詳情；可從 Gemini 頁面動態擷取模型（思考型/快速型等）
 */

import express, { Router, Request, Response } from 'express';
import { Logger } from '@/utils/logger.js';
import { ModelInfoSchema } from '@/api/schemas/chat-schemas.js';
import type { ModelInfo } from '@/api/schemas/chat-schemas.js';

const logger = Logger.createLogger('ModelsRoutes');

/** 動態擷取的模型（從頁面「思考型」選單取得），若為 null 則使用下方硬編碼列表 */
let dynamicModels: ModelInfo[] | null = null;

/**
 * 設定從 Gemini 頁面擷取的模型列表（由啟動流程呼叫）
 */
export function setDynamicModels(models: { name: string; displayName: string; description?: string }[]): void {
  if (!models.length) return;
  dynamicModels = models.map((m) => ({
    name: m.name,
    displayName: m.displayName,
    description: m.description ?? m.displayName,
    inputTokenLimit: 1000000,
    outputTokenLimit: 8192,
    supportedGenerationMethods: ['generateContent', 'streamGenerateContent', 'countTokens'],
  }));
  logger.info('Dynamic models set from page', { count: dynamicModels.length });
}

/**
 * 依 API 的 model name 取得對應的 displayName（供爬蟲切換 UI 用）
 */
export function getModelDisplayName(modelName: string): string | null {
  const list = dynamicModels ?? AVAILABLE_MODELS;
  const m = list.find((x) => x.name === modelName);
  return m?.displayName ?? null;
}

/**
 * 可用模型列表（擷取失敗或未擷取時的後備）
 */
const AVAILABLE_MODELS: ModelInfo[] = [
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
   * 列出所有可用模型（優先使用從頁面擷取的「思考型」等選單）
   */
  router.get('/v1/models', (req: Request, res: Response) => {
    try {
      const list = dynamicModels ?? AVAILABLE_MODELS;
      logger.debug('Listing available models', { source: dynamicModels ? 'page' : 'fallback' });

      const pageSize = parseInt(String(req.query.pageSize || '10'), 10);
      const page = parseInt(String(req.query.page || '1'), 10);
      const startIdx = (page - 1) * pageSize;
      const endIdx = startIdx + pageSize;
      const paginatedModels = list.slice(startIdx, endIdx);

      logger.info('Models listed successfully', {
        total: list.length,
        returned: paginatedModels.length,
        page,
        pageSize,
      });

      res.json({
        models: paginatedModels,
        total: list.length,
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
   * :model 可含斜線，例如 models/gemini-2.0-flash-exp
   */
  router.get('/v1/models/:model(.+)', (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const list = dynamicModels ?? AVAILABLE_MODELS;
      logger.debug('Getting model details', { model });

      const modelInfo = list.find((m) => m.name === model);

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
