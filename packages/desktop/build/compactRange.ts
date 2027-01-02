import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

function buildKernel(source: string, required: boolean, flags: string[] = []) {
  const rustc = process.platform === 'win32' ? 'rustc.exe' : 'rustc'
  const local = join(homedir(), '.cargo', 'bin', rustc)
  const result = spawnSync(existsSync(local) ? local : rustc, [
    '--edition=2021', '--target', 'wasm32-unknown-unknown', '--crate-type=cdylib',
    '-O', '-C', 'panic=abort', '-C', 'strip=symbols', ...flags,
    source, '-o', '-'
  ], { windowsHide: true })
  const message = result.stderr?.toString() ?? ''
  const missing = (result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT' ||
    message.includes('target may not be installed')
  if (missing && !required) {
    console.warn('Skipping ' + source + '. Install rustc and run rustup target add wasm32-unknown-unknown.')
    return '""'
  }
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(message)
  const bytes = result.stdout
  if (bytes.length >= 32 * 1024 || !WebAssembly.validate(bytes)) throw new Error('Invalid or oversized WASM kernel ' + source)
  return JSON.stringify(bytes.toString('base64'))
}

export function compactRangeDefine(root: string, required = !!process.env.CI) {
  return { AM3_RANGE_WASM: buildKernel(join(root, 'src/main/filesystem/compactImage/range.rs'), required) }
}

export function wordCountDefine(root: string, required = !!process.env.CI) {
  const limit = ['-C', 'link-arg=--max-memory=' + 3 * 1024 * 1024]
  return { WORD_COUNT_WASM: buildKernel(join(root, 'src/shared/wordCount.rs'), required, limit) }
}
