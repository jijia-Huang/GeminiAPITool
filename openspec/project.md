# Gemini Web Crawler Project Context

## Purpose
构建一个 Gemini 网站爬虫插件，通过 Puppeteer 爬取 Google Gemini 网站，提供与 Gemini API 兼容的 REST API 接口，省去 API token 费用。支持文本对话、多模态（图像）、对话历史管理，可作为插件被其他项目通过 HTTP 请求调用。

## Tech Stack
- **Node.js 20+** + **TypeScript 5.x** - 核心运行时和语言
- **Puppeteer 23+** - 浏览器自动化
- **Express.js 4.x** - REST API 服务器
- **Zod 3.x** - 请求验证和类型推断
- **Winston 3.x** - 结构化日志
- **Sharp 0.33+** - 图像处理和压缩
- **dotenv 16.x** - 环境变量管理

## Project Conventions

### Code Style
- 使用 TypeScript 严格模式（strict: true）
- 文件命名：kebab-case（如 browser-manager.ts）
- 类名：PascalCase（如 BrowserManager）
- 常量：UPPER_SNAKE_CASE
- 避免过度工程化，代码优先于注释

### Architecture Patterns
- **分层架构**：config → core → services → api
- **依赖注入**：通过构造函数传递依赖
- **类实例管理**：单例模式用于 BrowserManager 和 SessionManager
- **错误处理**：自定义错误类 + 统一中间件处理
- **配置管理**：环境变量 + 常量文件

### Testing Strategy
- 单元测试：核心逻辑（SessionManager、MultimodalService、ConversationStore）
- 集成测试：API 端点和数据流
- 端到端测试：登录流程、多模态对话、并发请求处理
- 测试框架：Vitest

### Git Workflow
- 分支策略：feature-based (feature/*, bugfix/*)
- Commit 规范：conventional commits (feat: , fix: , refactor: , test: , docs: )
- PR 制度：OpenSpec 提案通过后才开始实现

## Domain Context

### 爬虫特性
- **反检测**：修改 navigator.webdriver、User-Agent 随机化、延迟模拟
- **Session 管理**：首次登录 headful，后续 headless，Session 持久化
- **流式响应**：使用 MutationObserver 捕获 Gemini 网站的流式回复
- **请求队列**：单账户无法并行处理，串行化请求

### API 兼容性
- 完全兼容 Google Gemini API v1 请求/响应格式
- 支持的端点：/v1/models/*、/v1/chat/completions 等
- 扩展功能：/v1/conversations/* (本地对话管理)

## Important Constraints

### 法律和合规性
- ⚠️ 爬取行为可能违反 Google 服务条款
- 建议仅用于个人学习和测试，避免商业用途
- 需定期检查 Google 服务条款更新

### 技术限制
- Gemini 网站可能更新 UI，选择器失效
- Google 可能检测并阻止自动化访问
- Session 可能过期，需手动重新登录
- 单个账户无法并行处理多个请求

### 性能和资源
- 单个 Puppeteer 实例内存占用约 100-200MB
- 流式响应可能持续数十秒
- 图像上传延迟取决于网络和文件大小

## External Dependencies

### Puppeteer
- Chrome/Chromium 浏览器启动和控制
- 依赖本地浏览器或 chrome-aws-lambda 等

### Google Gemini
- https://gemini.google.com/app - 爬取目标网站
- 需要有效的 Google 账户和登录状态
- 可能需要处理 2FA（多因素认证）

### 存储
- 本地文件系统：data/sessions、data/conversations
- 日志：logs/ 目录
- 临时文件：/tmp 或系统临时目录（图像处理）

