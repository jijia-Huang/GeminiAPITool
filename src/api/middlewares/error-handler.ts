/**
 * 全局錯誤處理中間件
 * 捕獲所有未處理異常並返回統一格式的錯誤響應
 */

import { Request, Response, NextFunction } from 'express';
import { Logger } from '@/utils/logger.js';
import { ZodError } from 'zod';

const logger = Logger.createLogger('ErrorHandler');

/**
 * 應用錯誤類
 */
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * 驗證錯誤類
 */
export class ValidationError extends AppError {
  constructor(
    message: string,
    public errors: Record<string, string[]>
  ) {
    super(400, message, { errors });
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * 全局錯誤處理中間件
 */
export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // 記錄錯誤信息
  logger.error('Unhandled error', {
    error: err?.message,
    stack: err?.stack,
    path: req.path,
    method: req.method,
  });

  // 處理 Zod 驗證錯誤
  if (err instanceof ZodError) {
    const errors: Record<string, string[]> = {};

    err.errors.forEach((error) => {
      const path = error.path.join('.');
      if (!errors[path]) {
        errors[path] = [];
      }
      errors[path].push(error.message);
    });

    res.status(400).json({
      code: 400,
      message: 'Request validation failed',
      status: 'error',
      details: errors,
    });
    return;
  }

  // 處理應用自定義錯誤
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.statusCode,
      message: err.message,
      status: 'error',
      details: process.env.NODE_ENV === 'development' ? err.details : undefined,
    });
    return;
  }

  // 處理 Express 默認錯誤
  if (err.statusCode || err.status) {
    const statusCode = err.statusCode || err.status || 500;
    res.status(statusCode).json({
      code: statusCode,
      message: err.message || 'Internal server error',
      status: 'error',
      details: process.env.NODE_ENV === 'development' ? { error: err.toString() } : undefined,
    });
    return;
  }

  // 處理未知錯誤
  res.status(500).json({
    code: 500,
    message: 'Internal server error',
    status: 'error',
    details: process.env.NODE_ENV === 'development'
      ? {
        error: err?.message || 'Unknown error',
        type: err?.constructor?.name,
      }
      : undefined,
  });
}

/**
 * 非同步中間件包裝器
 * 捕獲異步中間件中的錯誤
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * 404 處理中間件
 */
export function notFoundHandler(
  req: Request,
  res: Response,
): void {
  logger.warn('Route not found', {
    path: req.path,
    method: req.method,
  });

  res.status(404).json({
    code: 404,
    message: `Route ${req.method} ${req.path} not found`,
    status: 'error',
  });
}

export default errorHandler;
