import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, process.env.AUTUMNMARK_PRO_DIR || '../autumnmark-pro')
const target = resolve(root, 'packages/desktop/.pro')
const [task, ...args] = process.argv.slice(2)
const tasks = ['dev', 'build', 'build:unpack', 'check', 'lint', 'typecheck', 'test', 'test:unit', 'test:e2e', 'pin']
if (!tasks.includes(task)) throw new Error('Expected a Pro task from ' + tasks.join(', '))
const version = readFileSync(resolve(source, 'host-api'), 'utf8').trim()
if (version !== '1') {
  throw new Error('Incompatible AutumnMark Pro checkout')
}

if (task === 'pin') {
  const git = (...args) => execFileSync('git', args, { cwd: source, encoding: 'utf8' }).trim()
  const head = git('rev-parse', 'HEAD')
  const status = git('status', '--porcelain')
  const remote = git('ls-remote', 'origin', 'refs/heads/develop').split(/\s/)[0]
  if (status || head !== remote) throw new Error('Pin a clean, published Pro develop revision')
  writeFileSync(resolve(root, 'packages/desktop/pro-revision'), head + '\n')
  console.log('Pinned AutumnMark Pro', head)
  process.exit(0)
}

// Public builds never resolve the neighbouring checkout. Stage only the two source trees so
// dependency resolution stays inside the desktop package on all three platforms.
mkdirSync(target)
const watchers = []
try {
  for (const entry of ['src', 'test', 'host-api']) {
    const from = resolve(source, entry)
    const to = resolve(target, entry)
    cpSync(from, to, { recursive: true })
    if (task === 'dev' && entry === 'src') {
      watchers.push(watch(from, { recursive: true }, (_, name) => {
        if (!name) return
        const path = resolve(from, name)
        const dest = resolve(to, relative(from, path))
        if (!dest.startsWith(to + sep)) return
        if (existsSync(path)) cpSync(path, dest, { recursive: true })
        else rmSync(dest, { force: true, recursive: true })
      }))
    }
  }

  if (task === 'test:e2e') {
    execFileSync(process.execPath, [process.env.npm_execpath, '-C', 'packages/desktop', 'run', 'build:test'], {
      cwd: root,
      env: { ...process.env, AUTUMNMARK_PRO: '1' },
      stdio: 'inherit'
    })
  }
  const child = spawn(process.execPath, [process.env.npm_execpath, 'run', task, ...args], {
    cwd: root,
    env: { ...process.env, AUTUMNMARK_PRO: '1' },
    stdio: 'inherit'
  })
  process.on('SIGINT', () => child.kill('SIGINT'))
  process.on('SIGTERM', () => child.kill('SIGTERM'))
  process.exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', code => resolve(code ?? 1))
  })
} finally {
  for (const watcher of watchers) watcher.close()
  rmSync(target, { recursive: true, force: true, maxRetries: 3 })
}
