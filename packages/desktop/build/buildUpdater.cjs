const path = require('node:path')

exports.beforePack = context => {
  if (context.electronPlatformName === 'win32') {
    const { buildUpdater } = require('./windows/buildUpdater.cjs')
    buildUpdater(path.join(context.packager.projectDir, 'out', 'AutumnMarkUpdater.exe'))
  } else if (context.electronPlatformName === 'darwin') {
    require('./mac/buildUpdater.cjs').beforePack(context)
  }
}
