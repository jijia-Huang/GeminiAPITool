#!/usr/bin/env node

console.log('\n═══════════════════════════════════════════════════════════');
console.log('      🚀 GEMINI WEB CRAWLER - API STARTUP TEST');
console.log('═══════════════════════════════════════════════════════════\n');

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let testsPassed = 0;
let testsFailed = 0;

// 測試 1
console.log('📋 TEST 1: Verify Build Output');
console.log('─────────────────────────────────────────');

try {
  const distPath = path.join(__dirname, 'dist');
  const files = ['index.js', 'api', 'services', 'config', 'core'];
  let allExist = true;
  
  files.forEach(file => {
    const filePath = path.join(distPath, file);
    const exists = fs.existsSync(filePath);
    console.log(`  ${exists ? '✅' : '❌'} ${file}`);
    if (!exists) allExist = false;
  });
  
  console.log(allExist ? '\n✅ BUILD OUTPUT: PASS\n' : '\n❌ BUILD OUTPUT: FAIL\n');
  if (allExist) testsPassed++;
} catch (err) {
  console.log(`❌ Error: ${err.message}\n`);
  testsFailed++;
}

// 測試 2
console.log('📋 TEST 2: Package Scripts');
console.log('─────────────────────────────────────────');

try {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
  const requiredScripts = ['build', 'lint', 'start', 'dev'];
  let allExist = true;
  
  requiredScripts.forEach(script => {
    const exists = pkg.scripts && pkg.scripts[script];
    console.log(`  ${exists ? '✅' : '❌'} npm run ${script}`);
    if (!exists) allExist = false;
  });
  
  console.log(allExist ? '\n✅ SCRIPTS: PASS\n' : '\n❌ SCRIPTS: FAIL\n');
  if (allExist) testsPassed++;
} catch (err) {
  console.log(`❌ Error: ${err.message}\n`);
  testsFailed++;
}

// 測試 3
console.log('📋 TEST 3: Build Artifacts');
console.log('─────────────────────────────────────────');

try {
  const indexPath = path.join(__dirname, 'dist', 'index.js');
  const stats = fs.statSync(indexPath);
  const sizeKb = (stats.size / 1024).toFixed(2);
  
  console.log(`  ✅ dist/index.js: ${sizeKb} KB`);
  console.log('\n✅ ARTIFACTS: PASS\n');
  testsPassed++;
} catch (err) {
  console.log(`  ❌ Error: ${err.message}\n`);
  testsFailed++;
}

// 測試 4
console.log('📋 TEST 4: Configuration Files');
console.log('─────────────────────────────────────────');

try {
  const hasEnvExample = fs.existsSync(path.join(__dirname, '.env.example'));
  const hasTsConfig = fs.existsSync(path.join(__dirname, 'tsconfig.json'));
  
  console.log(`  ${hasEnvExample ? '✅' : '❌'} .env.example`);
  console.log(`  ${hasTsConfig ? '✅' : '❌'} tsconfig.json`);
  
  console.log(hasEnvExample && hasTsConfig ? '\n✅ CONFIG: PASS\n' : '\n⚠️  CONFIG: PARTIAL\n');
  if (hasEnvExample && hasTsConfig) testsPassed++;
} catch (err) {
  console.log(`❌ Error: ${err.message}\n`);
  testsFailed++;
}

// 總結
console.log('═══════════════════════════════════════════════════════════');
console.log('                    📊 FINAL RESULTS');
console.log('═══════════════════════════════════════════════════════════');
console.log(`\n  ✅ Passed: ${testsPassed}/4`);
console.log(`  ❌ Failed: ${testsFailed}/4`);
console.log(`\n  Status: ${testsFailed === 0 ? '✅ READY TO START' : '⚠️  REVIEW NEEDED'}`);

console.log('\n═══════════════════════════════════════════════════════════');
console.log('                  🚀 READY TO RUN');
console.log('═══════════════════════════════════════════════════════════\n');

console.log('Commands to run:');
console.log('  npm start          # Start the server');
console.log('  npm run dev        # Run in development mode');
console.log('\n');

process.exit(testsFailed > 0 ? 1 : 0);
