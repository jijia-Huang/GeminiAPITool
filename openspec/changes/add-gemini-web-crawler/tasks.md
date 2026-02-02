# Gemini Web Crawler - 实现任务清单

## Phase 1: 项目初始化（0.5 天）

### 1.1 项目基础设置
- [x] 创建 package.json，配置所有依赖
- [x] 创建 tsconfig.json，配置 TypeScript 编译
- [x] 创建目录结构（src/config、src/core、src/services 等）
- [x] 创建 .env.example，定义所有环境变量
- [x] 创建 .gitignore，忽略敏感文件和编译输出

### 1.2 配置和常量
- [x] src/config/env.ts - 环境变量加载和验证
- [x] src/config/constants.ts - 全局常量定义
- [x] src/config/selectors.json - UI 选择器配置文件
- [x] 创建 logs/ 和 data/ 目录结构

### 1.3 日志系统初始化
- [x] src/utils/logger.ts - Winston 日志工具封装
- [x] 配置日志级别、输出格式、文件轮转
- [x] 验证日志系统可正常工作

### 1.4 类型定义
- [x] src/types/gemini.types.ts - Gemini API 类型定义
- [x] src/types/storage.types.ts - 存储相关类型定义
- [x] 定义所有必要的接口和类型

**✅ Phase 1 完成** - Commit: 8f6ec94

## Phase 2: 核心基础设施（1.5 天）

### 2.1 BrowserManager 实现
- [x] src/core/browser-manager.ts - Puppeteer 浏览器实例管理
- [x] 实现单例模式，确保只有一个浏览器实例
- [x] 实现浏览器初始化逻辑（headful/headless 模式切换）
- [x] 实现反检测策略（修改 navigator.webdriver、User-Agent 等）
- [x] 实现浏览器清理和资源释放
- [x] 测试：浏览器正常启动和关闭

### 2.2 SessionManager 实现
- [x] src/core/session-manager.ts - Google 登录和 Session 管理
- [x] 实现 Session 加载（从 JSON 文件）
- [x] 实现 Session 保存（保存 cookies 和 localStorage）
- [x] 实现 Session 验证（检查是否还登录）
- [x] 实现 cookies 注入到页面
- [x] 测试：Session 保存和恢复功能

### 2.3 登录流程脚本
- [x] src/scripts/login.ts - 首次登录脚本（headful 模式）
- [x] 实现 `npm run start:login` 命令
- [x] 导航到 gemini.google.com/app
- [x] 等待用户手动登录
- [x] 检测登录成功的标志
- [x] 保存 Session 到文件
- [x] 手动测试：运行登录脚本，验证 Session 文件生成

### 2.4 反检测策略验证
- [x] 验证 navigator.webdriver === false
- [x] 验证 window.chrome 对象存在
- [x] 验证 User-Agent 随机化
- [x] 验证延迟模拟工作正常

**✅ Phase 2 完成** - Commit: 1c431f0

## Phase 3: 爬虫核心功能（2 天）

### 3.1 GeminiCrawler 基础实现
- [x] src/core/gemini-crawler.ts - 爬虫核心逻辑
- [x] 实现页面导航到 gemini.google.com/app
- [x] 实现 UI 元素定位（输入框、发送按钮）
- [x] 实现文本输入（模拟人类打字速度）
- [x] 实现发送消息
- [x] 基础测试：发送简单文本，获取响应

### 3.2 流式响应捕获
- [x] 实现 MutationObserver 监听响应容器
- [x] 实现流式文本提取
- [x] 实现响应稳定性检测（500ms 无更新）
- [x] 处理流式输出中的格式化文本
- [x] 测试：捕获完整的 Gemini 回复

### 3.3 对话历史提取
- [x] 实现对话历史的读取
- [x] 实现对话标题的提取
- [x] 实现时间戳的记录
- [x] 测试：从网页中提取完整对话历史

### 3.4 重试和错误处理
- [x] src/utils/retry.ts - 重试逻辑实现
- [x] 实现指数退避重试
- [x] 定义可重试和不可重试的错误
- [x] 实现超时机制
- [x] 测试：模拟网络故障，验证重试工作

### 3.5 请求队列实现
- [x] src/core/request-queue.ts - 请求队列管理
- [x] 实现队列的入队操作
- [x] 实现队列的串行处理
- [x] 实现队列大小限制
- [x] 实现请求超时机制
- [x] 实现错误恢复
- [x] 测试：发送多个请求，验证串行处理

**✅ Phase 3 完成** - Commit: 0cdb0ed

## Phase 4: 多模态支持（1 天）

### 4.1 图像处理服务
- [x] src/services/multimodal-service.ts - 多模态处理
- [x] 实现 base64 图像解码
- [x] 实现 MIME 类型验证（jpeg/png/webp）
- [x] 实现文件写入临时目录

### 4.2 图像压缩
- [x] 使用 Sharp 库实现图像压缩
- [x] 如果文件 > 4MB，自动压缩到 < 4MB
- [x] 保持图像质量可配置
- [x] 测试：大图像压缩功能

### 4.3 图像上传到网页
- [x] 实现文件上传到 Gemini 网页
- [x] 使用 Puppeteer uploadFile() 方法
- [x] 实现上传完成检测（MutationObserver）
- [x] 实现临时文件清理
- [x] 测试：上传图像，验证在网页中显示

### 4.4 多模态消息处理
- [x] 实现包含图像的消息发送
- [x] 实现图像 + 文本的组合请求
- [x] 测试：图像识别对话

**✅ Phase 4 完成** - Commit: fcffccd

## Phase 5: API 层实现（2 天）

### 5.1 Express 服务器设置
- [x] src/index.ts - 应用主入口
- [x] 创建 Express 应用
- [x] 注册路由
- [x] 启动 HTTP 服务器
- [x] 实现优雅关闭（cleanup）

### 5.2 对话 API 端点
- [x] src/api/routes/chat.routes.ts - 对话相关路由
- [x] POST /v1/models/{model}:generateContent - 同步生成
- [x] POST /v1/models/{model}:streamGenerateContent - 流式生成
- [x] 测试：使用 curl 测试端点

### 5.3 模型 API 端点
- [x] src/api/routes/models.routes.ts - 模型相关路由
- [x] GET /v1/models - 列出可用模型
- [x] GET /v1/models/{model} - 获取模型详情
- [x] 硬编码支持的模型列表（gemini-2.0-flash-exp 等）

### 5.4 健康检查端点
- [x] src/api/routes/health.routes.ts - 健康检查
- [x] GET /health - 返回系统状态
- [x] 检查项：browserReady、sessionValid、selectorsValid
- [x] 返回健康指标和错误信息

### 5.5 请求验证
- [x] src/api/schemas/chat-schemas.ts - Zod 验证模式
- [x] 定义 generateContent 请求模式
- [x] 定义流式响应模式
- [x] 测试：发送无效请求，验证验证工作

### 5.6 验证中间件
- [x] src/api/middlewares/validator.ts - 请求验证中间件
- [x] 实现请求体验证
- [x] 实现响应格式化
- [x] 实现错误消息返回

### 5.7 错误处理中间件
- [x] src/api/middlewares/error-handler.ts - 错误处理
- [x] 捕获应用错误
- [x] 转换为标准错误响应格式
- [x] 记录详细的错误信息

### 5.8 速率限制
- [x] src/api/middlewares/rate-limiter.ts - 速率限制
- [x] 配置限制策略（每 15 分钟 100 个请求）
- [x] 返回 429 Too Many Requests 响应
- [x] 测试：超过限制后被拒绝

**✅ Phase 5 完成** - Commit: dd1749b

## Phase 6: 数据存储（1 天）

### 6.1 文件存储抽象层
- [x] src/storage/file-storage.ts - 文件操作抽象
- [x] 实现文件读写
- [x] 实现目录创建和清理
- [x] 实现文件锁定机制（避免并发访问）

### 6.2 对话存储实现
- [x] src/storage/conversation-store.ts - 对话存储
- [x] 实现对话保存（JSON 格式）
- [x] 实现对话加载
- [x] 实现对话列表
- [x] 实现对话删除
- [x] 测试：保存和加载对话

### 6.3 Session 存储实现
- [x] src/storage/session-store.ts - Session 持久化
- [x] 保存 cookies 和 localStorage
- [x] 加载并恢复 Session
- [x] 处理加密（可选）

### 6.4 对话管理 API
- [x] 创建 src/api/routes/conversations.routes.ts
- [x] GET /v1/conversations - 列出所有对话
- [x] GET /v1/conversations/{id} - 获取对话详情
- [x] POST /v1/conversations - 创建新对话
- [x] DELETE /v1/conversations/{id} - 删除对话
- [x] 测试：CRUD 操作

### 6.5 Markdown 导出功能（可选）
- [x] 实现对话导出为 .md 格式
- [x] 支持图像以 data URI 形式嵌入
- [x] 提供下载端点

**✅ Phase 6 完成** - Commit: dc1b5c3

## Phase 7: 测试和文档（2 天）

### 7.1 单元测试
- [ ] tests/utils/retry.test.ts - 重试逻辑测试
- [ ] tests/storage/conversation-store.test.ts - 对话存储测试
- [ ] tests/services/multimodal-service.test.ts - 图像处理测试
- [ ] 实现关键业务逻辑测试
- [ ] 目标覆盖率：80%+

### 7.2 集成测试
- [ ] tests/api/chat.integration.test.ts - API 集成测试
- [ ] tests/api/models.integration.test.ts - 模型 API 测试
- [ ] 测试：请求验证、错误处理、响应格式

### 7.3 端到端测试
- [ ] 首次登录流程：手动验证 Session 生成
- [ ] 基础对话测试：curl 测试简单消息
- [ ] 多模态测试：发送图像 + 文本
- [ ] 并发测试：多个请求队列处理
- [ ] 健康检查测试：验证所有检查项

### 7.4 压力测试
- [ ] 连续发送 50 条消息，验证队列处理
- [ ] 长时间运行（24 小时），验证 Session 稳定性
- [ ] 大文件图像上传测试

### 7.5 反检测验证
- [ ] 运行 1 周，验证账户未被封禁
- [ ] 检查日志，验证反检测策略工作

### 7.6 README 文档
- [ ] 编写项目概述
- [ ] 编写安装和配置指南
- [ ] 编写 API 使用文档
- [ ] 提供 Python 和 Node.js 示例
- [ ] 列出已知限制和注意事项

### 7.7 API 文档
- [ ] 编写 OpenAPI/Swagger 规范（可选）
- [ ] 或编写详细的端点文档
- [ ] 包含请求/响应示例

### 7.8 部署指南
- [ ] 编写部署步骤
- [ ] 编写故障排查指南
- [ ] 编写 Session 管理指南

## 总体进度跟踪

- Phase 1: ⬜ 待开始
- Phase 2: ⬜ 待开始
- Phase 3: ⬜ 待开始
- Phase 4: ⬜ 待开始
- Phase 5: ⬜ 待开始
- Phase 6: ⬜ 待开始
- Phase 7: ⬜ 待开始

**预计总耗时**: 约 10 天完整实现

## 注釋
- 本提案已移除 Docker 支持（原 7.9 節）
- 部署方式：直接 Node.js 本地运行或通过 npm 脚本启动

