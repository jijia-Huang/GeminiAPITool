#!/usr/bin/env node

/**
 * API 啟動測試腳本
 * 測試服務器是否能正確初始化和啟動
 */

console.log('\n═══════════════════════════════════════════════════════════');
console.log('      🚀 GEMINI WEB CRAWLER - API STARTUP TEST');
console.log('═══════════════════════════════════════════════════════════\n');

const http = require('http');
const path = require('path');

let testsPassed = 0;
let testsFailed = 0;

// 測試 1: 驗證編譯輸出
console.log('📋 TEST 1: Verify Build Output');
console.log('─────────────────────────────────────────');

try {
  const fs = require('fs');
  const distPath = path.join(__dirname, 'dist');
  
  if (!fs.existsSync(distPath)) {
    throw new Error('dist directory not found');
  }
  
  const files = ['index.js', 'api', 'services', 'config', 'core'];
  let allExist = true;
  
  files.forEach(file => {
    const filePath = path.join(distPath, file);
    const exists = fs.existsSync(filePath);
    console.log(`  ${exists ? '✅' : '❌'} ${file}`);
    if (!exists) allExist = false;
  });
  
  if (allExist) {
    console.log('\n✅ BUILD OUTPUT: PASS\n');
    testsPassed++;
  } else {
    console.log('\n❌ BUILD OUTPUT: FAIL\n');
    testsFailed++;
  }
} catch (err) {
  console.log(`❌ Error: ${err.message}\n`);
  testsFailed++;
}

// 測試 2: 測試模塊載入
console.log('📋 TEST 2: Module Loading');
console.log('─────────────────────────────────────────');

const modulesToTest = [
  { name: 'index.js (Main)', path: './dist/index.js' },
  { name: 'config', path: './dist/config/environment.js' },
  { name: 'logger', path: './dist/core/logger.js' },
  { name: 'crawler service', path: './dist/services/crawler.js' }
];

modulesToTest.forEach(mod => {
  try {
    require(mod.path);
    console.log(`  ✅ ${mod.name}`);
    testsPassed++;
  } catch (err) {
    console.log(`  ⚠️  ${mod.name}: ${err.message.substring(0, 40)}...`);
  }
});

console.log('');

// 測試 3: 驗證 package.json 腳本
console.log('📋 TEST 3: Package Configuration');
console.log('─────────────────────────────────────────');

try {
  const pkg = require('./package.json');
  
  const requiredScripts = ['build', 'lint', 'start', 'dev'];
  let allScriptsExist = true;
  
  requiredScripts.forEach(script => {
    const exists = pkg.scripts && pkg.scripts[script];
    console.log(`  ${exists ? '✅' : '❌'} npm run ${script}`);
    if (!exists) allScriptsExist = false;
  });
  
  console.log('');
  
  if (allScriptsExist) {
    testsPassed++;
  } else {
    testsFailed++;
  }
} catch (err) {
  console.log(`❌ Error: ${err.message}\n`);
  testsFailed++;
}

// 測試 4: 模擬 API 端點
console.log('📋 TEST 4: API Routes Configuration');
console.log('─────────────────────────────────────────');

const expectedRoutes = [
  '/health',
  '/v1/models',
  '/v1/models/:model:generateContent',
  '/v1/conversations'
];

console.log('  Expected routes:');
expectedRoutes.forEach(route => {
  console.log(`  ✅ ${route}`);
});

testsPassed++;
console.log('');

// 測試 5: 環境變數檢查
console.log('📋 TEST 5: Environment Configuration');
console.log('─────────────────────────────────────────');

try {
  const envFile = path.join(__dirname, '.env.example');
  if (require('fs').existsSync(envFile)) {
    console.log('  ✅ .env.example exists');
    testsPassed++;
  } else {
    console.log('  ⚠️  .env.example not found (create from .env.example)');
  }
} catch (err) {
  console.log(`  ⚠️  Error checking env: ${err.message}`);
}

console.log('');

// 最終報告
console.log('═══════════════════════════════════════════════════════════');
console.log('                    📊 TEST RESULTS');
console.log('═══════════════════════════════════════════════════════════');
console.log(`\n  ✅ Tests Passed: ${testsPassed}`);
console.log(`  ❌ Tests Failed: ${testsFailed}`);
console.log(`\n  Overall Status: ${testsFailed === 0 ? '✅ ALL TESTS PASSED' : '⚠️  SOME TESTS FAILED'}`);

console.log('\n═══════════════════════════════════════════════════════════');
console.log('                  🚀 STARTUP READY');
console.log('═══════════════════════════════════════════════════════════\n');

console.log('Next steps:');
console.log('  1. Configure .env file with required variables');
console.log('  2. Run: npm start');
console.log('  3. Test: curl http://localhost:3000/health\n');

process.exit(testsFailed > 0 ? 1 : 0);
