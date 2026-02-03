/**
 * 請求驗證中間件
 * 驗證 Content-Type 和基本請求格式
 */

import { Request, Response, NextFunction } from 'express';
import { Logger } from '@/utils/logger.js';

const logger = Logger.createLogger('Validator');

/**
 * 驗證 Content-Type 和請求格式
 */
export function validateContentType(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // 跳過 GET 請求
  if (req.method === 'GET') {
    return next();
  }

  // 跳過 HEAD 請求
  if (req.method === 'HEAD') {
    return next();
  }

  // 檢查 Content-Type
  const contentType = req.headers['content-type'];

  if (!contentType) {
    logger.warn('Missing Content-Type header', {
      method: req.method,
      path: req.path,
    });

    res.status(400).json({
      code: 400,
      message: 'Content-Type header is required for POST/PATCH/DELETE requests',
      status: 'error',
    });
    return;
  }

  // 驗證 Content-Type 是否為 JSON
  if (!contentType.includes('application/json')) {
    logger.warn('Invalid Content-Type', {
      contentType,
      path: req.path,
    });

    res.status(400).json({
      code: 400,
      message: 'Content-Type must be application/json',
      status: 'error',
    });
    return;
  }

  next();
}

/**
 * 驗證 JSON 請求體
 */
export function validateJSONBody(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // 檢查是否有 JSON 解析錯誤
  if (err instanceof SyntaxError && 'body' in err) {
    logger.error('Invalid JSON in request body', {
      error: err.message,
      path: req.path,
    });

    res.status(400).json({
      code: 400,
      message: 'Invalid JSON in request body',
      status: 'error',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
    return;
  }

  // 不是 JSON 錯誤，傳遞給下一個中間件
  next(err);
}

/**
 * 驗證模型參數
 */
export function validateModelParameter(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const { model } = req.params;

  if (!model) {
    logger.warn('Missing model parameter', {
      path: req.path,
    });

    res.status(400).json({
      code: 400,
      message: 'Model parameter is required',
      status: 'error',
    });
    return;
  }

  // 驗證模型名稱格式（允許數字、點、連字號，如 gemini-2.0-flash-exp）
  if (!model.match(/^models\/[\w.-]+$/)) {
    logger.warn('Invalid model parameter format', {
      model,
      path: req.path,
    });

    res.status(400).json({
      code: 400,
      message: 'Invalid model name format. Expected: models/model-name (e.g. models/gemini-2.0-flash-exp)',
      status: 'error',
    });
    return;
  }

  next();
}

export default {
  validateContentType,
  validateJSONBody,
  validateModelParameter,
};
