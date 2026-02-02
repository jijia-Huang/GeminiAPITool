/**
 * Gemini API 類型定義
 * 與 Google Generative AI API 兼容的類型系統
 */

/**
 * 消息角色定義
 */
export enum MessageRole {
  User = 'user',
  Model = 'model',
  System = 'system',
}

/**
 * 文本內容
 */
export interface TextPart {
  text: string;
}

/**
 * 內聯圖像數據
 */
export interface InlineDataPart {
  inlineData: {
    mimeType: string;
    data: string; // base64 編碼
  };
}

/**
 * 文件數據
 */
export interface FilePart {
  fileData: {
    mimeType: string;
    fileUri: string;
  };
}

/**
 * 函數呼叫
 */
export interface FunctionCallPart {
  functionCall: {
    name: string;
    args: Record<string, unknown>;
  };
}

/**
 * 函數響應
 */
export interface FunctionResponsePart {
  functionResponse: {
    name: string;
    response: Record<string, unknown>;
  };
}

/**
 * 內容部分的聯合類型
 */
export type Part =
  | TextPart
  | InlineDataPart
  | FilePart
  | FunctionCallPart
  | FunctionResponsePart;

/**
 * 單個內容塊
 */
export interface Content {
  role: MessageRole | string;
  parts: Part[];
}

/**
 * 候選項目（生成的響應）
 */
export interface Candidate {
  content: Content;
  finishReason?: string;
  safetyRatings?: SafetyRating[];
  citationMetadata?: CitationMetadata;
  index?: number;
}

/**
 * 安全評級
 */
export interface SafetyRating {
  category: string;
  probability: string;
  blocked?: boolean;
}

/**
 * 引用元數據
 */
export interface CitationMetadata {
  citations?: Citation[];
}

/**
 * 引用信息
 */
export interface Citation {
  startIndex?: number;
  endIndex?: number;
  uri?: string;
  title?: string;
  license?: string;
  publicationDate?: string;
}

/**
 * 生成配置參數
 */
export interface GenerationConfig {
  temperature?: number;
  topP?: number;
  topK?: number;
  maxOutputTokens?: number;
  stopSequences?: string[];
  candidateCount?: number;
}

/**
 * 工具定義
 */
export interface Tool {
  functionDeclarations?: FunctionDeclaration[];
}

/**
 * 函數聲明
 */
export interface FunctionDeclaration {
  name: string;
  description?: string;
  parameters?: Schema;
}

/**
 * JSON Schema（用於參數定義）
 */
export interface Schema {
  type: string;
  format?: string;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: string[];
}

/**
 * 系統指令
 */
export interface SystemInstruction {
  parts: Part[];
}

/**
 * 生成內容請求
 */
export interface GenerateContentRequest {
  model?: string;
  contents: Content[];
  generationConfig?: GenerationConfig;
  safetySettings?: SafetySetting[];
  tools?: Tool[];
  systemInstruction?: SystemInstruction;
  cachedContent?: string;
}

/**
 * 安全設置
 */
export interface SafetySetting {
  category: string;
  threshold: string;
}

/**
 * 生成內容響應
 */
export interface GenerateContentResponse {
  candidates: Candidate[];
  promptFeedback?: PromptFeedback;
  usageMetadata?: UsageMetadata;
}

/**
 * 提示詞反饋
 */
export interface PromptFeedback {
  safetyRatings?: SafetyRating[];
  blockReason?: string;
}

/**
 * 使用量元數據
 */
export interface UsageMetadata {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
  cachedContentTokenCount?: number;
}

/**
 * 簡化的消息類型（用於對話管理）
 */
export interface Message {
  role: MessageRole | string;
  content: string;
  timestamp?: number;
  metadata?: Record<string, unknown>;
}

/**
 * 對話會話
 */
export interface ConversationSession {
  id: string;
  title?: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  metadata?: Record<string, unknown>;
}

/**
 * API 錯誤響應
 */
export interface ApiError {
  code?: number | string;
  message: string;
  status?: string;
  details?: Record<string, unknown>;
}

/**
 * 流式內容請求（用於實時響應）
 */
export interface StreamGenerateContentRequest
  extends GenerateContentRequest {
  stream?: boolean;
}

/**
 * 批量內容生成請求
 */
export interface BatchGenerateContentRequest {
  requests: GenerateContentRequest[];
}

/**
 * 批量內容生成響應
 */
export interface BatchGenerateContentResponse {
  responses: GenerateContentResponse[];
}

/**
 * 計數令牌請求
 */
export interface CountTokensRequest {
  contents: Content[];
}

/**
 * 計數令牌響應
 */
export interface CountTokensResponse {
  totalTokens: number;
}

export default {
  MessageRole,
};
