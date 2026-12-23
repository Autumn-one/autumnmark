import { computed, inject, onBeforeUnmount, onMounted, provide, watch, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { provideExperiences } from '../themeExperience/controller'
import type { UserPreferences } from '@shared/types/preferences'

export type MotionPreferences = Pick<UserPreferences,
  'themeMotion' | 'themeMotionReduce' | 'themeMotionPauseTyping' | 'themeMotionPauseBackground' | 'themeMotionDisableLargeFiles'>

const motionPreferences: InjectionKey<ComputedRef<MotionPreferences>> = Symbol('motionPreferences')
export const displayedTheme: InjectionKey<ComputedRef<string>> = Symbol('displayedTheme')

export function provideMotionPreferences(read: () => MotionPreferences & Pick<UserPreferences, 'themeExperiences'>): void {
  provideExperiences(() => read().themeExperiences)
  provide(motionPreferences, computed(() => {
    const { themeMotion, themeMotionReduce, themeMotionPauseTyping, themeMotionPauseBackground, themeMotionDisableLargeFiles } = read()
    return { themeMotion, themeMotionReduce, themeMotionPauseTyping, themeMotionPauseBackground, themeMotionDisableLargeFiles }
  }))
}

export function useMotionPreferences() {
  return inject(motionPreferences)
}

export function usePreviewMotion(frame: Ref<HTMLIFrameElement | undefined>, visible?: () => boolean) {
  // An iframe loses focus when the user moves to a control in the same window.
  const notify = (): void => {
    const hidden = visible?.() === false
    frame.value?.contentWindow?.postMessage({ type: 'theme-preview-active', active: !hidden && document.hasFocus(), hidden }, '*')
  }
  if (visible) watch(visible, notify)
  const events = new AbortController()
  onMounted(() => {
    const { signal } = events
    window.addEventListener('focus', notify, { signal })
    window.addEventListener('blur', notify, { signal })
  })
  onBeforeUnmount(() => events.abort())
  return useMotionPreferences()
}
