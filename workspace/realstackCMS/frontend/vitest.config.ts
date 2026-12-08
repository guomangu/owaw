import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: 'react-native-web' },
      { find: /^@\//, replacement: `${path.resolve(__dirname, 'src')}/` },
      { find: /^expo-constants$/, replacement: `${path.resolve(__dirname, 'tests/mocks/expo-constants.ts')}` },
      { find: /^react-native-safe-area-context$/, replacement: `${path.resolve(__dirname, 'tests/mocks/safe-area.ts')}` },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    maxWorkers: 1,
  },
})
