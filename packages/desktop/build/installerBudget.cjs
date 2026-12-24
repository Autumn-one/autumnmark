const { stat } = require('node:fs/promises')
const { basename } = require('node:path')

module.exports = async ({ artifactPaths }) => {
  for (const file of artifactPaths) {
    if (!file.endsWith('-setup.exe')) continue
    const { size } = await stat(file)
    console.log(`${basename(file)} = ${size} bytes`)
    if (size >= 140_000_000) throw new Error('Windows installer must be smaller than 140 MB')
  }
  return []
}
