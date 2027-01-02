const { spawnSync } = require('node:child_process')
const { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } = require('node:fs')
const { homedir } = require('node:os')
const { join, resolve } = require('node:path')

function buildGlass (required = true) {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    if (required) throw new Error('Windows glass requires an x64 Windows builder')
    return
  }
  const out = resolve(__dirname, '../../out')
  const target = join(out, 'target-glass')
  const dll = 'autumnmark_glass.dll'
  const dest = join(out, dll)
  const cargo = join(homedir(), '.cargo', 'bin', 'cargo.exe')
  const triple = 'x86_64-pc-windows-msvc'
  const env = { ...process.env, CARGO_TARGET_DIR: target, CARGO_NET_GIT_FETCH_WITH_CLI: 'true', RUSTFLAGS: '-C target-feature=+crt-static' }
  const args = ['--locked', '--release', '--target', triple]
  const cwd = join(__dirname, 'glass')
  mkdirSync(out, { recursive: true })
  rmSync(dest, { force: true })
  function run (command) {
    const result = spawnSync(existsSync(cargo) ? cargo : 'cargo', [command, ...args], {
      cwd, env, windowsHide: true, stdio: 'inherit'
    })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error('Glass ' + command + ' failed')
  }
  try {
    run('build')
    if (required && process.env.CI) run('test')
  } catch (error) {
    if (required) throw error
    console.warn('Real-time refraction unavailable. Using Windows Acrylic.', error.message)
    return
  }
  const binary = join(target, triple, 'release', dll)
  const bytes = readFileSync(binary)
  const pe = bytes.readUInt32LE(0x3c)
  if (bytes.readUInt16LE(pe + 4) !== 0x8664 || /(?:VCRUNTIME|MSVCP)\d+(?:_\d+)?\.dll/i.test(bytes.toString('latin1'))) {
    throw new Error('Expected a Windows x64 glass library with static CRT')
  }
  copyFileSync(binary, dest)
  console.log(dll + ' = ' + bytes.length + ' bytes')
}

exports.buildGlass = buildGlass
if (require.main === module) buildGlass(!process.argv.includes('--optional'))
