<template>
  <div
    v-if="available || (!compact && themePlugin(scene))"
    :id="compact ? undefined : 'setting-themeExperiences'"
    class="experience-panel"
    :class="{ compact }"
  >
    <header v-if="compact">
      <strong>{{ title }}</strong>
      <button
        type="button"
        class="sound-switch"
        role="switch"
        :aria-checked="options.sound"
        @click="change({ sound: !options.sound })"
      >
        <Headset /> {{ t('experience.sound') }}
        <span />
      </button>
    </header>
    <template v-else>
      <div class="effects-heading">
        <h6>{{ t('experience.onlyTheme', { name: title }) }}</h6>
        <button
          type="button"
          class="effects-link reset"
          :disabled="busy"
          @click="confirming = !confirming"
        >
          <RefreshLeft aria-hidden="true" />{{ t('experience.reset') }}
        </button>
      </div>
      <div
        v-if="confirming"
        class="effects-row effects-card"
        @keydown.esc="confirming = false"
      >
        <p class="effects-label">
          {{ t('experience.confirmReset', { name: title }) }}
        </p>
        <button
          type="button"
          @click="confirming = false"
        >
          {{ t('common.cancel') }}
        </button>
        <button
          type="button"
          :disabled="busy"
          @click="reset"
        >
          {{ t('experience.reset') }}
        </button>
      </div>
    </template>
    <div :class="{ 'effects-card': !compact }">
      <template v-if="!compact">
        <interaction-settings @change="change" />
        <div
          v-if="available"
          id="setting-themeAudio"
          class="effects-row audio-row"
        >
          <Headset
            class="effects-icon"
            aria-hidden="true"
          />
          <div class="effects-label">
            <strong id="audio-title">{{ t('experience.sound') }}</strong>
            <p>{{ sounds }}</p>
          </div>
          <div class="audio-actions">
            <button
              class="effects-link"
              type="button"
              :aria-controls="showSound ? 'sound-settings' : undefined"
              :aria-expanded="showSound"
              @click="toggleSoundSettings"
            >
              {{ t('experience.adjustSound') }} <ArrowDown aria-hidden="true" />
            </button>
            <button
              v-if="!options.sound && !showSound"
              type="button"
              class="effects-link"
              @click="audition(false)"
            >
              <VideoPause v-if="preview" /><VideoPlay v-else />
              {{ t(preview ? 'experience.stop' : 'experience.listen') }}
            </button>
          </div>
          <button
            type="button"
            class="effects-toggle sound-switch"
            role="switch"
            aria-labelledby="audio-title"
            :aria-checked="options.sound"
            @click="change({ sound: !options.sound })"
          >
            <span />
          </button>
        </div>
      </template>
      <div
        v-if="available && (compact || showSound)"
        :id="compact ? undefined : 'sound-settings'"
        :class="{ 'effects-drawer': !compact }"
      >
        <p
          v-if="!compact && !options.sound"
          class="hint"
        >
          {{ t('experience.inactiveHint') }}
        </p>
        <label class="choice track">
          {{ t('experience.track') }}
          <select
            :value="options.score"
            :disabled="!!options.tracks.music"
            @change="setChoice('score', $event)"
          >
            <option value="auto">{{ t('experience.auto') }}</option>
            <option
              v-for="key in scoreChoices(scene)"
              :key="key"
              :value="key"
            >{{ pluginLabels(scene, locale)?.scores?.[key] ?? t('experience.' + key) }}</option>
          </select>
        </label>
        <div class="mix">
          <div
            v-for="key in channels"
            :key="key"
            class="channel"
          >
            <span v-if="key === 'voice' && !options.tracks.voice">{{ t('experience.voice') }}</span>
            <label v-else>
              <span>{{ t('experience.' + key) }}</span>
              <input
                type="range"
                :aria-label="t('experience.' + key)"
                min="0"
                max="100"
                :value="options[key]"
                @input="slider(key, $event)"
                @change="applySlider(key, $event)"
              >
              <output>{{ gains[key] ?? options[key] }}%</output>
            </label>
            <button
              v-tooltip
              type="button"
              :aria-label="t('experience.import') + ' ' + t('experience.' + key)"
              @click="browse(key)"
            >
              <FolderOpened aria-hidden="true" />
              <span v-if="key === 'voice' && !options.tracks.voice">{{ t('experience.import') }}</span>
              <span v-else-if="!compact">{{ t('experience.replace') }}</span>
            </button>
            <button
              v-if="options.tracks[key]"
              v-tooltip="t('experience.remove')"
              type="button"
              class="file"
              @click="replace([{ channel: key }])"
            >
              {{ options.tracks[key]?.name }} ×
            </button>
          </div>
        </div>
        <details v-if="!compact">
          <summary>{{ t('experience.advanced') }}</summary>
          <label
            v-if="options.tracks.voice"
            class="choice"
          >
            {{ t('experience.trigger') }}
            <select
              :value="options.trigger"
              @change="setChoice('trigger', $event)"
            >
              <option
                v-for="key in triggers"
                :key="key"
                :value="key"
              >{{ t('experience.' + key) }}</option>
            </select>
          </label>
          <div class="options">
            <label
              v-for="key in toggles"
              :key="key"
            >
              <input
                type="checkbox"
                :checked="options[key]"
                @change="change({ [key]: !options[key] })"
              >
              {{ t('experience.' + key) }}
            </label>
          </div>
          <p class="hint">
            {{ t('experience.audioHint') }}
          </p>
        </details>
        <footer>
          <button
            v-if="!compact || !options.sound || preview"
            type="button"
            class="listen"
            @click="audition(false)"
          >
            <VideoPause v-if="preview" /><VideoPlay v-else />
            {{ t(preview ? 'experience.stop' : 'experience.listen') }}
          </button>
          <button
            v-if="options.tracks.voice"
            type="button"
            :disabled="!options.voice || busy"
            @click="audition(true)"
          >
            <Microphone /> {{ t('experience.speak') }}
          </button>
          <button
            v-if="pack"
            type="button"
            :disabled="busy"
            @click="download"
          >
            {{ t('experience.pack') }}
          </button>
        </footer>
      </div>
    </div>
    <input
      ref="fileInput"
      hidden
      type="file"
      accept=".ogg,.mp3,.wav,.m4a,.flac"
      @change="importFile"
    >
    <p
      v-if="failed || audioError"
      role="alert"
    >
      {{ t(failed ? 'experience.failed' : 'experience.unavailable') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useStargazerStore } from '@/store/stargazer'
import { isOnlineThemeAccessError } from '@shared/stargazer'
import { pluginLabels, themePlugin } from '@shared/themePlugin'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, FolderOpened, Headset, RefreshLeft, Microphone, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import { themeLabel } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'
import { channels, defaults, scoreChoices, type Channel, type ExperienceOptions } from '@shared/themeExperience'
import { audioError, previewGain, restartTracks } from '../themeAudio/mixer'
import { updateTracks, type TrackEdit } from '../themeAudio/tracks'
import { useSession } from './controller'
import InteractionSettings from './interactionSettings.vue'

const props = defineProps<{ theme: LocalTheme | string; compact?: boolean }>()
const { t, locale } = useI18n()
const { options, scene, available, audition, preview, patch, endPreview } = useSession()
const title = computed(() => typeof props.theme === 'string' ? themeLabel(props.theme, t) : props.theme.name)
const stars = useStargazerStore()
const pack = computed(() => typeof props.theme !== 'string' && props.theme.soundPack ? props.theme.catalog : undefined)
const confirming = ref(false)
const showSound = ref(false)
const sounds = computed(() => {
  const labels = channels.map(key => t('experience.' + key))
  return new Intl.ListFormat(locale.value).format(labels)
})
const triggers = ['manual', 'story', 'enter', 'all']
const toggles = computed(() => options.value.tracks.voice ? ['captions', 'duck', 'pause'] as const : ['pause'] as const)
const fileInput = ref<HTMLInputElement>()
const gains = reactive<Partial<Record<Channel, number>>>({})
const busy = ref(false)
const failed = ref(false)
let target: Channel = 'music'
let selectedId = ''

watch(() => options.value.id, () => { failed.value = false })
watch(() => options.value.sound, value => { showSound.value = value })
function toggleSoundSettings() {
  if (showSound.value) endPreview()
  showSound.value = !showSound.value
}
async function change(value: Partial<ExperienceOptions>) {
  failed.value = false
  if (value.sound !== undefined) endPreview()
  try {
    await patch(value)
  } catch { failed.value = true }
}
function setChoice(key: 'score' | 'trigger', event: Event) {
  void change({ [key]: (event.target as HTMLSelectElement).value })
}
function slider(key: Channel, event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber
  gains[key] = value
  previewGain(options.value.id, key, value)
}
async function applySlider(key: Channel, event: Event) {
  await change({ [key]: (event.target as HTMLInputElement).valueAsNumber })
  delete gains[key]
}
function browse(key: Channel) {
  if (busy.value) return
  selectedId = options.value.id
  target = key
  fileInput.value?.click()
}
function importFile() {
  const file = fileInput.value?.files?.[0]
  if (fileInput.value) fileInput.value.value = ''
  if (file && selectedId === options.value.id) void replace([{ channel: target, name: file.name, blob: file }])
}
async function replace(edits: TrackEdit[], resetAll = false) {
  const { id, tracks } = options.value
  busy.value = true
  try {
    const updated = await updateTracks(id, tracks, edits)
    if (id !== options.value.id) return
    restartTracks(id)
    await change(resetAll ? defaults(id) : { tracks: updated })
  } catch { failed.value = true } finally { busy.value = false }
}
function reset() {
  confirming.value = false
  endPreview()
  void replace(channels.map(channel => ({ channel })), true)
}
async function download() {
  if (!pack.value) return
  if (!stars.canDownload) {
    stars.openDialog()
    return
  }
  busy.value = true
  const { id, revision } = pack.value
  try {
    const sounds = await window.electron.ipcRenderer.invoke('mt::theme::sounds', id, revision)
    if (pack.value?.id !== id || pack.value.revision !== revision) return
    const edits = channels.flatMap(channel => sounds[channel]
      ? [{ channel, name: t('experience.pack'), blob: new Blob([sounds[channel]]) }] : [])
    await replace(edits)
  } catch (error) {
    if (isOnlineThemeAccessError(error)) stars.openDialog()
    else failed.value = true
  } finally { busy.value = false }
}
</script>

<style scoped>
.experience-panel { font-size: 13px; line-height: 1.5; }
header, footer, .choice, label, button { display: flex; align-items: center; gap: 6px; }
header, .choice { justify-content: space-between; flex-wrap: wrap; }
header strong { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.audio-row { border-top: 1px solid var(--editorColor10); }
.audio-actions { display: flex; flex-wrap: wrap; }
@container (max-width: 510px) {
  .audio-actions { order: 1; flex-basis: 100%; grid-column: 1 / -1; }
}
.effects-row.effects-card { margin-bottom: 8px; }
button, select { font: inherit; color: inherit; background: var(--editorColor06, var(--editorColor05)); border: 1px solid var(--editorColor10); border-radius: 7px; cursor: pointer; padding: 4px 9px; }
button:hover, .listen { background: var(--themeColor10); color: var(--themeColor); border-color: var(--themeColor20); }
button:disabled { opacity: 0.5; cursor: default; }
button svg { width: 15px; height: 15px; flex: none; }
.compact .sound-switch { padding: 4px; border-color: transparent; background: none; }
.compact .sound-switch span { width: 26px; height: 15px; border-radius: 10px; background: var(--editorColor30); padding: 2px; box-sizing: border-box; }
.compact .sound-switch span::before { content: ''; width: 11px; height: 11px; border-radius: 50%; background: white; display: block; }
.compact .sound-switch[aria-checked=true] span { background: var(--themeColor); }
.compact .sound-switch[aria-checked=true] span::before { transform: translateX(11px); }
.choice, details, footer { margin-top: 12px; }
select { background: var(--editorBgColor); max-width: 75%; }
summary, label, input { cursor: pointer; accent-color: var(--themeColor); }
.options, .mix { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 8px 22px; margin-top: 10px; }
.compact .mix { padding: 12px; background: var(--themeColor10); border-radius: 10px; }
.channel { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px; }
.channel label { display: grid; grid-template-columns: auto minmax(40px, 1fr) 38px; }
.channel input { min-width: 0; width: 100%; }
.channel output { text-align: right; font-variant-numeric: tabular-nums; }
.channel button { padding: 4px; background: none; border: 0; }
.channel .file { grid-column: 1 / -1; overflow-wrap: anywhere; font-size: 12px; color: var(--themeColor); }
.effects-drawer { padding-bottom: 14px; }
.effects-drawer .mix { grid-template-columns: minmax(0, 1fr); }
.effects-drawer .channel label { grid-template-columns: minmax(5em, 24%) minmax(40px, 1fr) 38px; }
.effects-drawer .channel button { color: var(--themeColor); }
.effects-drawer details { padding-top: 10px; border-top: 1px solid var(--editorColor10); }
.hint { color: var(--editorColor80); margin: 8px 0; font-size: 12px; }
footer { flex-wrap: wrap; }
[role=alert] { margin: 8px 0 0; color: var(--deleteColor); }
</style>
