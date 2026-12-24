const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { version } = require('../../package.json')

function developerEnvironment () {
  const where = path.join(process.env['ProgramFiles(x86)'], 'Microsoft Visual Studio', 'Installer', 'vswhere.exe')
  const vs = execFileSync(where, [
    '-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
    '-property', 'installationPath', '-utf8'
  ], { encoding: 'utf8' }).trim()
  if (!vs) throw new Error('Install the Visual Studio Desktop development with C++ workload')
  const setup = path.join(vs, 'VC', 'Auxiliary', 'Build', 'vcvars64.bat')
  const lines = execFileSync('cmd.exe', ['/d', '/u', '/c', 'call "' + setup + '" >nul && set'], {
    encoding: 'utf16le', windowsVerbatimArguments: true
  })
  const env = {}
  for (const line of lines.split(/\r?\n/)) {
    const split = line.indexOf('=')
    if (split > 0) env[line.slice(0, split)] = line.slice(split + 1)
  }
  return env
}

function verifyUpdater (file) {
  const pe = fs.readFileSync(file)
  const offset = pe.readUInt32LE(0x3c)
  if (pe.readUInt32LE(offset) !== 0x4550 || pe.readUInt16LE(offset + 4) !== 0x8664 ||
    pe.readUInt16LE(offset + 24 + 68) !== 2) {
    throw new Error('Expected a Windows x64 GUI updater')
  }
  execFileSync(file, ['--check'], { timeout: 10000 })
}

function buildUpdater (output) {
  const env = developerEnvironment()
  const cwd = path.dirname(output)
  fs.mkdirSync(cwd, { recursive: true })
  const options = { env, cwd, stdio: 'inherit' }
  const source = path.join(__dirname, 'AutumnMarkUpdater')
  const numeric = version.split('-')[0].split('.').join(',') + ',0'
  const resources = fs.readFileSync(source + '.rc', 'utf8')
    .replaceAll('PRODUCT_VERSION', numeric).replaceAll('VERSION_TEXT', JSON.stringify(version))
  fs.writeFileSync(path.join(cwd, 'updater.rc'), resources)
  execFileSync('rc.exe', ['/nologo', '/i', path.resolve(__dirname, '../../static'), 'updater.rc'], options)
  execFileSync('cl.exe', [
    '/nologo', '/std:c++20', '/permissive-', '/EHsc', '/O2', '/MT', '/W4', '/WX', '/utf-8',
    '/DUNICODE', '/D_UNICODE', '/Fo:updater.obj', '/Fe:' + output, source + '.cpp',
    '/link', 'updater.res', 'shell32.lib', 'bcrypt.lib', '/SUBSYSTEM:WINDOWS',
    "/MANIFESTUAC:level='asInvoker' uiAccess='false'"
  ], options)
  verifyUpdater(output)
}

exports.buildUpdater = buildUpdater
exports.developerEnvironment = developerEnvironment
if (require.main === module) {
  if (process.argv[2] === '--verify') verifyUpdater(process.argv[3])
  else buildUpdater(path.resolve(process.argv[2]))
}
