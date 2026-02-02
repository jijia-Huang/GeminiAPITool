# 多模態功能使用指南

本指南展示如何使用 Phase 4 實現的多模態功能，包括圖像處理、驗證、壓縮和上傳。

---

## 目錄

1. [基本用法](#基本用法)
2. [高級用法](#高級用法)
3. [API 參考](#api-參考)
4. [錯誤處理](#錯誤處理)
5. [常見問題](#常見問題)

---

## 基本用法

### 1. 發送文本 + 圖像消息

最簡單的方式是使用 `sendMultimodalMessage` 方法：

```typescript
import { GeminiCrawler } from 'gemini-api-tool';
import puppeteer from 'puppeteer';

async function main() {
  // 啟動瀏覽器
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  // 初始化爬蟲
  const crawler = new GeminiCrawler();
  await crawler.initialize(page);

  // 發送多模態消息
  const response = await crawler.sendMultimodalMessage(
    "請分析這張圖表",
    "data:image/jpeg;base64,/9j/4AAQSkZJRg..." // Base64 圖像
  );

  console.log("模型響應:", response);

  // 清理資源
  await crawler.cleanup();
  await browser.close();
}

main().catch(console.error);
```

### 2. 直接上傳本地文件

使用 `sendMultimodalMessageWithFile` 方法上傳本地圖像：

```typescript
const response = await crawler.sendMultimodalMessageWithFile(
  "這是什麼？",
  "/path/to/image.jpg"
);

console.log(response);
```

### 3. 使用多模態服務

直接使用 MultimodalService 進行圖像處理：

```typescript
import { MultimodalService } from 'gemini-api-tool';

const service = new MultimodalService();

// 驗證圖像
await service.validateImage(base64Data, 'image/jpeg');

// 處理圖像（包括壓縮和保存）
const result = await service.processImage(base64Data, 'image/jpeg');
console.log(`圖像已保存到: ${result.path}`);
console.log(`最終大小: ${(result.size / 1024).toFixed(2)} KB`);
console.log(`是否壓縮: ${result.wasCompressed}`);
```

---

## 高級用法

### 1. 自定義超時設置

```typescript
const response = await crawler.sendMultimodalMessage(
  "分析圖像",
  imageBase64,
  {
    timeout: 60000,        // 60 秒超時
    conversationId: 'chat-123'
  }
);
```

### 2. 圖像驗證和手動壓縮

```typescript
const service = new MultimodalService();

try {
  // 驗證圖像有效性
  await service.validateImage(base64Data, 'image/png');
  console.log("圖像驗證通過");

  // 讀取圖像文件
  const buffer = Buffer.from(base64Data, 'base64');

  // 手動壓縮（如需要）
  if (buffer.length > 4 * 1024 * 1024) {
    const compressed = await service.compressImage(buffer);
    console.log(`壓縮前: ${buffer.length}, 壓縮後: ${compressed.length}`);
  }
} catch (error) {
  console.error("圖像驗證失敗:", error.message);
}
```

### 3. 批量處理多個圖像

```typescript
import fs from 'fs/promises';
import path from 'path';

async function processMultipleImages() {
  const service = new MultimodalService();
  const imageDir = './images';

  const files = await fs.readdir(imageDir);
  const results = [];

  for (const file of files) {
    if (!['.jpg', '.png', '.webp'].some(ext => file.endsWith(ext))) {
      continue;
    }

    const filePath = path.join(imageDir, file);
    const fileData = await fs.readFile(filePath);
    const base64 = fileData.toString('base64');

    const mimeType = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
    const result = await service.processImage(base64, mimeType);

    results.push({
      file,
      ...result
    });

    // 立即清理臨時文件
    await service.cleanup(result.path);
  }

  return results;
}

const results = await processMultipleImages();
console.table(results);
```

### 4. 監控圖像處理進度

```typescript
async function processImageWithProgress(base64Data, mimeType) {
  const service = new MultimodalService();

  console.log("1. 驗證圖像...");
  await service.validateImage(base64Data, mimeType);
  console.log("✓ 驗證完成");

  console.log("2. 處理圖像...");
  const result = await service.processImage(base64Data, mimeType);
  console.log(`✓ 處理完成 (大小: ${result.size} 字節)`);

  if (result.wasCompressed) {
    console.log("✓ 圖像已壓縮");
  }

  return result;
}
```

### 5. 會話級別的圖像管理

```typescript
class ImageSession {
  private processedImages: string[] = [];
  private service = new MultimodalService();

  async addImage(base64Data, mimeType) {
    const result = await this.service.processImage(base64Data, mimeType);
    this.processedImages.push(result.path);
    return result;
  }

  async cleanup() {
    await this.service.cleanupMultiple(this.processedImages);
    this.processedImages = [];
  }

  getImageCount() {
    return this.processedImages.length;
  }
}

// 使用示例
const session = new ImageSession();
await session.addImage(image1Base64, 'image/jpeg');
await session.addImage(image2Base64, 'image/png');
console.log(`已處理 ${session.getImageCount()} 個圖像`);
await session.cleanup();
```

---

## API 參考

### GeminiCrawler

#### `sendMultimodalMessage(text, imagePath, options?)`

發送包含文本和圖像的多模態消息。

**參數**：
- `text` (string): 要發送的文本內容
- `imagePath` (string): 圖像路徑或 base64 數據
  - 支持本地路徑：`/path/to/image.jpg`
  - 支持 Data URL：`data:image/jpeg;base64,...`
- `options` (SendMultimodalMessageOptions, 可選)
  - `timeout` (number): 響應等待超時（毫秒），默認 60000
  - `conversationId` (string): 對話 ID

**返回**：
- Promise<string>: 模型的響應文本

**異常**：
- 圖像驗證失敗
- 上傳失敗
- 響應超時

**示例**：
```typescript
const response = await crawler.sendMultimodalMessage(
  "這是什麼",
  "data:image/png;base64,iVBORw0KGgo...",
  { timeout: 30000 }
);
```

#### `sendMultimodalMessageWithFile(text, imageFilePath, options?)`

使用本地文件發送多模態消息（便利方法）。

**參數**：
- `text` (string): 文本內容
- `imageFilePath` (string): 本地圖像文件完整路徑
- `options` (SendMultimodalMessageOptions, 可選)

**返回**：
- Promise<string>: 模型響應

**示例**：
```typescript
const response = await crawler.sendMultimodalMessageWithFile(
  "分析這個圖表",
  "C:\\Users\\Documents\\chart.png"
);
```

#### `getMultimodalService()`

獲取多模態服務實例。

**返回**：
- MultimodalService: 服務實例

**用途**：
- 直接訪問圖像驗證、壓縮等功能
- 自定義圖像處理流程

---

### MultimodalService

#### `validateImage(base64, mimeType)`

驗證圖像的有效性。

**參數**：
- `base64` (string): Base64 編碼的圖像數據
- `mimeType` (string): 圖像 MIME 類型
  - 支持：`image/jpeg`, `image/png`, `image/webp`

**返回**：
- Promise<boolean>: true 如果有效

**拋出**：
- 如果 MIME 類型不支持
- 如果 base64 編碼無效

#### `compressImage(buffer)`

壓縮圖像緩衝區。

**參數**：
- `buffer` (Buffer): 圖像數據

**返回**：
- Promise<Buffer>: 壓縮後的圖像數據

**特性**：
- 如果 <= 4MB，返回原始數據
- 如果 > 4MB，使用 Sharp 進行壓縮
- 分階段壓縮策略（2000x2000 → 1500x1500）

#### `processImage(base64, mimeType)`

完整的圖像處理流程。

**參數**：
- `base64` (string): Base64 圖像數據
- `mimeType` (string): MIME 類型

**返回**：
- Promise<ProcessImageResult>
  ```typescript
  {
    path: string;           // 臨時文件路徑
    size: number;          // 最終文件大小
    mimeType: string;      // 原始 MIME 類型
    wasCompressed: boolean; // 是否被壓縮
  }
  ```

#### `uploadToPage(page, imagePath, timeout?)`

上傳圖像到頁面。

**參數**：
- `page` (Page): Puppeteer Page 實例
- `imagePath` (string): 圖像文件路徑
- `timeout` (number, 可選): 等待超時（毫秒），默認 10000

**拋出**：
- 文件不存在
- 找不到上傳輸入元素
- 上傳失敗

#### `cleanup(imagePath)`

清理單個臨時文件。

**參數**：
- `imagePath` (string): 文件路徑

#### `cleanupMultiple(imagePaths)`

批量清理臨時文件。

**參數**：
- `imagePaths` (string[]): 文件路徑數組

#### `cleanupTempDirectory()`

清空整個臨時目錄。

#### `getTempDirectory()`

獲取臨時目錄路徑。

**返回**：
- string: 臨時目錄的完整路徑

---

## 錯誤處理

### 1. 圖像驗證錯誤

```typescript
try {
  await service.validateImage(data, 'image/gif');
} catch (error) {
  if (error.message.includes('Unsupported MIME type')) {
    console.error("不支持的圖像格式");
  } else if (error.message.includes('Invalid base64')) {
    console.error("base64 編碼無效");
  }
}
```

### 2. 上傳失敗

```typescript
try {
  await crawler.sendMultimodalMessage(text, imagePath);
} catch (error) {
  if (error.message.includes('Upload input element not found')) {
    console.error("找不到上傳按鈕");
  } else if (error.message.includes('Image file not found')) {
    console.error("圖像文件不存在");
  }
}
```

### 3. 響應超時

```typescript
try {
  const response = await crawler.sendMultimodalMessage(
    text,
    imagePath,
    { timeout: 30000 }
  );
} catch (error) {
  if (error.message.includes('timeout')) {
    console.error("等待響應超時，請增加超時時間");
  }
}
```

### 4. 完整的錯誤處理示例

```typescript
async function safeMultimodalMessage(text, imagePath) {
  const crawler = new GeminiCrawler();

  try {
    // 初始化
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await crawler.initialize(page);

    // 發送消息
    const response = await crawler.sendMultimodalMessage(text, imagePath, {
      timeout: 45000
    });

    return { success: true, response };

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);

    if (errorMsg.includes('Unsupported MIME type')) {
      return { success: false, error: '不支持的圖像格式' };
    } else if (errorMsg.includes('Image file not found')) {
      return { success: false, error: '圖像文件不存在' };
    } else if (errorMsg.includes('timeout')) {
      return { success: false, error: '操作超時' };
    } else if (errorMsg.includes('not initialized')) {
      return { success: false, error: '爬蟲未初始化' };
    } else {
      return { success: false, error: errorMsg };
    }

  } finally {
    // 清理
    await crawler.cleanup();
  }
}
```

---

## 常見問題

### Q1: 支持哪些圖像格式？

**A:** 當前支持以下格式：
- JPEG (`image/jpeg`)
- PNG (`image/png`)
- WebP (`image/webp`)

### Q2: 圖像大小有限制嗎？

**A:** 有的。支持的最大大小為 4MB。超過此限制的圖像會自動壓縮。

### Q3: 圖像壓縮會影響質量嗎？

**A:** 壓縮使用 80% 質量的 JPEG 格式，在大多數情況下能保留良好的視覺質量。如果仍超過 4MB，會再次壓縮至 70% 質量。

### Q4: 如何獲得壓縮比率信息？

**A:** 使用 `processImage()` 方法，返回的 `ProcessImageResult` 包含 `wasCompressed` 字段。你也可以比較原始和最終大小。

### Q5: 臨時文件會自動清理嗎？

**A:** 是的。多模態消息發送方法在完成後會自動清理臨時文件（在 finally 塊中）。你也可以手動調用 `cleanup()` 方法。

### Q6: 如何使用 base64 圖像？

**A:** 有兩種方式：
- Data URL 格式：`data:image/jpeg;base64,{base64_data}`
- 直接 base64 字符串（使用 `MultimodalService.processImage()`）

### Q7: 上傳失敗時會自動重試嗎？

**A:** 是的。上傳失敗時會自動重試最多 2 次，每次重試間隔 1 秒。

### Q8: 如何自定義上傳選擇器？

**A:** 目前選擇器是硬編碼的。如需自定義，可以直接修改 `MultimodalService` 中的 `uploadSelectors` 數組。

### Q9: 是否支持同時上傳多個圖像？

**A:** 當前 `sendMultimodalMessage()` 一次只支持一個圖像。要上傳多個圖像，需要多次調用該方法。

### Q10: 臨時文件存儲在哪裡？

**A:** 臨時文件存儲在 `data/temp/` 目錄中。使用 `getTempDirectory()` 可以獲取完整路徑。

---

## 最佳實踐

1. **始終在 finally 中清理資源**
   ```typescript
   let service = new MultimodalService();
   try {
     const result = await service.processImage(data, mimeType);
   } finally {
     await service.cleanup(result.path);
   }
   ```

2. **為長操作設置適當的超時**
   ```typescript
   await crawler.sendMultimodalMessage(text, image, {
     timeout: 120000 // 2 分鐘
   });
   ```

3. **驗證文件在使用前存在**
   ```typescript
   const fs = require('fs/promises');
   try {
     await fs.access(filePath);
     // 文件存在
   } catch {
     console.error("文件不存在");
   }
   ```

4. **使用 conversationId 追蹤對話**
   ```typescript
   const conversationId = generateUUID();
   await crawler.sendMultimodalMessage(text, image, {
     conversationId
   });
   ```

5. **在生產環境中添加重試邏輯**
   ```typescript
   async function sendWithRetry(text, image, maxRetries = 3) {
     for (let i = 0; i < maxRetries; i++) {
       try {
         return await crawler.sendMultimodalMessage(text, image);
       } catch (error) {
         if (i === maxRetries - 1) throw error;
         await new Promise(r => setTimeout(r, 1000 * (i + 1)));
       }
     }
   }
   ```

---

## 相關資源

- [Phase 4 實現報告](./PHASE4_IMPLEMENTATION.md)
- [Gemini API 文檔](https://ai.google.dev/docs)
- [Puppeteer 文檔](https://pptr.dev/)
- [Sharp 文檔](https://sharp.pixelplumbing.com/)
