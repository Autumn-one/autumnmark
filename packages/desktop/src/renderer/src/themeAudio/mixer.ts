import { themePlugin } from '@shared/themePlugin'
import { ref } from 'vue'
import { channels, type Channel, type ExperienceOptions } from '@shared/themeExperience'
import { sceneFor, type Cue } from '../themeExperience/registry'
import { readTrack } from './tracks'

export const caption = ref('')
export const audioError = ref(false)
export const playing = ref('')
type Clip = { key: string; audio: HTMLAudioElement; url?: string; source?: MediaElementAudioSourceNode }
type Session = { scene: string; options: ExperienceOptions; focus: boolean; preview: boolean }

const clips = new Map<Channel, Clip>()
const buses = new Map<Channel, GainNode>()
let context: AudioContext | undefined
let current: Session | undefined
let request = 0
let talking = false
let voiceTimer = 0
let afterVoice: (() => void) | undefined
let cooldown = 0
let lastTap = 0
const offsets = new Map<Channel, { id: string; key: string; time: number }>()

function volume() {
  if (!current || !context) return
  const { focus, options } = current
  for (const [channel, bus] of buses) {
    const duck = talking && options.duck && channel !== 'voice' ? 0.22 : 1
    const level = options[channel] / 100 * duck * (focus && channel !== 'voice' ? 0.56 : 1)
    bus.gain.setTargetAtTime(level, context.currentTime, channel === 'music' || channel === 'ambient' ? 0.15 : 0.02)
  }
}

function stopClip(channel: Channel) {
  const clip = clips.get(channel)
  if (!clip) return
  clips.delete(channel)
  clip.audio.onended = clip.audio.onerror = null
  clip.audio.pause()
  clip.source?.disconnect()
  clip.audio.removeAttribute('src')
  clip.audio.load()
  if (clip.url) URL.revokeObjectURL(clip.url)
}

function finishVoice() {
  const done = afterVoice
  stopVoice()
  done?.()
}

function stopVoice() {
  afterVoice = undefined
  window.clearTimeout(voiceTimer)
  caption.value = ''
  stopClip('voice')
  talking = false
  volume()
}

export function previewGain(id: string, channel: Channel, value: number) {
  if (current?.options.id !== id) return
  current.options[channel] = value
  volume()
}

export function restartTracks(id: string) {
  if (playing.value === id) silence()
  for (const [channel, offset] of offsets) {
    if (offset.id === id) offsets.delete(channel)
  }
}

export function silence() {
  if (current && !current.preview) {
    for (const [channel, clip] of clips) {
      if (clip.audio.loop && clip.audio.currentTime) {
        offsets.set(channel, { id: current.options.id, key: clip.key, time: clip.audio.currentTime })
      }
    }
  }
  request++
  current = undefined
  playing.value = ''
  stopVoice()
  for (const channel of channels) stopClip(channel)
  if (context) void context.suspend()
}

function play(channel: Channel, sound?: string, loop = false) {
  if (!current || !context) return
  const selected = current.options.tracks[channel]
  const scene = current.scene
  const key = selected?.key ?? sound
  if (!key) return
  const previous = clips.get(channel)
  if (loop && previous?.key === key) return
  stopClip(channel)
  const audio = new Audio()
  const clip: Clip = { audio, key }
  const mixer = context
  const resume = loop && !current.preview ? offsets.get(channel) : undefined
  const offset = resume?.id === current.options.id && resume.key === key ? resume.time : 0
  clips.set(channel, clip)
  function fail() {
    if (clips.get(channel) !== clip) return
    audioError.value = true
    if (channel === 'voice') finishVoice()
    else stopClip(channel)
  }
  async function start() {
    if (selected) {
      const bytes = await readTrack(selected.key)
      if (clips.get(channel) !== clip) return
      clip.url = URL.createObjectURL(bytes)
    }
    audio.loop = loop
    audio.onerror = fail
    audio.onended = () => {
      if (channel === 'voice') finishVoice()
      else stopClip(channel)
    }
    let src = clip.url
    if (!src) src = await window.electron.ipcRenderer.invoke('mt::theme::featured-track', scene, clip.key)
    if (clips.get(channel) !== clip) return
    audio.src = src
    if (offset) audio.currentTime = offset
    clip.source = mixer.createMediaElementSource(audio)
    const bus = buses.get(channel)
    if (!bus) return
    clip.source.connect(bus)
    await audio.play()
  }
  void start().catch(fail)
}

export function playVoiceRecording(done?: () => void) {
  const recording = current?.options.tracks.voice
  if (!current?.options.voice || !recording) return
  stopVoice()
  afterVoice = done
  audioError.value = false
  cooldown = Date.now() + 15000
  talking = true
  volume()
  voiceTimer = window.setTimeout(finishVoice, 61000)
  if (current.options.captions) caption.value = recording.name
  play('voice')
}

export function soundCue(id: string, cue: Cue) {
  if (!current || current.scene !== id) return
  const { options } = current
  const scene = sceneFor(id)
  if (!scene) return
  if (cue === 'story' || cue === 'milestone') {
    if (options.effects && (themePlugin(id)?.options.link || cue === 'milestone')) play('effects', 'chime')
    if (Date.now() >= cooldown && (options.trigger === 'all' || (cue === 'story' && options.trigger === 'story'))) {
      playVoiceRecording()
    }
    return
  }
  if (!options.effects) return
  if (cue === 'wheel' || cue === 'circle' || cue === 'middle') {
    const sound = themePlugin(id)?.options.cues?.[cue]
    if (!sound || (cue === 'wheel' && Date.now() - lastTap < 320)) return
    lastTap = Date.now()
    play('effects', sound)
    return
  }
  if (Date.now() - lastTap < 160) return
  lastTap = Date.now()
  play('effects', cue === 'save' ? 'paper' : cue === 'task' ? 'chime' : scene.effects)
}

export async function mix(session: Session, enter = false): Promise<void> {
  const scene = sceneFor(session.scene)
  const { options } = session
  if (!scene || !options.sound) {
    silence()
    return
  }
  const before = ++request
  const changed = current?.options.id !== options.id || current.scene !== session.scene || session.preview !== current.preview
  if (changed) {
    if (context && current && !current.preview) {
      for (const bus of buses.values()) bus.gain.setTargetAtTime(0, context.currentTime, 0.03)
      await new Promise(resolve => window.setTimeout(resolve, 120))
      if (before !== request) return
    }
    silence()
    cooldown = 0
    audioError.value = false
    const token = request
    const claimed = await window.electron.ipcRenderer.invoke('mt::theme::claim-audio')
    if (!claimed || token !== request) return
    if (!context) {
      context = new AudioContext()
      for (const channel of channels) {
        const bus = context.createGain()
        bus.gain.value = 0
        bus.connect(context.destination)
        buses.set(channel, bus)
      }
    }
    await context.resume()
    if (token !== request) return
    playing.value = options.id
  }
  if (current && (current.options.voice !== options.voice ||
    current.options.tracks.voice?.key !== options.tracks.voice?.key)) stopVoice()
  if (!options.effects) stopClip('effects')
  if (!options.captions) caption.value = ''
  current = session
  if (changed && context) {
    for (const bus of buses.values()) {
      bus.gain.cancelScheduledValues(context.currentTime)
      bus.gain.setValueAtTime(0, context.currentTime)
    }
  }
  volume()
  for (const channel of ['music', 'ambient'] as const) {
    if (options[channel]) play(channel, channel === 'music' && options.score !== 'auto' ? options.score : scene[channel], true)
    else stopClip(channel)
  }
  if (enter && ['enter', 'all'].includes(options.trigger)) playVoiceRecording()
}

export function listenForAudioFocus() {
  const off = window.electron.ipcRenderer.on('mt::theme::silence', silence)
  return () => {
    off()
    silence()
    const old = context
    context = undefined
    buses.clear()
    if (old) void old.close()
  }
}
