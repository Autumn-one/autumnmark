import { featuredPack } from '../../util/featuredPacks'

interface Stamps {
  pupils?: HTMLImageElement
  qilin?: HTMLImageElement
}

let art: Stamps = {}
let revision = 0
let pending: Promise<void> | undefined

export function stamps(): Stamps {
  return art
}

async function decode(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

async function load() {
  const pack = await featuredPack('double-pupils')
  if (revision === pack.revision) return
  const [pupils, qilin] = await Promise.all([
    decode(pack.media['anime/double-pupils-iris.webp']),
    decode(pack.media['anime/double-pupils-qilin.webp'])
  ])
  art = { pupils, qilin }
  revision = pack.revision
}

export function prepareStamps() {
  // The vector paths stay available if the optional illustrations are still downloading.
  pending ??= load()
    .catch(() => {})
    .finally(() => {
      pending = undefined
    })
  return pending
}
