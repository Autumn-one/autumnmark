<template>
  <div class="theme-library">
    <button
      v-tooltip
      class="library-trigger"
      :popovertarget="popupId"
      :aria-label="t('themeLibrary.title')"
      :disabled="disabled"
      aria-haspopup="dialog"
    >
      <Collection aria-hidden="true" />
      <span>{{ t('themeLibrary.title') }}</span>
      <ArrowDown
        class="chevron"
        aria-hidden="true"
      />
    </button>
    <div
      :id="popupId"
      ref="popup"
      class="library-menu"
      popover="auto"
      role="dialog"
      :aria-label="t('themeLibrary.title')"
      @toggle="menuToggled"
      @keydown.esc="cancelDeleteOnEscape"
    >
      <template v-if="!creating && !pendingDelete && !pendingApply">
        <div class="library-heading">
          <strong>{{ t('themeLibrary.title') }}</strong>
          <button
            class="new-theme"
            :disabled="disabled"
            @click="beginCreate"
          >
            <Plus aria-hidden="true" />
            {{ t('themeLibrary.newTheme') }}
          </button>
        </div>
        <label class="library-search">
          <Search aria-hidden="true" />
          <input
            ref="searchInput"
            v-model="query"
            type="search"
            :placeholder="t('preferences.theme.searchThemes')"
            :aria-label="t('preferences.theme.searchThemes')"
          >
        </label>
        <section
          v-for="group in groups"
          :key="group.label"
          class="library-group"
          :aria-label="t(group.label)"
        >
          <h2>{{ t(group.label) }}</h2>
          <ul>
            <li
              v-for="item in group.items"
              :key="item.key"
              :class="{ current: item.id === currentId }"
            >
              <button
                v-tooltip="item.name"
                class="theme-row"
                :aria-current="item.id === currentId || undefined"
                :disabled="disabled || starLocked(item)"
                @click="selectTheme(item)"
              >
                <span
                  class="theme-swatch"
                  :class="{ dark: isDarkThemeId(item.base) }"
                  :style="{ backgroundColor: getThemeBackgroundColor(item.base) }"
                  aria-hidden="true"
                />
                <span class="theme-row-name">{{ item.name || t('themeLibrary.untitled') }}</span>
                <star-badge
                  v-if="usesGlassTheme(item)"
                  :locked="!verified"
                />
                <span
                  v-if="item.id === preferences.theme"
                  class="theme-row-status applied"
                >{{ t('themeLibrary.currentlyApplied') }}</span>
                <span
                  v-else-if="item.id === currentId"
                  class="theme-row-status"
                >{{ t('themeLibrary.editing') }}</span>
                <span
                  v-else-if="item.changed"
                  class="theme-row-status"
                >{{ t('themeLibrary.unapplied') }}</span>
              </button>
              <button
                v-tooltip="deleteLabel(item)"
                type="button"
                class="delete-theme"
                :data-theme-key="item.key"
                :disabled="disabled"
                :aria-label="deleteLabel(item) + ' · ' + (item.name || t('themeLibrary.untitled'))"
                @click="beginDelete(item)"
              >
                <Delete aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
        <p
          v-if="!groups.length && !filter"
          class="library-empty"
        >
          {{ t('themeLibrary.empty') }}
        </p>
        <section
          v-if="featured.length"
          class="library-group featured-group"
          :aria-label="t('themePicker.featured')"
        >
          <h2><ginkgo-leaf />{{ t('themePicker.featured') }}</h2>
          <ul>
            <li
              v-for="item in featured"
              :key="item.id"
              :class="{ current: item.id === preferences.theme }"
            >
              <button
                type="button"
                class="theme-row"
                :disabled="disabled || item.id === preferences.theme || starLocked(item.id)"
                :aria-label="(starLocked(item.id) ? t('stargazer.themeHint') : applyLabel(item.id)) + ' · ' + item.name"
                @click="chooseFeatured(item)"
              >
                <span
                  v-if="themePlugin(item.id)"
                  class="featured-art"
                  :style="{ background: item.image }"
                />
                <img
                  v-else
                  class="featured-art"
                  :src="item.image"
                  :style="item.artStyle"
                  alt=""
                  loading="lazy"
                >
                <span class="featured-name">
                  <span class="theme-row-name">{{ item.name }}</span>
                  <star-badge
                    v-if="usesGlassTheme(item.id)"
                    :locked="!verified"
                  />
                </span>
                <span
                  v-if="!starLocked(item.id)"
                  class="featured-action"
                >{{ applyLabel(item.id) }}</span>
              </button>
              <button
                class="copy-theme"
                type="button"
                :disabled="disabled || starLocked(item.id)"
                :aria-label="t('commands.edit.duplicate') + ' · ' + item.name"
                @click="copyFeatured(item.id)"
              >
                <DocumentCopy aria-hidden="true" />
                {{ t('commands.edit.duplicate') }}
              </button>
              <p
                v-if="item.id === firstLockedId"
                class="star-hint"
              >
                {{ t('stargazer.themeHint') }}
              </p>
            </li>
          </ul>
        </section>
        <p
          v-else-if="!groups.length"
          class="library-empty"
        >
          {{ t('preferences.theme.noResults') }}
        </p>
      </template>
      <div
        v-else-if="pendingApply"
        class="library-assignment"
      >
        <div class="library-heading">
          <strong>{{ pendingApply.name }}</strong>
          <button @click="pendingApply = undefined">
            {{ t('themeLibrary.back') }}
          </button>
        </div>
        <button
          type="button"
          :disabled="disabled || assigned"
          @click="applyFeatured(pendingApply.id, false)"
        >
          <strong>{{ t('preferences.theme.' + (assigned ? 'assigned.' : 'setFor.') + pendingTone) }}</strong>
          <small>{{ t('preferences.theme.deferred.' + pendingTone, { name: pendingApply.name }) }}</small>
        </button>
        <button
          type="button"
          :disabled="disabled"
          @click="applyFeatured(pendingApply.id, true)"
        >
          <strong>{{ t('themePicker.fix') }}</strong>
          <small>{{ t('themePicker.stop') }}</small>
        </button>
      </div>
      <div
        v-else-if="pendingDelete"
        class="delete-confirmation"
      >
        <div class="confirmation-heading">
          <span class="delete-mark"><Delete aria-hidden="true" /></span>
          <strong>{{ deleteLabel(pendingDelete) }}</strong>
        </div>
        <p>{{ t('themeLibrary.confirmDelete', { name: pendingDelete.name || t('themeLibrary.untitled') }) }}</p>
        <p v-if="pendingDelete.id === preferences.theme">
          {{ t('themeLibrary.deleteApplied') }}
        </p>
        <div class="confirmation-actions">
          <button
            ref="cancelButton"
            type="button"
            @click="cancelDelete"
          >
            {{ t('themeLibrary.cancel') }}
          </button>
          <button
            type="button"
            class="confirm-delete"
            :disabled="disabled"
            @click="deleteTheme"
          >
            {{ deleteLabel(pendingDelete) }}
          </button>
        </div>
      </div>
      <form
        v-else
        class="new-theme-form"
        @submit.prevent="createTheme"
      >
        <div class="library-heading">
          <strong>{{ t('themeLibrary.newTheme') }}</strong>
          <button
            type="button"
            @click="creating = false"
          >
            {{ t('themeLibrary.back') }}
          </button>
        </div>
        <label>{{ t('studio.name') }}<input
          ref="nameInput"
          v-model="name"
          maxlength="80"
          required
        ></label>
        <label>{{ t('studio.base') }}<select
          v-model="base"
          class="themed-select"
        >
          <option value="current">{{ t('themeLibrary.copyCurrent') }}</option>
          <option
            v-for="preset in availableBases"
            :key="preset"
            :value="preset"
          >
            {{ themeOptionLabel(preset, themeLabel(preset, t), t('preferences.theme.featured')) }}
          </option>
        </select></label>
        <button
          class="create-draft"
          type="submit"
          :disabled="disabled || !name.trim()"
        >
          {{ t('themeLibrary.createDraft') }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { plugins } from '@/themeExperience/pluginFrame'
import { themePlugin } from '@shared/themePlugin'
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, Collection, Delete, DocumentCopy, Plus, Search } from '@element-plus/icons-vue'
import { featuredThemes, getThemeBackgroundColor, glassTheme, isDarkThemeId, themeOptionLabel, usesGlassTheme } from 'common/theme'
import { glassLeaf } from '@/util/builtinTheme'
import { themeBases } from '@shared/localTheme'
import type { UserPreferences } from '@shared/types/preferences'
import StarBadge from './starBadge.vue'
import GinkgoLeaf from './ginkgoLeaf.vue'
import { themeLabel } from './config'
import type { ThemeLibraryItem } from './themeDrafts'

const props = defineProps<{
  verified: boolean
  drafts: ThemeLibraryItem[]
  saved: ThemeLibraryItem[]
  currentId: string
  currentBase: string
  preferences: Pick<UserPreferences, 'theme' | 'followSystemTheme' | 'lightModeTheme' | 'darkModeTheme'>
  disabled: boolean
}>()
const emit = defineEmits<{
  open: []
  apply: [id: string, fixed: boolean]
  duplicate: [id: string]
  select: [item: ThemeLibraryItem]
  create: [name: string, base: string]
  remove: [item: ThemeLibraryItem]
}>()
const { t } = useI18n()
const popupId = useId()
const popup = ref<HTMLElement>()
const creating = ref(false)
const pendingDelete = ref<ThemeLibraryItem>()
const cancelButton = ref<HTMLButtonElement>()
const nameInput = ref<HTMLInputElement>()
const name = ref('')
const base = ref('light')
const searchInput = ref<HTMLInputElement>()
const query = ref('')
const filter = computed(() => query.value.trim().toLocaleLowerCase())
const matches = (name: string) => name.toLocaleLowerCase().includes(filter.value)
const starLocked = (theme: ThemeLibraryItem | string) => !props.verified && usesGlassTheme(theme)
const availableBases = computed(() => themeBases.filter(id => !starLocked(id)))
const groups = computed(() => [
  { label: 'themeLibrary.drafts', items: props.drafts.filter(item => matches(item.name)) },
  { label: 'themeLibrary.saved', items: props.saved.filter(item => matches(item.name)) }
].filter(group => group.items.length))

const illustrations = import.meta.glob<string>('../../../../../static/theme-preview/featured/*.svg', {
  eager: true, query: '?url', import: 'default'
})
const presets = computed(() => featuredThemes.map(item => {
  const plugin = plugins.value.installed.find(plugin => plugin.id === item.id)
  if (glassTheme(item.id)) {
    return { ...item, name: themeLabel(item.id, t), image: glassLeaf(item.id), artStyle: { background: item.background, objectFit: 'contain' as const } }
  }
  return { ...item, image: plugin?.background ?? illustrations[`../../../../../static/theme-preview/featured/${item.id}.svg`], artStyle: undefined }
}))
const featured = computed(() => presets.value.filter(item =>
  matches(item.name) || matches(item.id) || matches(item.keywords ?? '') ||
  (usesGlassTheme(item.id) && matches(t('stargazer.themeBadge')))
))

const firstLockedId = computed(() => featured.value.find(item => starLocked(item.id))?.id)

type FeaturedTheme = typeof featuredThemes[number]
const pendingApply = ref<FeaturedTheme>()
watch(() => props.verified, verified => {
  if (verified) return
  if (usesGlassTheme(pendingApply.value?.id)) pendingApply.value = undefined
  if (usesGlassTheme(base.value)) base.value = 'light'
})
const pendingTone = computed(() => pendingApply.value?.dark ? 'dark' : 'light')
const assigned = computed(() => pendingApply.value?.id === (
  pendingApply.value?.dark ? props.preferences.darkModeTheme : props.preferences.lightModeTheme
))

function applyLabel(id: string): string {
  return t(id === props.preferences.theme ? 'preferences.theme.active' : 'preferences.theme.apply')
}

function chooseFeatured(item: FeaturedTheme): void {
  if (props.preferences.followSystemTheme && isDarkThemeId(props.preferences.theme) !== item.dark) {
    pendingApply.value = item
    return
  }
  applyFeatured(item.id, false)
}

function applyFeatured(id: string, fixed: boolean): void {
  pendingApply.value = undefined
  emit('apply', id, fixed)
}

function copyFeatured(id: string): void {
  popup.value?.hidePopover()
  emit('duplicate', id)
}

function menuToggled(event: ToggleEvent): void {
  if (event.newState === 'open') {
    emit('open')
    popup.value?.scrollTo(0, 0)
    searchInput.value?.focus()
  } else {
    query.value = ''
    pendingApply.value = undefined
    creating.value = false
    pendingDelete.value = undefined
  }
}

function deleteLabel(item: ThemeLibraryItem): string {
  return t(item.saved ? 'themeLibrary.deleteTheme' : 'themeLibrary.deleteDraft')
}

async function beginDelete(item: ThemeLibraryItem): Promise<void> {
  pendingDelete.value = item
  await nextTick()
  cancelButton.value?.focus()
}

async function cancelDelete(): Promise<void> {
  const key = pendingDelete.value?.key
  pendingDelete.value = undefined
  await nextTick()
  if (key) popup.value?.querySelector<HTMLButtonElement>(`[data-theme-key="${CSS.escape(key)}"]`)?.focus()
}

function cancelDeleteOnEscape(event: KeyboardEvent): void {
  if (!pendingDelete.value) return
  event.preventDefault()
  void cancelDelete()
}

function deleteTheme(): void {
  const item = pendingDelete.value
  if (!item || props.disabled) return
  popup.value?.hidePopover()
  emit('remove', item)
}

async function beginCreate(): Promise<void> {
  name.value = t('themeLibrary.defaultName')
  base.value = props.currentBase
  creating.value = true
  await nextTick()
  nameInput.value?.focus()
  nameInput.value?.select()
}

function createTheme(): void {
  const trimmed = name.value.trim()
  if (!trimmed || props.disabled) return
  popup.value?.hidePopover()
  emit('create', trimmed, base.value)
}

function selectTheme(item: ThemeLibraryItem): void {
  popup.value?.hidePopover()
  emit('select', item)
}
</script>

<style scoped>
.theme-library {
  --library-danger: color-mix(in srgb, var(--deleteColor) 72%, var(--editorColor));
  flex: none;
}
.theme-library button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 8px;
  border: 0;
  background: transparent;
  color: var(--studio-muted);
  text-align: start;
}
.theme-library button:enabled:hover { background: var(--studio-hover); color: var(--editorColor); }
.theme-library button:disabled { cursor: default; opacity: .5; }
.theme-library svg { width: 15px; height: 15px; flex: none; }
.theme-library .chevron { width: 11px; height: 11px; }
.library-trigger { anchor-name: --theme-library; white-space: nowrap; }
.library-menu {
  position: fixed;
  position-anchor: --theme-library;
  inset: auto;
  top: anchor(bottom);
  left: anchor(left);
  position-try-fallbacks: flip-inline, flip-block;
  box-sizing: border-box;
  width: min(400px, calc(100vw - 24px));
  max-height: min(480px, calc(100dvh - 74px));
  overflow: auto;
  margin: 7px 0 0;
  padding: 10px;
  border: 1px solid var(--studio-outline);
  border-radius: 12px;
  color: var(--editorColor);
  background: var(--editorBgColor);
  box-shadow: 0 10px 24px var(--editorColor10);
}
.library-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 2px 3px 9px 8px; }
.theme-library .new-theme { background: var(--studio-tint); color: var(--editorColor); font-weight: 600; }
.theme-library .new-theme:enabled:hover { background: var(--themeColor20); }
.library-search {
  display: flex;
  align-items: center;
  position: sticky;
  top: -10px;
  z-index: 1;
  padding: 4px 0 9px;
  color: var(--studio-muted);
  background: var(--editorBgColor);
}
.library-search svg { position: absolute; left: 10px; pointer-events: none; }
.library-search input {
  appearance: none;
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  padding: 5px 9px 5px 32px;
  border: 1px solid var(--studio-outline);
  border-radius: 7px;
  background: var(--studio-canvas);
  color: var(--editorColor);
  font: inherit;
}
.library-search input:focus {
  outline: 2px solid var(--themeColor20);
  border-color: var(--themeColor);
  background: var(--editorBgColor);
}
.library-search input::placeholder { color: var(--studio-muted); }
.library-assignment > button {
  width: 100%;
  flex-direction: column;
  align-items: flex-start;
  padding: 9px;
}
.library-assignment strong { color: var(--editorColor); }
.library-assignment small { white-space: normal; }
.featured-name { display: grid; flex: 1; min-width: 0; row-gap: 2px; text-align: start; }
.star-hint { grid-column: 1 / -1; grid-row: 1; margin: 6px 8px 0; color: var(--studio-muted); font-size: 12px; }
.featured-group h2 { display: flex; align-items: center; gap: 5px; }
.theme-library .featured-group .theme-row { min-width: 0; padding-block: 7px; }
.theme-library .featured-group .theme-row:disabled { opacity: 1; }
.featured-art { width: 72px; height: 32px; object-fit: cover; border-radius: 5px; }
.featured-action {
  font-size: 12px;
  color: color-mix(in srgb, var(--themeColor) 70%, var(--editorColor));
  font-weight: 600;
}
.theme-library .copy-theme { font-size: 12px; color: var(--editorColor); gap: 4px; }
.copy-theme svg { color: var(--studio-muted); }
.theme-library .copy-theme:enabled:hover { background: var(--studio-tint); }
@media (max-width: 420px) {
  .featured-art { width: 46px; }
}
.library-group + .library-group { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--studio-divider); }
.library-group h2 { margin: 0; padding: 2px 8px 5px; color: var(--studio-muted); font-size: 12px; font-weight: 600; }
.library-group ul { display: grid; gap: 2px; list-style: none; margin: 0; padding: 0; }
.library-group li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 3px;
  padding-inline-end: 4px;
  border-radius: 7px;
}
.library-group li:is(:hover, :focus-within) { background: var(--studio-hover); }
.library-group li.current { background: var(--studio-tint); }
.theme-library .theme-row { min-height: 39px; gap: 8px; color: var(--editorColor); }
.theme-library .theme-row:enabled:hover { background: transparent; }
.theme-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.theme-row[aria-current=true] .theme-row-name { font-weight: 600; }
.theme-row-status {
  max-width: 38%;
  padding: 1px 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 5px;
  background: var(--studio-hover);
  color: var(--studio-muted);
  font-size: 11px;
}
.theme-row-status.applied { background: var(--studio-tint); color: var(--themeColor); }
.theme-library .delete-theme {
  justify-content: center;
  width: 28px;
  min-height: 28px;
  padding: 0;
}
.theme-library .delete-theme:enabled:is(:hover, :focus-visible) {
  background: color-mix(in srgb, var(--deleteColor) 12%, transparent);
  color: var(--library-danger);
}
.library-empty { margin: 0; padding: 15px 8px; color: var(--studio-muted); text-align: center; }
.delete-confirmation { padding: 4px; }
.confirmation-heading { display: flex; align-items: center; gap: 8px; }
.delete-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--deleteColor) 12%, transparent);
  color: var(--library-danger);
}
.delete-confirmation p { margin: 8px 0; overflow-wrap: anywhere; color: var(--studio-muted); }
.confirmation-actions { display: flex; justify-content: flex-end; gap: 6px; margin-top: 12px; }
.theme-library .confirm-delete {
  padding-inline: 11px;
  background: color-mix(in srgb, var(--deleteColor) 12%, transparent);
  color: var(--library-danger);
  font-weight: 600;
}
.theme-library .confirm-delete:enabled:hover { background: color-mix(in srgb, var(--deleteColor) 22%, transparent); color: var(--library-danger); }
.theme-swatch {
  box-sizing: border-box; width: 32px; height: 24px; flex: none;
  border: 1px solid var(--studio-outline); border-radius: 5px; color: #28624d;
}
.theme-swatch.dark { color: #a1c9d4; }
.theme-swatch::before, .theme-swatch::after {
  content: ''; display: block; height: 2px; margin-inline-start: 6px; border-radius: 2px; background: currentColor;
}
.theme-swatch::before { width: 12px; margin-top: 6px; }
.theme-swatch::after { width: 17px; margin-top: 4px; opacity: .5; }
.new-theme-form label { display: grid; gap: 4px; margin: 6px; color: var(--studio-muted); }
.new-theme-form input, .new-theme-form select { width: 100%; box-sizing: border-box; }
.theme-library .create-draft {
  display: flex; margin: 10px 6px 4px auto; padding-inline: 11px;
  color: var(--buttonPrimaryFontColor); background: var(--buttonPrimaryBgColor); font-weight: 600;
}
.theme-library .create-draft:enabled:hover { color: var(--buttonPrimaryFontColorHover); background: var(--buttonPrimaryBgColorHover); }
@media (max-width: 860px) {
  .library-trigger span, .library-trigger .chevron { display: none; }
}
</style>
