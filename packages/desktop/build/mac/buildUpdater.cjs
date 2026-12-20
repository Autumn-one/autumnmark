const { execFileSync } = require('node:child_process')
const path = require('node:path')

function buildUpdater (output, arch) {
  const target = arch === 'x64' ? 'x86_64' : 'arm64'
  execFileSync('/usr/bin/xcrun', [
    'clang', '-arch', target, '-mmacosx-version-min=12.0', '-fobjc-arc', '-framework', 'AppKit',
    '-O2', path.join(__dirname, 'AutumnMarkUpdater.m'), '-o', output
  ], { stdio: 'inherit' })
  execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', output])
}

exports.beforePack = ({ electronPlatformName, packager }) => {
  if (electronPlatformName === 'darwin') {
    buildUpdater(path.join(packager.projectDir, 'out', 'AutumnMarkUpdater'), 'arm64')
  }
}

if (require.main === module) buildUpdater(process.argv[2], process.arch)
