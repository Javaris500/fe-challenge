import { resolve } from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@renderer': resolve('src/renderer/src'),
      '@shared': resolve('src/shared')
    }
  },
  test: {
    passWithNoTests: true,
    projects: [
      {
        // Pure TypeScript: runs on any Node
        extends: true,
        test: {
          name: 'renderer',
          environment: 'node',
          include: ['src/renderer/**/*.test.{ts,tsx}']
        }
      },
      {
        // better-sqlite3 is compiled for Electron, so these run on Electron's Node (yarn test:main)
        extends: true,
        test: { name: 'main', environment: 'node', include: ['src/main/**/*.test.ts'] }
      }
    ]
  }
})
