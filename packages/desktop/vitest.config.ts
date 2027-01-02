import { defineConfig } from 'vitest/config'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { editionAliases } from './build/edition'
import vue from '@vitejs/plugin-vue'
import { compactRangeDefine, wordCountDefine } from './build/compactRange'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Node 25 turns on its own Web Storage, whose `localStorage` global shadows
// jsdom's, so specs that use storage fail. Node 20 has no such flag. Probe the
// positive spelling: Node 25 accepts `--no-experimental-webstorage` but lists
// only `--experimental-webstorage` in `allowedNodeEnvironmentFlags`.
const nodeWebStorageOff = process.allowedNodeEnvironmentFlags.has('--experimental-webstorage')
  ? ['--no-experimental-webstorage']
  : []

export default defineConfig({
  define: {
    ...wordCountDefine(__dirname, process.env.AM3_TEST_WASM === '1' || !!process.env.CI),
    ...(process.env.AM3_TEST_WASM === '1' ? compactRangeDefine(__dirname, true) : {}),
    LICENSE_TEST_HOOKS_ENABLED: 'false',
    LICENSE_BUILD_ID: '"vitest-build"'
  },
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    include: [
      'test/unit/specs/**/*.spec.ts',
      ...(process.env.AUTUMNMARK_PRO === '1' ? ['.pro/test/unit/specs/**/*.spec.ts'] : [])
    ],
    globals: true,
    execArgv: nodeWebStorageOff
  },
  resolve: {
    alias: {
      ...editionAliases(__dirname),
      '@': resolve(__dirname, 'src/renderer/src'),
      common: resolve(__dirname, 'src/common'),
      '@shared': resolve(__dirname, 'src/shared'),
      main_renderer: resolve(__dirname, 'src/main')
    },
    extensions: ['.mjs', '.ts', '.js', '.json']
  }
})
