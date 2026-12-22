import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'tests',testMatch:'*.spec.ts',timeout:90000,workers:1,use:{baseURL:process.env.TEST_URL||'http://127.0.0.1:3000',channel:process.env.CI?'chromium':'chrome'},webServer:process.env.TEST_URL?undefined:{command:'npm run start -- --hostname 127.0.0.1',url:'http://127.0.0.1:3000',reuseExistingServer:!process.env.CI}})
