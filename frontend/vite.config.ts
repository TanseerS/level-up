/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const sharedDir = fileURLToPath(new URL('../shared', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@shared': sharedDir },
  },
  server: {
    // Allow serving the repo-level shared/ folder (game rules shared with the Lambda backend).
    fs: { allow: ['..'] },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('@react-three') || id.includes('@pixiv')) return 'three'
          if (id.includes('node_modules/aws-amplify') || id.includes('node_modules/@aws-amplify') || id.includes('node_modules/@aws-sdk') || id.includes('node_modules/@smithy')) return 'amplify'
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
