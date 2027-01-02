const updater = require('./buildUpdater.cjs')

exports.beforePack = context => {
  if (process.env.AUTUMNMARK_LICENSE_TEST_BUILD === '1') {
    throw new Error('Refusing to package desktop release with AUTUMNMARK_LICENSE_TEST_BUILD=1')
  }
  if (context.electronPlatformName === 'win32') {
    require('./windows/buildGlass.cjs').buildGlass()
  }
  return updater.beforePack(context)
}
