import { computed, inject, onBeforeUnmount, onMounted, provide, ref, watch, type ComputedRef, type InjectionKey } from 'vue'
import { experienceId, interactionFlags, optionsFor, type ExperienceOptions, type InteractionOptions } from '@shared/themeExperience'
import type { LocalTheme } from '@shared/localTheme'
import { audioError, listenForAudioFocus, mix, playVoiceRecording, playing, silence } from '../themeAudio/mixer'
import { usePreferencesStore } from '@/store/preferences'
import { sceneFor } from './registry'

type Theme = string | LocalTheme
const experiences: InjectionKey<ComputedRef<ExperienceOptions[]>> = Symbol('themeExperiences')

export function provideExperiences(read: () => ExperienceOptions[]) {
  provide(experiences, computed(read))
}

export function useExperience(theme: () => Theme) {
  const settings = inject(experiences)
  return computed(() => {
    const value = theme()
    const id = typeof value === 'string' ? value : value.id
    return optionsFor(settings?.value, id)
  })
}

export function interactionSettings(options: ExperienceOptions, previous?: InteractionOptions): InteractionOptions {
  if (previous?.level === options.level && interactionFlags.every(key => previous[key] === options[key])) return previous
  const settings = { level: options.level } as InteractionOptions
  for (const key of interactionFlags) settings[key] = options[key]
  return settings
}

export const displayedExperience: InjectionKey<ComputedRef<Theme>> = Symbol('displayedExperience')

export function useAudioSession(theme: () => Theme, editor?: { active: () => boolean; focus: () => boolean; ready: () => boolean }) {
  const store = usePreferencesStore()
  const options = computed(() => {
    const value = theme()
    return optionsFor(store.themeExperiences, typeof value === 'string' ? value : value.id)
  })
  const scene = computed(() => experienceId(theme()))
  const preview = ref(false)
  const active = ref(document.hasFocus())
  const available = computed(() => !!sceneFor(scene.value))
  let timer = 0
  let voiceOnly = false
  let write = Promise.resolve()
  let entered = ''
  const events = new AbortController()
  const { signal } = events
  let dispose: (() => void) | undefined
  const refresh = () => {
    active.value = document.hasFocus() && !document.hidden
    if (!active.value) preview.value = false
  }
  const focused = computed(() => editor ? editor.active() : active.value)
  async function update() {
    const prefs = options.value
    if (!available.value || (!preview.value && editor && !editor.ready()) ||
      (!preview.value && (!editor || !prefs.sound)) ||
      (!focused.value && (prefs.pause || playing.value !== prefs.id))) {
      silence()
      return
    }
    const enter = !preview.value && entered !== prefs.id
    try {
      const mutedLoops = preview.value && voiceOnly ? { music: 0, ambient: 0 } : {}
      await mix({ scene: scene.value, options: { ...prefs, ...mutedLoops, sound: true }, focus: !!editor?.focus(),
        preview: preview.value }, enter)
      if (playing.value === prefs.id && !preview.value) entered = prefs.id
    } catch {
      audioError.value = true
    }
  }
  function endPreview() {
    window.clearTimeout(timer)
    preview.value = false
  }
  async function audition(voice = false) {
    if (voice && (!options.value.tracks.voice || !options.value.voice)) return
    if (preview.value && !voice) {
      endPreview()
      return
    }
    if (!editor || !options.value.sound || !editor.ready()) {
      voiceOnly = voice && (!preview.value || voiceOnly)
      preview.value = true
      window.clearTimeout(timer)
      timer = window.setTimeout(endPreview, voice ? 61000 : 20000)
    }
    await update()
    if (voice && playing.value === options.value.id) playVoiceRecording(voiceOnly && preview.value ? endPreview : undefined)
  }
  watch(() => options.value.id, () => {
    entered = ''
    endPreview()
  })
  watch([options, scene, available, focused, () => editor?.focus(), () => editor?.ready()], update)
  watch(preview, value => { if (!value) void update() })
  onMounted(() => {
    const off = window.electron.ipcRenderer.on('mt::theme::featured-updated', (_event, id, _revision, updated) => {
      if (!updated || scene.value !== id) return
      silence()
      void update()
    })
    signal.addEventListener('abort', off, { once: true })
    dispose = listenForAudioFocus()
    window.addEventListener('focus', refresh, { signal })
    window.addEventListener('blur', refresh, { signal })
    document.addEventListener('visibilitychange', refresh, { signal })
    void update()
  })
  onBeforeUnmount(() => {
    events.abort()
    window.clearTimeout(timer)
    dispose?.()
  })
  function patch(change: Partial<ExperienceOptions>): Promise<void> {
    const id = options.value.id
    const save = write.then(async() => {
      const value = { ...optionsFor(store.themeExperiences, id), ...change }
      const items = [...store.themeExperiences.filter(entry => entry?.id !== id), value]
      const result = await window.electron.ipcRenderer.invoke('mt::preferences::update', {
        themeExperiences: JSON.parse(JSON.stringify(items))
      })
      if (result.status !== 'persisted') throw new Error('Could not persist settings')
      store.themeExperiences = result.preferences.themeExperiences
    })
    write = save.catch(() => {})
    return save
  }
  const session = { patch, options, scene, available, preview, audition, endPreview }
  provide(sessionKey, session)
  return session
}

const sessionKey: InjectionKey<ReturnType<typeof useAudioSession>> = Symbol('themeAudioSession')
export function useSession() {
  const session = inject(sessionKey)
  if (!session) throw new Error('Missing theme session')
  return session
}
