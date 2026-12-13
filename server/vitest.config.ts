import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://aetheria:aetheria@localhost:5432/aetheria_test',
      JWT_SECRET: 'test-secret-test-secret-test-secret-32',
      PAYMENTS_MODE: 'mock',
      WEB_ORIGIN: 'http://localhost:5173',
      RAZORPAY_WEBHOOK_SECRET: 'whsec_test'
    }
  }
});
