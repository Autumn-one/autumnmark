<template>
  <el-dialog
    :model-value="stargazer.dialogOpen"
    class="stargazer-dialog"
    width="min(470px, calc(100vw - 32px))"
    align-center
    append-to-body
    @update:model-value="onDialogVisibilityChange"
  >
    <template #header="{ titleId, titleClass }">
      <div class="stargazer-dialog-header">
        <stargazer-emblem
          :size="20"
          :lit="stargazer.isVerified"
        />
        <h2
          :id="titleId"
          :class="titleClass"
          class="stargazer-dialog-title"
        >
          {{ stargazer.isVerified ? t('stargazer.dialog.titleLit') : t('stargazer.dialog.titleUnlit') }}
        </h2>
      </div>
    </template>

    <div class="stargazer-dialog-body">
      <stargazer-bookplate
        :verified="snapshot.verified"
        :account="snapshot.account"
        :newly-unlocked="stargazer.newlyUnlocked"
      />

      <div
        v-if="errorMessage"
        class="stargazer-notice"
        :class="errorSeverity"
        role="status"
      >
        {{ errorMessage }}
      </div>

      <!-- Device Flow authorization code step -->
      <section
        v-if="snapshot.phase === 'authorizing' && snapshot.device"
        class="stargazer-device-panel"
      >
        <p class="stargazer-lead">
          {{ t('stargazer.device.instruction') }}
        </p>
        <div class="device-code-row">
          <code class="device-code">{{ snapshot.device.userCode }}</code>
          <button
            v-tooltip="copied ? t('stargazer.device.copied') : t('stargazer.device.copyCode')"
            type="button"
            class="plain-button device-copy-btn"
            :aria-label="t('stargazer.device.copyCode')"
            @click="copyCodeOnly"
          >
            <el-icon :size="15">
              <Check v-if="copied" />
              <CopyDocument v-else />
            </el-icon>
          </button>
        </div>
        <div class="stargazer-actions">
          <el-button
            type="primary"
            class="stargazer-primary-btn"
            @click="copyAndOpenGitHub"
          >
            {{ copied ? t('stargazer.device.copiedAndOpen') : t('stargazer.device.copyAndOpen') }}
          </el-button>
          <el-button
            text
            @click="stargazer.cancelSignIn()"
          >
            {{ t('stargazer.actions.cancel') }}
          </el-button>
        </div>
        <p class="stargazer-waiting">
          <span
            class="waiting-dot"
            aria-hidden="true"
          />
          <span>{{ t('stargazer.device.waiting', { time: remainingLabel }) }}</span>
        </p>
      </section>

      <!-- Checking repository star status -->
      <section
        v-else-if="snapshot.phase === 'checking'"
        class="stargazer-status-panel"
      >
        <p class="stargazer-waiting">
          <span
            class="waiting-dot"
            aria-hidden="true"
          />
          <span>{{ t('stargazer.status.checking', { login: snapshot.account?.login ?? 'GitHub' }) }}</span>
        </p>
      </section>

      <!-- Verified keepsake controls -->
      <section
        v-else-if="snapshot.phase === 'verified' && snapshot.verified"
        class="stargazer-verified-panel"
      >
        <label class="badge-toggle-row">
          <span class="badge-toggle-text">
            <strong>{{ t('stargazer.preferences.showBadge') }}</strong>
            <span>{{ t('stargazer.preferences.showBadgeNote') }}</span>
          </span>
          <el-switch
            :model-value="preferencesStore.showStargazerBadge"
            @change="onToggleTitleBarBadge"
          />
        </label>

        <div class="stargazer-footer-links">
          <el-button
            text
            size="small"
            :disabled="stargazer.busy"
            @click="stargazer.openRepository()"
          >
            {{ t('stargazer.actions.visitRepo') }}
          </el-button>
          <el-button
            text
            size="small"
            :disabled="stargazer.busy"
            @click="stargazer.verify()"
          >
            {{ t('stargazer.actions.recheck') }}
          </el-button>
          <el-button
            text
            size="small"
            :disabled="stargazer.busy"
            @click="stargazer.signOut()"
          >
            {{ t('stargazer.actions.signOut') }}
          </el-button>
        </div>
      </section>

      <!-- Signed in, star not yet detected -->
      <section
        v-else-if="snapshot.phase === 'not_starred' && snapshot.account"
        class="stargazer-action-panel"
      >
        <div
          class="stargazer-notice is-warning"
          role="status"
        >
          {{ t('stargazer.status.notStarred', { login: snapshot.account.login }) }}
        </div>
        <p
          v-if="stargazer.awaitingStarReturn"
          class="stargazer-hint"
        >
          {{ t('stargazer.status.returnHint') }}
        </p>
        <div class="stargazer-actions">
          <el-button
            type="primary"
            class="stargazer-primary-btn"
            @click="stargazer.openRepository()"
          >
            {{ t('stargazer.actions.goStar') }}
          </el-button>
          <el-button
            :disabled="stargazer.busy"
            @click="stargazer.verify()"
          >
            {{ t('stargazer.actions.verifyAgain') }}
          </el-button>
        </div>
        <div class="stargazer-footer-links">
          <el-button
            text
            size="small"
            :disabled="stargazer.busy"
            @click="stargazer.signOut()"
          >
            {{ t('stargazer.actions.switchAccount') }}
          </el-button>
        </div>
      </section>

      <!-- Idle / unverified entry -->
      <section
        v-else
        class="stargazer-action-panel"
      >
        <p class="stargazer-lead">
          {{ t('stargazer.dialog.description') }}
        </p>
        <div class="stargazer-actions">
          <el-button
            type="primary"
            class="stargazer-primary-btn"
            :disabled="stargazer.busy"
            @click="stargazer.startSignIn()"
          >
            {{ t('stargazer.actions.signInAndVerify') }}
          </el-button>
          <el-button @click="stargazer.openRepository()">
            {{ t('stargazer.actions.goStar') }}
          </el-button>
        </div>
        <p class="stargazer-privacy">
          {{ t('stargazer.dialog.privacyNote') }}
        </p>
      </section>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Check, CopyDocument } from '@element-plus/icons-vue'
import { useStargazerStore } from '@/store/stargazer'
import { usePreferencesStore } from '@/store/preferences'
import StargazerEmblem from './stargazerEmblem.vue'
import StargazerBookplate from './stargazerBookplate.vue'

const { t } = useI18n()
const stargazer = useStargazerStore()
const preferencesStore = usePreferencesStore()
const snapshot = computed(() => stargazer.snapshot)

const copied = ref(false)
const nowMs = ref(Date.now())
let copiedTimer: ReturnType<typeof setTimeout> | null = null
let countdownTimer: ReturnType<typeof setInterval> | null = null

const remainingLabel = computed(() => {
  const expiresAt = snapshot.value.device?.expiresAt ?? 0
  const remainingSeconds = Math.max(0, Math.ceil((expiresAt - nowMs.value) / 1000))
  const minutes = Math.floor(remainingSeconds / 60)
  const seconds = remainingSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
})

const errorMessage = computed(() => {
  const code = snapshot.value.error
  if (!code) return ''
  return t(`stargazer.errors.${code}`)
})

const errorSeverity = computed(() =>
  snapshot.value.error === 'unconfigured' || snapshot.value.error === 'auth_invalid'
    ? 'is-warning'
    : 'is-danger'
)

const stopCountdown = (): void => {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

watch(
  () => snapshot.value.phase === 'authorizing',
  (authorizing) => {
    stopCountdown()
    if (authorizing) {
      nowMs.value = Date.now()
      countdownTimer = setInterval(() => {
        nowMs.value = Date.now()
      }, 1000)
    }
  },
  { immediate: true }
)

const markCopied = (): void => {
  copied.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => {
    copied.value = false
    copiedTimer = null
  }, 2200)
}

const copyCodeOnly = async(): Promise<void> => {
  const code = snapshot.value.device?.userCode
  if (!code) return
  const written = await window.electron.clipboard.writeText(code)
  if (written) markCopied()
}

const copyAndOpenGitHub = async(): Promise<void> => {
  const device = snapshot.value.device
  if (!device) return
  const written = await window.electron.clipboard.writeText(device.userCode)
  if (written) markCopied()
  await window.electron.shell.openExternal(device.verificationUri)
}

const onToggleTitleBarBadge = (value: string | number | boolean): void => {
  preferencesStore.SET_SINGLE_PREFERENCE({
    type: 'showStargazerBadge',
    value: Boolean(value)
  })
}

const onDialogVisibilityChange = (visible: boolean): void => {
  if (!visible) stargazer.closeDialog()
}

const onWindowFocus = (): void => {
  stargazer.handleWindowFocus()
}

onMounted(() => {
  stargazer.ensureInitialized()
  window.addEventListener('focus', onWindowFocus)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', onWindowFocus)
  stopCountdown()
  if (copiedTimer) clearTimeout(copiedTimer)
})
</script>

<style scoped>
:global(.el-dialog.stargazer-dialog) {
  --el-dialog-padding-primary: 18px;
  border-radius: 16px;
}

:global(.stargazer-dialog .el-dialog__header) {
  margin: 0;
  padding: 14px 44px 8px 18px;
}

.stargazer-dialog-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stargazer-dialog-title {
  margin: 0;
  font-size: 17px;
  font-weight: 650;
  color: var(--editorColor80);
  line-height: 1.35;
}

.stargazer-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.stargazer-lead {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--floatFontColor);
  text-align: center;
}

.stargazer-privacy,
.stargazer-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--editorColor50);
  text-align: center;
}

.stargazer-hint {
  color: var(--themeColor);
}

.stargazer-notice {
  padding: 9px 12px;
  border-radius: 9px;
  font-size: 12.5px;
  line-height: 1.5;
  text-align: center;
}

.stargazer-notice.is-warning {
  background: color-mix(in srgb, #d48c29 14%, var(--floatBgColor));
  border: 1px solid color-mix(in srgb, #d48c29 36%, transparent);
  color: var(--editorColor80);
}

.stargazer-notice.is-danger {
  background: color-mix(in srgb, #d9534f 12%, var(--floatBgColor));
  border: 1px solid color-mix(in srgb, #d9534f 34%, transparent);
  color: var(--editorColor80);
}

.stargazer-action-panel,
.stargazer-device-panel,
.stargazer-verified-panel,
.stargazer-status-panel {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.device-code-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px dashed color-mix(in srgb, #d69632 45%, var(--floatBorderColor));
  background: color-mix(in srgb, #d69632 8%, var(--editorBgColor));
}

.device-code {
  font-family: ui-monospace, 'Cascadia Mono', 'SF Mono', Consolas, monospace;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--editorColor);
  user-select: text;
}

.device-copy-btn {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  color: var(--editorColor60);
}

.device-copy-btn:hover {
  background: var(--editorColor10);
  color: var(--themeColor);
}

.stargazer-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
}

.stargazer-primary-btn {
  min-width: 176px;
}

.stargazer-waiting {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 0;
  font-size: 12px;
  color: var(--editorColor60);
  font-variant-numeric: tabular-nums;
}

.waiting-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #e0a138;
  animation: stargazer-pulse 1.5s ease-in-out infinite;
}

@keyframes stargazer-pulse {
  0%, 100% {
    opacity: 0.38;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

.badge-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--floatBorderColor);
  background: var(--editorColor04);
  cursor: pointer;
}

.badge-toggle-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.badge-toggle-text strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--editorColor80);
}

.badge-toggle-text span {
  font-size: 11.5px;
  color: var(--floatFontColor);
}

.stargazer-footer-links {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
}

@media (prefers-reduced-motion: reduce) {
  .waiting-dot {
    animation: none;
  }
}
</style>
