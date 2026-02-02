# Gemini Web Crawler - 完整实现提案

## Why

Google Gemini API 需要付费 token，对于学习和测试用户成本较高。通过爬取 Gemini 网站（gemini.google.com），我们可以构建一个完全兼容的 REST API 服务，既节省成本，又支持本地对话历史管理。该工具可作为插件被 Python、Node.js 等项目调用。

## What Changes

本提案引入以下新功能和能力：

### 核心爬虫能力
- **Puppeteer 浏览器自动化** - 控制 Chrome 浏览器访问 Gemini 网站
- **Google 账户登录管理** - 首次 headful 登录，后续 headless 恢复 Session
- **反检测策略** - 修改 navigator.webdriver、User-Agent 随机化、延迟模拟
- **流式响应捕获** - 使用 MutationObserver 监听 Gemini 网站的流式输出

### API 和集成
- **兼容 Gemini API** 的 REST 接口（/v1/models/*/generateContent）
- **多模态支持** - 支持图像上传和处理（jpeg/png/webp）
- **对话历史管理** - 本地 JSON 存储，支持创建/列表/删除对话
- **请求队列** - 串行处理多个请求，避免并发冲突
- **健康检查** - 验证浏览器状态、Session 有效性、选择器可用性

### 数据管理
- **Session 持久化** - 保存 cookies 和 localStorage，支持重启恢复
- **对话本地存储** - JSON 格式，支持 Markdown 导出
- **可配置选择器** - UI 选择器集中管理，易于更新

### 开发工具
- **结构化日志** - Winston 日志系统，支持不同日志级别
- **请求验证** - Zod 模式验证，确保 API 请求有效性
- **速率限制** - 防止滥用，模拟人类使用频率
- **错误处理** - 统一错误格式，包含重试逻辑

## Impact

### 受影响的能力（Capabilities）
- **browser-automation** - Puppeteer 浏览器控制
- **session-management** - Google 登录和 Session 持久化
- **gemini-crawler** - 网站爬取和消息处理
- **multimodal** - 图像处理和上传
- **api-server** - Express REST API 层
- **conversation-storage** - 对话本地存储

### 受影响的代码文件
主要文件：
- `src/core/browser-manager.ts` - 浏览器实例管理
- `src/core/session-manager.ts` - 登录和 Session
- `src/core/gemini-crawler.ts` - 爬虫核心逻辑
- `src/services/multimodal-service.ts` - 图像处理
- `src/api/routes/chat.routes.ts` - 对话 API
- `src/storage/conversation-store.ts` - 对话存储

### 项目结构
```
src/
├── index.ts                         # 应用入口
├── config/
│   ├── env.ts                       # 环境变量
│   ├── constants.ts                 # 常量
│   └── selectors.json               # UI 选择器配置
├── core/
│   ├── browser-manager.ts
│   ├── session-manager.ts
│   ├── gemini-crawler.ts
│   └── request-queue.ts
├── services/
│   ├── chat-service.ts
│   ├── history-service.ts
│   └── multimodal-service.ts
├── api/
│   ├── routes/
│   │   ├── chat.routes.ts
│   │   ├── models.routes.ts
│   │   └── health.routes.ts
│   ├── middlewares/
│   │   ├── error-handler.ts
│   │   ├── validator.ts
│   │   └── rate-limiter.ts
│   └── schemas/
│       └── chat-schemas.ts
├── storage/
│   ├── conversation-store.ts
│   └── session-store.ts
├── utils/
│   ├── logger.ts
│   ├── retry.ts
│   └── image-processor.ts
└── types/
    ├── gemini.types.ts
    └── storage.types.ts
```

### 风险提示
- ⚠️ **合法性风险** - 爬取 Google 网站可能违反服务条款
- ⚠️ **技术风险** - Gemini 网站 UI 更新可能导致选择器失效
- ⚠️ **账户风险** - 长期自动化访问可能导致账户被封禁

### 成功标准
✅ 可以成功发送文本消息并获得响应
✅ 可以发送图像 + 文本并获得正确响应
✅ 对话历史正确保存到本地 JSON
✅ Session 在重启后自动恢复
✅ Python 和 Node.js 项目可通过 HTTP 调用
✅ API 响应格式完全兼容 Google Gemini API
✅ 健康检查端点报告系统正常
✅ 连续运行 7 天无 Session 失效或账户封禁

