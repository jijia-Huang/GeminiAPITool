# Gemini Web Crawler - 技术设计文档

## Context

本项目旨在构建一个 Gemini 网站爬虫，通过自动化浏览器访问 gemini.google.com，提供与 Google Gemini API 兼容的 REST API 接口。该工具可被 Python、Node.js 等其他项目调用。

### 主要约束
- Google Gemini 网站定期更新，需要灵活的选择器策略
- 单个 Google 账户无法并行处理多个请求
- Session 可能过期，需要自动检测和通知
- 必须模拟人类行为避免被 Google 检测

### 利益相关者
- 学习者和研究者（节省 API 成本）
- Python/Node.js 项目集成（通过 HTTP 调用）
- 个人和教育用途（避免商业用途）

## Goals

### 主要目标
1. **功能完整性** - 支持文本对话、多模态（图像）、对话历史
2. **API 兼容性** - 完全兼容 Google Gemini API v1 接口
3. **可靠性** - 支持 Session 恢复、自动重试、错误恢复
4. **易用性** - 易于集成和配置，提供详细日志

### 非目标
- ❌ 生产级别的并发支持（设计上是串行的）
- ❌ 支持 Google Gemini API 的所有高级功能
- ❌ 处理 Google 账户 2FA 的自动化（需手动输入）
- ❌ 社交或多用户功能

## Decisions

### 1. 技术栈选择

**决定**: 使用 Node.js + TypeScript + Puppeteer

**原因**:
- Puppeteer 是 Node.js 生态中最成熟的浏览器自动化工具
- TypeScript 提供类型安全和更好的 IDE 支持
- Express.js 是轻量级的 REST API 框架，无需过度设计

**备选方案考虑**:
- ❌ Python + Selenium：Puppeteer 对 Chromium 优化更好，且本项目需要 Node.js
- ❌ Python + Playwright：项目用户多为 Python 开发者，但本工具作为独立服务，用 Node.js 更合适

### 2. 浏览器管理

**决定**: 单例 BrowserManager，管理单个 Puppeteer 实例

**原因**:
- 单个账户无法并行处理多个请求（Google 的限制）
- 单个浏览器实例足以满足串行需求
- 节省内存和系统资源

**架构**:
```typescript
class BrowserManager {
  private static instance: BrowserManager;
  private browser: Browser | null = null;

  async initialize(): Promise<void>
  async getBrowser(): Promise<Browser>
  async cleanup(): Promise<void>
}
```

### 3. Session 管理策略

**决定**: 两阶段 Session 管理（首次 headful，后续 headless）

**首次登录流程**:
1. 用户运行 `npm run start:login`
2. 浏览器以 headful 模式打开（用户可见）
3. 用户手动登录 Google 账户（必须，因为可能需要 2FA）
4. 登录成功后，SessionManager 保存 cookies 到 `data/sessions/google-session.json`

**后续启动**:
1. 应用启动时，SessionManager 从文件恢复 cookies
2. 注入 cookies 到浏览器
3. 验证 Session 有效性（检查是否还登录）
4. 如失效，提示用户重新运行 `npm run start:login`

**代码结构**:
```typescript
class SessionManager {
  async loadSession(): Promise<SessionState | null>
  async saveSession(): Promise<void>
  async validateSession(): Promise<boolean>
  async recoverCookies(page: Page): Promise<void>
}
```

### 4. 爬虫核心逻辑

**决定**: 使用 Puppeteer Page API + MutationObserver 捕获流式响应

**关键设计点**:

**输入框定位**:
- 多重备份选择器，避免单点失败
- 配置化存储在 `config/selectors.json`
- 支持快速更新而无需代码改动

**消息发送**:
- 模拟人类打字速度（随机延迟）
- 使用 `page.type()` 而非直接 `setValue()`
- 点击发送按钮前等待 UI 稳定

**流式响应捕获**:
```typescript
const response = await page.evaluate(() => {
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      // 检查响应是否稳定（500ms 无更新）
      clearTimeout(stableTimer);
      stableTimer = setTimeout(() => {
        observer.disconnect();
        resolve(extractedText);
      }, 500);
    });

    observer.observe(responseContainer, {
      childList: true,
      subtree: true,
      characterData: true
    });
  });
});
```

### 5. 多模态处理

**决定**: 图像处理使用 Sharp，文件上传用 Puppeteer uploadFile()

**流程**:
1. 接收 base64 编码的图像
2. 验证 MIME 类型（jpeg/png/webp）
3. 如果 > 4MB，使用 Sharp 压缩到 <4MB
4. 写入临时文件（/tmp/gemini_upload_*)
5. 通过 Puppeteer 上传文件
6. 等待上传完成（MutationObserver 监听）
7. 删除临时文件

**代码结构**:
```typescript
class MultimodalService {
  async processImage(base64: string, mimeType: string): Promise<string>
  async compressImage(buffer: Buffer): Promise<Buffer>
  async uploadToPage(page: Page, imagePath: string): Promise<void>
}
```

### 6. 请求队列设计

**决定**: 内存中的请求队列，串行处理

**原因**:
- 单个 Google 账户无法并行处理请求
- 避免竞态条件和响应混乱
- 实现简单，可靠性高

**实现**:
```typescript
class RequestQueue {
  private queue: Request[] = [];
  private processing = false;

  async enqueue(request: Request): Promise<Result>
  private async processQueue(): Promise<void>
}
```

**特点**:
- 队列大小限制（默认 100）
- 请求超时机制（默认 60s）
- 错误重试机制（指数退避）

### 7. 数据存储

**决定**: 本地文件系统 JSON 存储，无数据库

**原因**:
- 简化部署（无需配置数据库）
- 适合个人使用和学习场景
- 可轻易备份和迁移
- 支持版本控制

**存储结构**:
```
data/
├── sessions/
│   └── google-session.json          # Session state
├── conversations/
│   ├── conv_abc123.json            # 对话 1
│   ├── conv_def456.json            # 对话 2
│   └── ...
└── browser-data/                   # Puppeteer 用户数据
```

**对话格式**:
```json
{
  "id": "conv_abc123",
  "title": "对话标题",
  "createdAt": "2026-02-02T10:00:00.000Z",
  "messages": [
    {
      "role": "user",
      "parts": [{ "text": "Hello" }],
      "timestamp": "..."
    }
  ]
}
```

### 8. 反检测策略

**决定**: 多层反检测，包括 webdriver 标志修改、UA 随机化、延迟模拟

**实现**:
```typescript
// 修改 navigator.webdriver
await page.evaluateOnNewDocument(() => {
  Object.defineProperty(navigator, 'webdriver', {
    get: () => false,
  });
});

// 修改 window.chrome
await page.evaluateOnNewDocument(() => {
  window.chrome = {
    runtime: {},
  };
});

// 随机延迟
const delay = Math.random() * 3000 + 1000; // 1-4 秒
await page.waitForTimeout(delay);
```

### 9. 错误处理和重试

**决定**: 分层错误处理 + 指数退避重试

**错误分类**:
- **临时错误** (SessionExpired, NetworkTimeout) - 重试
- **永久错误** (AuthenticationFailed, InvalidInput) - 不重试
- **选择器错误** (UIChanged) - 日志警告，尝试备用选择器

**重试策略**:
```typescript
async function retryWithBackoff(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 100
): Promise<T>
```

### 10. API 接口设计

**决定**: 完全兼容 Google Gemini API v1，扩展对话管理接口

**主要端点**:
```
GET  /health                                     健康检查
GET  /v1/models                                  列出模型
GET  /v1/models/{model}                          获取模型详情

POST /v1/models/{model}:generateContent          同步生成
POST /v1/models/{model}:streamGenerateContent    流式生成

GET  /v1/conversations                           列出对话
GET  /v1/conversations/{id}                      获取对话
POST /v1/conversations                           创建对话
DELETE /v1/conversations/{id}                    删除对话
```

### 11. 日志和监控

**决定**: Winston 结构化日志，支持多个日志级别

**日志级别**:
- `error` - 错误，需要立即处理
- `warn` - 警告，潜在问题
- `info` - 信息，正常操作流程
- `debug` - 调试，详细信息（仅在 DEBUG=true）

**日志示例**:
```
[2026-02-02 10:00:00] [info] BrowserManager: 浏览器启动成功
[2026-02-02 10:00:05] [info] SessionManager: Session 验证通过
[2026-02-02 10:00:10] [info] GeminiCrawler: 消息发送成功 (queue_id: req_123)
[2026-02-02 10:01:30] [warn] GeminiCrawler: 响应超时，重试 (retry: 1/3)
```

## Risks & Trade-offs

### 风险 1: Google 服务条款违规
**风险**: 爬取 Google 网站可能违反服务条款，导致账户封禁
**缓解**:
- 文档明确声明仅用于个人学习和测试
- 实现反检测策略减少被检测概率
- 实现健康检查，及时发现问题
- 建议用户使用专门的测试账户

### 风险 2: UI 选择器失效
**风险**: Gemini 网站更新，现有选择器失效
**缓解**:
- 选择器配置化（config/selectors.json）
- 多重备份选择器（3-4 个备选方案）
- 详细的错误日志帮助快速诊断
- 提供更新指南和工具

### 风险 3: Session 频繁过期
**风险**: 长时间运行后 Session 可能过期
**缓解**:
- 每次请求前验证 Session 有效性
- 自动重试机制
- 清晰的错误信息提示用户重新登录
- 监控和告警机制

### 风险 4: 高并发导致失败
**风险**: 多个请求并发时可能导致响应混乱
**缓解**:
- 设计上强制串行化（队列）
- 文档明确说明限制
- 队列大小限制避免内存溢出

### 权衡 1: 内存占用 vs 性能
- **选择**: 单个浏览器实例，内存占用 100-200MB
- **理由**: 适合个人使用，足够满足需求

### 权衡 2: 本地存储 vs 数据库
- **选择**: 本地文件系统 JSON
- **理由**: 简化部署，适合个人使用；可后期升级为数据库

## Migration Plan

### 部署步骤
1. **环境准备**: Node.js 20+，Chrome/Chromium 浏览器
2. **代码部署**: 克隆项目，安装依赖
3. **首次登录**: 运行 `npm run start:login`，手动登录 Google
4. **启动服务**: `npm run start` 或 `npm run dev`
5. **测试验证**: 通过 curl 或 Postman 测试 API
6. **监控**: 检查日志文件，监控系统状态

### 回滚计划
- Session 保存在 `data/sessions/google-session.json`
- 对话备份在 `data/conversations/` 目录
- 如需回滚，恢复这两个目录即可

## Open Questions

1. **2FA 处理**: 如何处理需要多因素认证的 Google 账户？
   - 当前方案：在 headful 登录时手动输入 2FA 码
   - 可行性：可以

2. **Gemini 网站 URL 变更**: 如果 Google 更改网站 URL 怎么办？
   - 当前方案：更新常量 `GEMINI_URL`
   - 灵活性：高

3. **并发请求**: 是否可以支持真正的并发？
   - 当前方案：否，设计上是串行的
   - 理由：单个账户无法支持

4. **长期稳定性**: 7 天不重启会怎样？
   - 当前方案：可能需要重新登录，自动检测并告警
   - 改进：可实现定期 Session 刷新机制

