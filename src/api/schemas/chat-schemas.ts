/**
 * Gemini API 聊天端點的 Zod 驗證模式
 * 用於驗證請求和響應格式
 */

import { z } from 'zod';

/**
 * 文本部分模式
 */
const TextPartSchema = z.object({
  text: z.string(),
});

/**
 * 內聯數據部分模式
 */
const InlineDataPartSchema = z.object({
  inlineData: z.object({
    mimeType: z.string(),
    data: z.string(), // base64 編碼
  }),
});

/**
 * 文件數據部分模式
 */
const FileDataPartSchema = z.object({
  fileData: z.object({
    mimeType: z.string(),
    fileUri: z.string(),
  }),
});

/**
 * 部分聯合模式
 */
const PartSchema = z.union([
  TextPartSchema,
  InlineDataPartSchema,
  FileDataPartSchema,
]);

/**
 * 內容模式
 */
const ContentSchema = z.object({
  role: z.string(),
  parts: z.array(PartSchema),
});

/**
 * 生成配置模式
 */
const GenerationConfigSchema = z.object({
  temperature: z.number().optional().default(0.9),
  topP: z.number().optional().default(0.95),
  topK: z.number().optional().default(40),
  maxOutputTokens: z.number().optional(),
  stopSequences: z.array(z.string()).optional(),
  candidateCount: z.number().optional().default(1),
}).strict().optional();

/**
 * 生成內容請求模式
 */
export const GenerateContentRequestSchema = z.object({
  contents: z.array(ContentSchema),
  generationConfig: GenerationConfigSchema,
  model: z.string().optional(),
}).strict();

export type GenerateContentRequest = z.infer<typeof GenerateContentRequestSchema>;

/**
 * 候選項模式
 */
const CandidateSchema = z.object({
  content: ContentSchema,
  finishReason: z.string().optional(),
  index: z.number().optional(),
  safetyRatings: z.array(z.object({
    category: z.string(),
    probability: z.string(),
    blocked: z.boolean().optional(),
  })).optional(),
});

/**
 * 使用量元數據模式
 */
const UsageMetadataSchema = z.object({
  promptTokenCount: z.number(),
  candidatesTokenCount: z.number(),
  totalTokenCount: z.number(),
  cachedContentTokenCount: z.number().optional(),
});

/**
 * 生成內容響應模式
 */
export const GenerateContentResponseSchema = z.object({
  candidates: z.array(CandidateSchema),
  promptFeedback: z.object({
    safetyRatings: z.array(z.object({
      category: z.string(),
      probability: z.string(),
      blocked: z.boolean().optional(),
    })).optional(),
    blockReason: z.string().optional(),
  }).optional(),
  usageMetadata: UsageMetadataSchema.optional(),
}).strict();

export type GenerateContentResponse = z.infer<typeof GenerateContentResponseSchema>;

/**
 * 計數令牌請求模式
 */
export const CountTokensRequestSchema = z.object({
  contents: z.array(ContentSchema),
}).strict();

export type CountTokensRequest = z.infer<typeof CountTokensRequestSchema>;

/**
 * 計數令牌響應模式
 */
export const CountTokensResponseSchema = z.object({
  totalTokens: z.number(),
});

export type CountTokensResponse = z.infer<typeof CountTokensResponseSchema>;

/**
 * 模型信息模式
 */
export const ModelInfoSchema = z.object({
  name: z.string(),
  displayName: z.string(),
  description: z.string(),
  inputTokenLimit: z.number(),
  outputTokenLimit: z.number(),
  supportedGenerationMethods: z.array(z.string()).optional(),
});

export type ModelInfo = z.infer<typeof ModelInfoSchema>;

/**
 * 健康檢查響應模式
 */
export const HealthCheckResponseSchema = z.object({
  status: z.enum(['ok', 'degraded', 'error']),
  timestamp: z.string(),
  components: z.object({
    browser: z.object({
      ready: z.boolean(),
      uptime_ms: z.number().optional(),
    }),
    session: z.object({
      valid: z.boolean(),
      last_verified: z.string().optional(),
    }),
    selectors: z.object({
      valid: z.boolean(),
      issues: z.array(z.string()).optional(),
    }),
    queue: z.object({
      pending: z.number(),
      max_size: z.number(),
    }),
  }),
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;
