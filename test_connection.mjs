#!/usr/bin/env node

import puppeteer from 'puppeteer';

async function testConnection() {
  console.log('🧪 Testing Puppeteer connection capabilities\n');

  const browser = await puppeteer.launch({
    headless: false,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-setuid-sandbox',
    ],
  });

  try {
    const page = await browser.newPage();

    // 隱藏 webdriver
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });
    });

    // 測試 1: Google.com
    console.log('📝 TEST 1: Testing google.com');
    try {
      await page.goto('https://www.google.com', {
        waitUntil: 'networkidle0',
        timeout: 30000,
      });
      console.log('✅ google.com: SUCCESS\n');
    } catch (error) {
      console.log(`❌ google.com: FAILED - ${error.message}\n`);
    }

    // 測試 2: Gemini
    console.log('📝 TEST 2: Testing gemini.google.com/app');
    try {
      await page.goto('https://gemini.google.com/app', {
        waitUntil: 'networkidle0',
        timeout: 30000,
      });
      console.log('✅ gemini.google.com/app: SUCCESS');
      console.log(`Current URL: ${page.url()}\n`);
    } catch (error) {
      console.log(`❌ gemini.google.com/app: FAILED - ${error.message}\n`);
    }

    // 測試 3: 檢查是否被重定向
    console.log('📝 TEST 3: Checking current page URL');
    const url = page.url();
    console.log(`Current URL: ${url}`);

    if (url.includes('accounts.google.com') || url.includes('signin')) {
      console.log('⚠️  Redirected to Google Sign-in - this is expected\n');
    } else if (url.includes('gemini.google.com')) {
      console.log('✅ Successfully loaded Gemini\n');
    } else {
      console.log('⚠️  Unexpected URL\n');
    }

    // 測試 4: 檢查頁面內容
    console.log('📝 TEST 4: Checking page title and content');
    const title = await page.title();
    console.log(`Page title: ${title}`);
    const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 100));
    console.log(`Body text (first 100 chars): ${bodyText}\n`);

  } finally {
    await browser.close();
  }

  console.log('✅ Connection test completed');
}

testConnection().catch(console.error);
