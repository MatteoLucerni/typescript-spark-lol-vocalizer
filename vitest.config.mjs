import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'happy-dom',
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: {
        statements: 42,
        branches: 47,
        functions: 42,
        lines: 42,
        'src/background/match/**': {
          statements: 95,
          branches: 88,
          functions: 95,
          lines: 95,
        },
        'src/background/**': {
          statements: 90,
          branches: 85,
          functions: 90,
          lines: 90,
        },
        'src/shared/**': {
          statements: 94,
          branches: 90,
          functions: 93,
          lines: 94,
        },
      },
    },
  },
});
