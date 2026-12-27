<template>
  <div
    v-if="available"
    :id="compact ? undefined : 'setting-themeExperiences'"
    class="experience-panel"
    :class="{ compact }"
  >
    <header>
      <strong>{{ t('experience.title') }} · {{ title }}</strong>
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
    <div
      v-if="!compact"
      class="interaction-row"
    >
      <span>{{ t('experience.interaction') }}</span>
      <div class="levels">
        <button
          v-for="level in levels"
          :key="level"
          type="button"
          :aria-pressed="level === options.level"
          @click="change({ level })"
        >
          {{ t('preferences.theme.' + levelLabels[level]) }}
        </button>
      </div>
    </div>
    <div
      v-if="!compact"
      class="options"
    >
      <label
        v-for="key in interactions"
        :key="key"
      >
        <input
          type="checkbox"
          :checked="options[key]"
          :disabled="options.level === 'off'"
          @change="change({ [key]: !options[key] })"
        >
        {{ t('experience.' + key) }}
      </label>
    </div>
    <p
      v-if="options.scene && options.level !== 'off'"
      class="hint"
    >
      {{ t(hint) }}
    </p>
    <details
      v-if="!compact"
      class="pointer-gestures"
    >
      <summary>{{ t('experience.gestures') }}</summary>
      <div class="options">
        <label
          v-for="key in gestureKeys"
          :key="key"
        >
          <input
            type="checkbox"
            :checked="options[key]"
            :disabled="options.level === 'off'"
            @change="change({ [key]: !options[key] })"
          >
          {{ t('experience.' + key) }}
        </label>
      </div>
      <p class="hint">
        {{ t('experience.gestureHint') }}
      </p>
    </details>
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
          <FolderOpened />
          <span v-if="key === 'voice' && !options.tracks.voice">{{ t('experience.import') }}</span>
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
    <label class="choice">
      {{ t('experience.track') }}
      <select
        :value="options.score"
        :disabled="!!options.tracks.music"
        @change="setChoice('score', $event)"
      >
        <option value="auto">{{ t('experience.auto') }}</option>
        <option
          v-for="key in scores"
          :key="key"
          :value="key"
        >{{ t('experience.' + key) }}</option>
      </select>
    </label>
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
      <button
        v-if="!compact"
        type="button"
        :disabled="busy"
        @click="reset"
      >
        {{ t('experience.reset') }}
      </button>
    </footer>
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
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FolderOpened, Headset, Microphone, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import { themeLabel } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'
import { channels, defaults, gestureKeys, scores, type Channel, type ExperienceOptions } from '@shared/themeExperience'
import { audioError, previewGain, restartTracks } from '../themeAudio/mixer'
import { updateTracks, type TrackEdit } from '../themeAudio/tracks'
import { useSession } from './controller'

const props = defineProps<{ theme: LocalTheme | string; compact?: boolean }>()
const { t } = useI18n()
const { options, scene, available, audition, preview, patch, endPreview } = useSession()
const hint = computed(() => {
  switch (scene.value) {
    case 'tempest': return 'experience.tempestHint'
    case 'eren': return 'experience.erenHint'
    case 'dorothy': return 'experience.dorothyHint'
    case 'mar-heaven': return 'experience.marHint'
    case 'parasyte': return 'experience.parasyteHint'
    case 'six-paths': return 'experience.sixPathsHint'
    case 'youji': return 'experience.youjiHint'
    case 'madara': return 'experience.madaraHint'
    case 'code-geass': return 'experience.geassHint'
    case 'bleach':
    case 'inuyasha':
    case 'attack-on-titan': return 'experience.animeHint'
    case 'berserk': return 'experience.berserkHint'
    case 'monv': return 'experience.monvHint'
    case 'huang-tiandi': return 'experience.huangHint'
    case 'xianni-moon': return 'experience.moonHint'
    case 'xianni-danxin': return 'experience.danxinHint'
    case 'willow-god': return 'experience.willowHint'
    case 'shi-yi': return 'experience.shiYiHint'
    case 'huo-linger': return 'experience.huoLingerHint'
    case 'twin-shi': return 'experience.twinShiHint'
    case 'double-pupils': return 'experience.doublePupilsHint'
    case 'sand-bone': return 'experience.sandBoneHint'
    case 'gear-fourth': return 'experience.gearFourthHint'
    case 'eight-gates': return 'experience.eightGatesHint'
    case 'shisui': return 'experience.shisuiHint'
    case 'shanks': return 'experience.shanksHint'
    case 'bijuu': return 'experience.bijuuHint'
    case 'moon-lions': return 'experience.moonLionsHint'
    case 'hinata': return 'experience.hinataHint'
    case 'valley-rift': return 'experience.riftHint'
    case 'valley-reunion': return 'experience.reunionHint'
    default: return 'experience.hint'
  }
})
const title = computed(() => typeof props.theme === 'string' ? themeLabel(props.theme) : props.theme.name)
const pack = computed(() => typeof props.theme !== 'string' && props.theme.soundPack ? props.theme.catalog : undefined)
const levels = ['off', 'gentle', 'full'] as const
const levelLabels = { off: 'motionOff', gentle: 'motionGentle', full: 'motionFull' }
const interactions = ['click', 'scene', 'hover', 'writing'] as const
const triggers = ['manual', 'story', 'enter', 'all']
const toggles = computed(() => options.value.tracks.voice ? ['captions', 'duck', 'pause'] as const : ['pause'] as const)
const fileInput = ref<HTMLInputElement>()
const gains = reactive<Partial<Record<Channel, number>>>({})
const busy = ref(false)
const failed = ref(false)
let target: Channel = 'music'
let selectedId = ''

watch(() => options.value.id, () => { failed.value = false })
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
  void replace(channels.map(channel => ({ channel })), true)
}
async function download() {
  if (!pack.value) return
  busy.value = true
  const { id, revision } = pack.value
  try {
    const sounds = await window.electron.ipcRenderer.invoke('mt::theme::sounds', id, revision)
    if (pack.value?.id !== id || pack.value.revision !== revision) return
    const edits = channels.flatMap(channel => sounds[channel]
      ? [{ channel, name: t('experience.pack'), blob: new Blob([sounds[channel]]) }] : [])
    await replace(edits)
  } catch { failed.value = true } finally { busy.value = false }
}
</script>

<style scoped>
.experience-panel { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--editorColor10); font-size: 13px; line-height: 1.5; }
.compact { border: 0; padding: 0; margin: 0; }
header, footer, .choice, .interaction-row, .levels, label, button { display: flex; align-items: center; gap: 6px; }
header, .interaction-row, .choice { justify-content: space-between; flex-wrap: wrap; }
header strong { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
button, select { font: inherit; color: inherit; background: var(--editorColor06, var(--editorColor05)); border: 1px solid var(--editorColor10); border-radius: 7px; cursor: pointer; padding: 4px 9px; }
button:hover, button[aria-pressed=true], .listen { background: var(--themeColor10); color: var(--themeColor); border-color: var(--themeColor20); }
button:disabled, label:has(input:disabled) { opacity: 0.5; cursor: default; }
button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--themeColor); outline-offset: 2px; }
button svg { width: 15px; height: 15px; flex: none; }
.sound-switch { padding: 4px; border-color: transparent; background: none; }
.sound-switch span { width: 26px; height: 15px; border-radius: 10px; background: var(--editorColor30); padding: 2px; box-sizing: border-box; }
.sound-switch span::before { content: ''; width: 11px; height: 11px; border-radius: 50%; background: white; display: block; }
.sound-switch[aria-checked=true] span { background: var(--themeColor); }
.sound-switch[aria-checked=true] span::before { transform: translateX(11px); }
.interaction-row, .choice, details, footer { margin-top: 12px; }
select { background: var(--editorBgColor); max-width: 75%; }
summary, label, input { cursor: pointer; accent-color: var(--themeColor); }
.options, .mix { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 8px 22px; margin-top: 10px; }
.mix { padding: 12px; background: var(--themeColor10); border-radius: 10px; }
.channel { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px; align-items: center; }
.channel label { display: grid; grid-template-columns: auto minmax(40px, 1fr) 38px; }
.channel input { min-width: 0; width: 100%; }
output { text-align: right; font-variant-numeric: tabular-nums; }
.channel button { padding: 4px; background: none; border: 0; }
.channel .file { grid-column: 1 / -1; overflow-wrap: anywhere; font-size: 12px; color: var(--themeColor); }
.hint { opacity: 0.75; margin: 8px 0; font-size: 12px; }
footer { flex-wrap: wrap; }
footer button:last-child:not(:nth-child(2)) { margin-left: auto; }
[role=alert] { margin: 8px 0 0; color: var(--editorColor); }
</style>
