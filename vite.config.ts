import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const domTests = ['src/**/*.test.tsx', 'src/**/*.dom.test.ts']

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://localhost:8788' },
  },
  test: {
    passWithNoTests: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'functions/**/*.test.ts', 'scripts/**/*.test.ts'],
          exclude: domTests,
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: domTests,
          setupFiles: ['src/test/setup.ts'],
        },
      },
    ],
  },
})
