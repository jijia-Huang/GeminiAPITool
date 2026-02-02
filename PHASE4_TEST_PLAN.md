# Phase 4 多模態支持 - 測試計劃

**實現完成日期**：2026-02-02
**測試計劃版本**：1.0
**目標受眾**：QA/Tester

---

## 測試概述

本計劃涵蓋 Phase 4 多模態支持功能的完整測試。包括單元測試、集成測試和端到端測試。

### 測試範圍
- MultimodalService：圖像驗證、壓縮、上傳
- GeminiCrawler：多模態消息發送
- 臨時文件管理
- 錯誤處理和恢復

### 測試環境
- Node.js 18+
- TypeScript 5.3+
- Puppeteer 23.0+
- Sharp 0.33+

---

## 單元測試

### 1. MultimodalService 測試

#### 1.1 validateImage() 測試

**測試用例 1.1.1：有效的 JPEG base64**
```typescript
test('validateImage should accept valid JPEG base64', async () => {
  const service = new MultimodalService();
  const validBase64 = Buffer.from('test image data').toString('base64');

  expect(await service.validateImage(validBase64, 'image/jpeg'))
    .toBe(true);
});
```

**測試用例 1.1.2：有效的 PNG base64**
```typescript
test('validateImage should accept valid PNG base64', async () => {
  const service = new MultimodalService();
  const validBase64 = Buffer.from('test image data').toString('base64');

  expect(await service.validateImage(validBase64, 'image/png'))
    .toBe(true);
});
```

**測試用例 1.1.3：有效的 WebP base64**
```typescript
test('validateImage should accept valid WebP base64', async () => {
  const service = new MultimodalService();
  const validBase64 = Buffer.from('test image data').toString('base64');

  expect(await service.validateImage(validBase64, 'image/webp'))
    .toBe(true);
});
```

**測試用例 1.1.4：不支持的 MIME 類型**
```typescript
test('validateImage should reject unsupported MIME type', async () => {
  const service = new MultimodalService();
  const validBase64 = Buffer.from('test').toString('base64');

  await expect(
    service.validateImage(validBase64, 'image/gif')
  ).rejects.toThrow('Unsupported MIME type');
});
```

**測試用例 1.1.5：無效的 base64 編碼**
```typescript
test('validateImage should reject invalid base64', async () => {
  const service = new MultimodalService();

  await expect(
    service.validateImage('not-valid-base64!!!', 'image/jpeg')
  ).rejects.toThrow('Invalid base64');
});
```

**測試用例 1.1.6：空 base64 字符串**
```typescript
test('validateImage should reject empty base64', async () => {
  const service = new MultimodalService();

  await expect(
    service.validateImage('', 'image/jpeg')
  ).rejects.toThrow('Invalid base64 data');
});
```

#### 1.2 compressImage() 測試

**測試用例 1.2.1：小於 4MB 的圖像不壓縮**
```typescript
test('compressImage should not compress images under 4MB', async () => {
  const service = new MultimodalService();
  const smallBuffer = Buffer.alloc(2 * 1024 * 1024); // 2MB

  const result = await service.compressImage(smallBuffer);
  expect(result.length).toBeLessThanOrEqual(smallBuffer.length);
});
```

**測試用例 1.2.2：大於 4MB 的圖像被壓縮**
```typescript
test('compressImage should compress images over 4MB', async () => {
  const service = new MultimodalService();
  // 注：實際測試需要真實的圖像數據或 Mock
  const largeImageBuffer = await createLarge5MBImageBuffer();

  const result = await service.compressImage(largeImageBuffer);
  expect(result.length).toBeLessThan(4 * 1024 * 1024);
});
```

**測試用例 1.2.3：壓縮後的圖像可被解析**
```typescript
test('compressed image should be valid', async () => {
  const service = new MultimodalService();
  const largeImageBuffer = await createLarge5MBImageBuffer();

  const compressed = await service.compressImage(largeImageBuffer);
  expect(compressed.length).toBeGreaterThan(0);
  // 驗證 JPEG 魔數
  expect(compressed[0]).toBe(0xFF);
  expect(compressed[1]).toBe(0xD8);
});
```

#### 1.3 processImage() 測試

**測試用例 1.3.1：完整的圖像處理流程**
```typescript
test('processImage should complete full pipeline', async () => {
  const service = new MultimodalService();
  const base64 = Buffer.from('test image').toString('base64');

  const result = await service.processImage(base64, 'image/jpeg');

  expect(result).toHaveProperty('path');
  expect(result).toHaveProperty('size');
  expect(result).toHaveProperty('mimeType', 'image/jpeg');
  expect(result).toHaveProperty('wasCompressed');
});
```

**測試用例 1.3.2：處理結果包含有效路徑**
```typescript
test('processImage result path should exist', async () => {
  const service = new MultimodalService();
  const base64 = Buffer.from('test').toString('base64');

  const result = await service.processImage(base64, 'image/png');

  const fs = require('fs/promises');
  await expect(fs.access(result.path)).resolves.not.toThrow();
});
```

**測試用例 1.3.3：處理結果記錄壓縮信息**
```typescript
test('processImage should record compression status', async () => {
  const service = new MultimodalService();

  // 小文件
  const smallBase64 = Buffer.alloc(1 * 1024 * 1024).toString('base64');
  const smallResult = await service.processImage(smallBase64, 'image/jpeg');
  expect(smallResult.wasCompressed).toBe(false);
});
```

#### 1.4 cleanup() 測試

**測試用例 1.4.1：單個文件清理**
```typescript
test('cleanup should remove temporary file', async () => {
  const service = new MultimodalService();
  const base64 = Buffer.from('test').toString('base64');

  const result = await service.processImage(base64, 'image/jpeg');
  const filePath = result.path;

  // 驗證文件存在
  const fs = require('fs/promises');
  await expect(fs.access(filePath)).resolves.not.toThrow();

  // 清理
  await service.cleanup(filePath);

  // 驗證文件已刪除
  await expect(fs.access(filePath)).rejects.toThrow();
});
```

**測試用例 1.4.2：不在臨時目錄的文件不被刪除**
```typescript
test('cleanup should not delete files outside temp directory', async () => {
  const service = new MultimodalService();
  const externalPath = '/some/other/path/file.jpg';

  // 應該不拋出錯誤
  await expect(service.cleanup(externalPath))
    .resolves.not.toThrow();
});
```

**測試用例 1.4.3：清理已刪除的文件不拋出錯誤**
```typescript
test('cleanup should handle already-deleted files', async () => {
  const service = new MultimodalService();
  const nonExistentPath = service.getTempDirectory() + '/nonexistent.jpg';

  await expect(service.cleanup(nonExistentPath))
    .resolves.not.toThrow();
});
```

### 2. GeminiCrawler 多模態方法測試

#### 2.1 uploadImage() 測試

**測試用例 2.1.1：成功上傳本地文件**
```typescript
test('uploadImage should upload file successfully', async () => {
  // 需要 Puppeteer Page Mock
  const mockPage = createMockPage();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const testImagePath = await createTestImageFile();

  await expect(
    crawler['uploadImage'](testImagePath)
  ).resolves.not.toThrow();
});
```

**測試用例 2.1.2：文件不存在時拋出錯誤**
```typescript
test('uploadImage should throw for non-existent file', async () => {
  const mockPage = createMockPage();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  await expect(
    crawler['uploadImage']('/nonexistent/file.jpg')
  ).rejects.toThrow('Image file not found');
});
```

#### 2.2 sendMultimodalMessage() 測試

**測試用例 2.2.1：發送本地文件路徑**
```typescript
test('sendMultimodalMessage should handle local file path', async () => {
  const mockPage = createMockPageWithResponse();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const testImagePath = await createTestImageFile();
  const response = await crawler.sendMultimodalMessage(
    'Describe this image',
    testImagePath
  );

  expect(typeof response).toBe('string');
  expect(response.length).toBeGreaterThan(0);
});
```

**測試用例 2.2.2：發送 Data URL 格式圖像**
```typescript
test('sendMultimodalMessage should handle Data URL format', async () => {
  const mockPage = createMockPageWithResponse();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const imageBase64 = Buffer.from('test').toString('base64');
  const dataUrl = `data:image/jpeg;base64,${imageBase64}`;

  const response = await crawler.sendMultimodalMessage(
    'What is this?',
    dataUrl
  );

  expect(typeof response).toBe('string');
});
```

**測試用例 2.2.3：未初始化爬蟲時拋出錯誤**
```typescript
test('sendMultimodalMessage should throw if not initialized', async () => {
  const crawler = new GeminiCrawler();

  await expect(
    crawler.sendMultimodalMessage('text', 'path')
  ).rejects.toThrow('not initialized');
});
```

**測試用例 2.2.4：無效的 base64 拋出錯誤**
```typescript
test('sendMultimodalMessage should reject invalid base64', async () => {
  const mockPage = createMockPage();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const invalidDataUrl = 'data:image/jpeg;base64,not-valid!!!';

  await expect(
    crawler.sendMultimodalMessage('text', invalidDataUrl)
  ).rejects.toThrow();
});
```

#### 2.3 sendMultimodalMessageWithFile() 測試

**測試用例 2.3.1：成功發送文件**
```typescript
test('sendMultimodalMessageWithFile should work', async () => {
  const mockPage = createMockPageWithResponse();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const testImagePath = await createTestImageFile();
  const response = await crawler.sendMultimodalMessageWithFile(
    'Analyze this',
    testImagePath
  );

  expect(typeof response).toBe('string');
});
```

**測試用例 2.3.2：文件不存在時拋出錯誤**
```typescript
test('sendMultimodalMessageWithFile should error on missing file', async () => {
  const mockPage = createMockPage();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  await expect(
    crawler.sendMultimodalMessageWithFile('text', '/nonexistent/file.jpg')
  ).rejects.toThrow('Image file not found');
});
```

---

## 集成測試

### 1. 完整多模態流程測試

**測試用例 3.1.1：文本 + 圖像完整流程**
```typescript
test('complete multimodal workflow', async () => {
  const service = new MultimodalService();
  const imageBase64 = await createTestImageBase64();

  // 1. 驗證
  await expect(
    service.validateImage(imageBase64, 'image/jpeg')
  ).resolves.toBe(true);

  // 2. 處理
  const result = await service.processImage(imageBase64, 'image/jpeg');
  expect(result.path).toBeDefined();

  // 3. 清理
  await expect(service.cleanup(result.path))
    .resolves.not.toThrow();
});
```

### 2. 臨時文件管理測試

**測試用例 3.2.1：批量清理文件**
```typescript
test('cleanupMultiple should remove multiple files', async () => {
  const service = new MultimodalService();
  const files = [];

  // 創建多個臨時文件
  for (let i = 0; i < 3; i++) {
    const result = await service.processImage(
      Buffer.from(`test${i}`).toString('base64'),
      'image/jpeg'
    );
    files.push(result.path);
  }

  // 批量清理
  await service.cleanupMultiple(files);

  // 驗證都被刪除
  const fs = require('fs/promises');
  for (const file of files) {
    await expect(fs.access(file)).rejects.toThrow();
  }
});
```

### 3. 錯誤恢復測試

**測試用例 3.3.1：上傳失敗自動重試**
```typescript
test('uploadImage should retry on failure', async () => {
  const mockPage = createMockPageWithUploadFailureThenSuccess();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const testImagePath = await createTestImageFile();

  // 應該在第二次重試成功
  await expect(
    crawler['uploadImage'](testImagePath)
  ).resolves.not.toThrow();
});
```

**測試用例 3.3.2：響應超時被正確捕獲**
```typescript
test('sendMultimodalMessage should timeout correctly', async () => {
  const mockPage = createMockPageThatNeverResponds();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const startTime = Date.now();

  await expect(
    crawler.sendMultimodalMessage('text', await createTestImageFile(), {
      timeout: 1000
    })
  ).rejects.toThrow('timeout');

  const elapsed = Date.now() - startTime;
  expect(elapsed).toBeGreaterThanOrEqual(1000);
  expect(elapsed).toBeLessThan(2000);
});
```

---

## 端到端測試

### 1. 實際瀏覽器集成測試

**測試用例 4.1.1：真實 Gemini 環境測試**
```typescript
test('E2E: sendMultimodalMessage with real browser', async () => {
  const browser = await puppeteer.launch({
    headless: false // 可視化測試
  });
  const page = await browser.newPage();

  const crawler = new GeminiCrawler();
  await crawler.initialize(page);

  // 使用真實圖像
  const imageBase64 = await fs.readFile('./test-assets/sample.jpg')
    .then(buf => buf.toString('base64'));

  const response = await crawler.sendMultimodalMessage(
    'What is in this image?',
    `data:image/jpeg;base64,${imageBase64}`,
    { timeout: 120000 }
  );

  expect(response.length).toBeGreaterThan(0);
  expect(response).not.toContain('Error');

  await crawler.cleanup();
  await browser.close();
}, 120000); // 2 分鐘超時
```

### 2. 資源清理驗證

**測試用例 4.2.1：所有臨時文件被清理**
```typescript
test('E2E: all temporary files cleaned up', async () => {
  const service = new MultimodalService();
  const tempDir = service.getTempDirectory();

  const fs = require('fs/promises');

  // 記錄初始文件數
  const initialFiles = await fs.readdir(tempDir);
  const initialCount = initialFiles.length;

  // 執行多個操作
  for (let i = 0; i < 5; i++) {
    const result = await service.processImage(
      Buffer.from(`test${i}`).toString('base64'),
      'image/jpeg'
    );
    await service.cleanup(result.path);
  }

  // 驗證文件數量相同（沒有遺漏的文件）
  const finalFiles = await fs.readdir(tempDir);
  expect(finalFiles.length).toBe(initialCount);
});
```

---

## 性能測試

### 1. 圖像壓縮性能

**測試用例 5.1.1：5MB 圖像壓縮時間**
```typescript
test('compressImage performance - 5MB image', async () => {
  const service = new MultimodalService();
  const largeBuffer = await create5MBImageBuffer();

  const startTime = Date.now();
  const result = await service.compressImage(largeBuffer);
  const elapsed = Date.now() - startTime;

  // 應在 5 秒內完成
  expect(elapsed).toBeLessThan(5000);
  expect(result.length).toBeLessThan(4 * 1024 * 1024);
});
```

### 2. 多模態消息發送性能

**測試用例 5.2.1：完整消息發送時間**
```typescript
test('sendMultimodalMessage performance', async () => {
  const mockPage = createMockPageWithResponse();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const startTime = Date.now();
  const response = await crawler.sendMultimodalMessage(
    'Test message',
    await createTestImageFile()
  );
  const elapsed = Date.now() - startTime;

  // 應在 30 秒內完成
  expect(elapsed).toBeLessThan(30000);
  expect(response.length).toBeGreaterThan(0);
});
```

---

## 邊界情況測試

### 1. 邊界值測試

**測試用例 6.1.1：恰好 4MB 的圖像**
```typescript
test('exactly 4MB image', async () => {
  const service = new MultimodalService();
  const buffer = Buffer.alloc(4 * 1024 * 1024);

  const result = await service.compressImage(buffer);
  expect(result).toBeDefined();
});
```

**測試用例 6.1.2：恰好 4MB + 1 字節的圖像**
```typescript
test('4MB + 1 byte image triggers compression', async () => {
  const service = new MultimodalService();
  const buffer = Buffer.alloc(4 * 1024 * 1024 + 1);

  // 應該進行壓縮
  const result = await service.compressImage(buffer);
  expect(result.length).toBeLessThan(4 * 1024 * 1024 + 1);
});
```

### 2. 特殊字符和編碼測試

**測試用例 6.2.1：UTF-8 文本與圖像**
```typescript
test('sendMultimodalMessage with UTF-8 text', async () => {
  const mockPage = createMockPageWithResponse();
  const crawler = new GeminiCrawler();
  await crawler.initialize(mockPage);

  const response = await crawler.sendMultimodalMessage(
    '這是一個中文測試😊🎉',
    await createTestImageFile()
  );

  expect(response).toBeDefined();
});
```

---

## 測試工具和 Mock 設置

### Mock 工具

```typescript
// Mock Page 創建
function createMockPage() {
  return {
    $: vi.fn().mockResolvedValue(null),
    waitForSelector: vi.fn().mockResolvedValue(null),
    evaluate: vi.fn().mockResolvedValue(true),
    keyboard: {
      type: vi.fn().mockResolvedValue(void 0)
    }
  };
}

// Mock 頁面帶上傳
function createMockPageWithUpload() {
  const page = createMockPage();
  const uploadInput = {
    uploadFile: vi.fn().mockResolvedValue(void 0),
    focus: vi.fn().mockResolvedValue(void 0)
  };
  page.$ = vi.fn().mockImplementation(selector => {
    if (selector.includes('file')) {
      return Promise.resolve(uploadInput);
    }
    return Promise.resolve(null);
  });
  return page;
}

// Mock 頁面帶響應
function createMockPageWithResponse() {
  const page = createMockPageWithUpload();
  const button = {
    click: vi.fn().mockResolvedValue(void 0)
  };
  page.$ = vi.fn().mockImplementation(selector => {
    if (selector.includes('Send')) {
      return Promise.resolve(button);
    }
    return Promise.resolve(null);
  });
  page.evaluate = vi.fn().mockResolvedValue(
    'This is a test response from the model.'
  );
  return page;
}
```

### 測試資源

```typescript
// 創建測試圖像
async function createTestImageFile() {
  const imagePath = path.join(os.tmpdir(), `test-${Date.now()}.jpg`);
  const buffer = Buffer.from('test image data');
  await fs.writeFile(imagePath, buffer);
  return imagePath;
}

// 創建 base64 圖像
async function createTestImageBase64() {
  return Buffer.from('test image data').toString('base64');
}
```

---

## 測試執行計劃

### Phase 1：單元測試（Day 1）
1. MultimodalService 所有公開方法
2. 驗證邏輯
3. 錯誤情況

### Phase 2：集成測試（Day 1-2）
1. 多模態流程
2. 臨時文件管理
3. 錯誤恢復

### Phase 3：E2E 測試（Day 2-3）
1. 真實瀏覽器測試
2. 資源清理驗證
3. 性能測試

### Phase 4：邊界和性能（Day 3）
1. 邊界情況
2. 特殊字符
3. 性能基準

---

## 測試覆蓋率目標

- **目標**：>90% 代碼覆蓋率
- **語句覆蓋率**：>90%
- **分支覆蓋率**：>85%
- **函數覆蓋率**：>95%

---

## 通過條件

✅ 所有測試用例必須通過
✅ 代碼覆蓋率 >= 90%
✅ 無內存洩漏（臨時文件完全清理）
✅ 性能達到預期
✅ 錯誤消息清晰有用

---

## 已知限制

1. 真實瀏覽器測試需要已登錄的 Gemini 會話
2. 某些文件上傳選擇器可能因 UI 變化而改變
3. 網絡延遲可能影響響應時間測試

---

## 測試環境清理

測試完成後，確保：
```bash
# 清理臨時文件
rm -rf data/temp/*

# 驗證日誌
cat logs/app.log
```

---

**測試準備完成，可以開始執行測試。**
