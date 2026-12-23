import { channels, type Channel, type TrackSelection } from '@shared/themeExperience'

const sounds = import.meta.glob<string>([
  './sounds/{pines,spring,orbit,flight,midnight,theatre,rift,reunion}.ogg',
  './sounds/{brook,leaves,rain,waves,space,falls}.ogg',
  './sounds/{drop,chime,paper,bell,spark,wing,leaf,skip,rustle}.ogg'
], { query: '?url', import: 'default', eager: true })

export function builtin(name: string): string {
  return sounds['./sounds/' + name + '.ogg']
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('autumnmark.theme-audio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('clips')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function readTrack(key: string): Promise<Blob> {
  const db = await database()
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const request = db.transaction('clips').objectStore('clips').get(key)
      request.onsuccess = () => {
        if (request.result instanceof Blob) resolve(request.result)
        else reject(new Error('Missing audio'))
      }
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}

async function check(blob: Blob, channel: Channel) {
  if (!blob.size || blob.size > 32 * 1024 * 1024) throw new Error('Invalid size')
  const url = URL.createObjectURL(blob)
  try {
    await new Promise<void>((resolve, reject) => {
      const audio = new Audio()
      const timeout = window.setTimeout(() => finish(false), 8000)
      function finish(valid: boolean) {
        window.clearTimeout(timeout)
        audio.onloadedmetadata = audio.onerror = null
        audio.removeAttribute('src')
        audio.load()
        if (valid) resolve()
        else reject(new Error('Invalid audio'))
      }
      audio.onloadedmetadata = () => finish(audio.duration > 0 &&
        audio.duration <= (channel === 'effects' ? 8 : channel === 'voice' ? 60 : 1800))
      audio.onerror = () => finish(false)
      audio.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function clearTracks(id: string) {
  await updateTracks(id, {}, channels.map(channel => ({ channel })))
}

export type TrackEdit = { channel: Channel; blob?: Blob; name?: string }
export async function updateTracks(id: string, tracks: Partial<Record<Channel, TrackSelection>>, edits: TrackEdit[]) {
  for (const edit of edits) {
    if (edit.blob) await check(edit.blob, edit.channel)
  }
  const next = { ...tracks }
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('clips', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      const store = tx.objectStore('clips')
      for (const { channel, blob, name } of edits) {
        const key = id + '/' + channel
        if (blob && name) {
          store.put(blob, key)
          next[channel] = { key, name }
        } else {
          store.delete(key)
          delete next[channel]
        }
      }
    })
    return next
  } finally {
    db.close()
  }
}
