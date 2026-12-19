import { createRequire } from 'node:module'
import { statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '..')
const desktopDir = resolve(repoRoot, 'packages/desktop')
interface EsbuildModule {
  build(options: Record<string, unknown>): Promise<unknown>
}

const requireFromDesktop = createRequire(resolve(desktopDir, 'package.json'))
const esbuild = requireFromDesktop('esbuild') as EsbuildModule

const entry = resolve(desktopDir, 'src/skill/bridge.ts')
const outfile = resolve(desktopDir, 'static/skills/autumnmark/bridge.cjs')

async function main(): Promise<void> {
  await esbuild.build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    minifySyntax: true,
    minifyWhitespace: true,
    legalComments: 'none',
    alias: {
      '@shared': resolve(desktopDir, 'src/shared')
    },
    banner: {
      js: '// Generated from packages/desktop/src/skill/bridge.ts via scripts/build-skill-bridge.ts'
    }
  })

  const bytes = statSync(outfile).size
  if (bytes > 128 * 1024) {
    throw new Error(`bridge.cjs (${bytes} bytes) exceeds the 128 KiB skillInstall file limit`)
  }
  console.log(`Built ${outfile} (${bytes} bytes)`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
