<template>
  <div class="translation-shortcut">
    <router-link :to="{ name: 'keybindings', query: { setting: keybindingKey(commandId) } }">
      {{ t('preferences.categories.keybindings') }}
    </router-link>
    <button
      v-tooltip
      type="button"
      class="plain-button edit-binding"
      aria-haspopup="dialog"
      :aria-label="editLabel"
      :disabled="!command || keys.saving"
      @click="edit"
    >
      <template
        v-for="(token, index) in tokens"
        :key="index"
      >
        <span v-if="index && !isMac">+</span>
        <kbd>{{ token }}</kbd>
      </template>
      <span v-if="!tokens.length">{{ t('preferences.keybindings.unbound') }}</span>
      <pencil />
    </button>

    <dialog
      ref="dialog"
      aria-labelledby="translation-binding-title"
      closedby="any"
    >
      <header>
        <strong id="translation-binding-title">{{ t('translation.title') }}</strong>
        <button
          type="button"
          class="plain-button"
          :aria-label="t('translation.close')"
          @click="dialog?.close()"
        >
          <close />
        </button>
      </header>
      <p>{{ t('translation.recordShortcut') }}</p>
      <button
        type="button"
        class="plain-button record-binding"
        :aria-label="editLabel"
        autofocus
        @keydown="record"
        @keyup.stop
      >
        <kbd
          v-for="(token, index) in draftTokens"
          :key="index"
        >{{ token }}</kbd>
        <span v-if="!draftTokens.length">{{ t('preferences.keybindings.unbound') }}</span>
      </button>
      <p
        v-if="error"
        role="alert"
      >
        {{ error }}
      </p>
      <footer>
        <el-button @click="dialog?.close()">
          {{ t('common.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :disabled="!draft || draft === command?.accelerator || !!error || keys.saving"
          @click="save"
        >
          {{ t('common.ok') }}
        </el-button>
      </footer>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close } from '@element-plus/icons-vue'
import COMMANDS from 'common/commands/constants'
import { getAcceleratorFromKeyboardEvent, isCompositionEvent, isValidElectronAccelerator } from 'common/localShortcut'
import { useKeybindingsStore } from '@/store/keybindings'
import { acceleratorToLabel, acceleratorToTokens } from '@/util/accelerator'
import { isMac } from '@/util'
import { keybindingKey } from '../keybindings/groups'
import { Pencil } from '../icons'

const { t } = useI18n()
const keys = useKeybindingsStore()
const commandId = COMMANDS.EDIT_TRANSLATE_SELECTION
const command = computed(() => keys.commands.find(item => item.id === commandId))
const editLabel = computed(() => t('preferences.keybindings.editShortcut', { name: t('translation.title') }))
const tokens = computed(() => acceleratorToTokens(command.value?.accelerator ?? '', isMac))
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const draft = ref('')
const draftTokens = computed(() => acceleratorToTokens(draft.value, isMac))
const error = ref('')

onMounted(() => { void keys.ensureLoaded() })

function edit(): void {
  draft.value = command.value?.accelerator ?? ''
  error.value = ''
  dialog.value?.showModal()
}

function record(event: KeyboardEvent): void {
  const unmodified = !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey
  if (event.key === 'Tab' || (unmodified && event.key === 'Escape')) return
  event.preventDefault()
  event.stopPropagation()
  if (event.repeat || isCompositionEvent(event) || ['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) return
  const result = getAcceleratorFromKeyboardEvent(event)
  draft.value = result.accelerator
  error.value = result.isValid && isValidElectronAccelerator(result.accelerator)
    ? ''
    : t('preferences.keybindings.recorder.invalidKeybinding')
}

async function save(): Promise<void> {
  await keys.change(commandId, draft.value)
  const conflict = keys.conflict
  if (conflict?.id === commandId) {
    error.value = t('preferences.keybindings.shortcutInUseMessage', {
      accelerator: acceleratorToLabel(conflict.accelerator, isMac),
      commands: conflict.commands.map(item => item.description).join(', ')
    })
    dialog.value?.querySelector<HTMLButtonElement>('.record-binding')?.focus()
    return
  }
  dialog.value?.close()
}
</script>

<style scoped>
.translation-shortcut, .edit-binding, .record-binding {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}
.translation-shortcut {
  margin-top: 8px;
  gap: 10px;
  color: var(--hint);
  font-size: 13px;
}
.translation-shortcut a {
  color: inherit;
  text-decoration: none;
  &:hover, &:focus-visible { color: var(--pref-accent); text-decoration: underline; }
}
.edit-binding {
  min-height: 25px;
  gap: 6px;
  font-size: 12px;
  & svg { width: 15px; height: 15px; color: var(--pref-accent); margin-left: 5px; }
  &:hover kbd { border-color: var(--themeColor); }
}
kbd {
  box-sizing: border-box;
  padding-inline: 7px;
  min-width: 24px;
  background: var(--pref-surface);
  color: var(--editorColor);
  font: inherit;
  line-height: 22px;
  font-size: 12.5px;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid var(--control-border);
  box-shadow: 0 1px 1px rgb(16 38 23 / 10%);
}
dialog {
  box-sizing: border-box;
  width: min(365px, 90vw);
  padding: 22px;
  color: var(--editorColor);
  background: var(--floatBgColor);
  border: 1px solid var(--pref-edge);
  border-radius: 15px;
  box-shadow: var(--floatShadow);
  &::backdrop { background: rgb(21 38 30 / 26%); }
  & header, & footer { display: flex; align-items: center; justify-content: space-between; font-size: 16px; }
  & header button { width: 25px; height: 25px; }
  & p { margin: 10px 0 14px; color: var(--hint); }
  & [role="alert"] { color: var(--deleteColor); }
  & footer { margin-top: 20px; justify-content: flex-end; }
}
.record-binding {
  width: 100%;
  min-height: 64px;
  border-radius: 9px;
  background: var(--themeColor10);
  border: 1px dashed var(--themeColor);
}
</style>
