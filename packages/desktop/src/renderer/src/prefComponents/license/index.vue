<template>
  <section
    id="setting-license"
    class="license-settings"
  >
    <OfficialBuild v-if="!hasDonorFeatures" />
    <div
      v-else-if="licenseState.granted"
      class="license-active-card"
    >
      <div class="active-header">
        <div>
          <span class="status-pill active">{{ t('license.status.active') }}</span>
          <h3 class="active-title">
            {{ t('license.panel.activeTitle', { major: licenseState.majorVersion }) }}
          </h3>
        </div>
        <div class="active-actions">
          <button
            type="button"
            class="action-btn"
            :disabled="licenseBusy || licenseState.verifying || !licenseState.hasStoredToken"
            @click="verifyLicenseNow()"
          >
            {{ (licenseBusy || licenseState.verifying) ? t('license.actions.verifying') : t('license.actions.verifyOnline') }}
          </button>
          <button
            type="button"
            class="action-btn danger"
            :disabled="licenseBusy"
            @click="confirmClear"
          >
            {{ t('license.actions.clearLocal') }}
          </button>
        </div>
      </div>

      <license-error />

      <donor-card
        compact
        :major="licenseState.majorVersion"
        @replay="licenseCelebration = 'replay'"
      />

      <dl class="license-details">
        <div>
          <dt>{{ t('license.fields.email') }}</dt>
          <dd>{{ licenseState.emailMasked || '-' }}</dd>
        </div>
        <div>
          <dt>{{ t('license.status.majorVersion') }}</dt>
          <dd>v{{ licenseState.majorVersion }}.x (v{{ licenseState.appVersion }})</dd>
        </div>
        <div>
          <dt>{{ t('license.status.devices') }}</dt>
          <dd>{{ licenseState.activeDevices ?? 1 }} / {{ licenseState.maxDevices ?? '-' }}</dd>
        </div>
      </dl>

      <p
        v-if="licenseState.persistenceUnavailable"
        class="license-note warn"
        role="status"
      >
        {{ t('license.notes.noKeyring') }}
      </p>
      <p
        v-if="licenseState.degradedFingerprint"
        class="license-note warn"
        role="status"
      >
        {{ t('license.notes.degradedFingerprint') }}
      </p>
      <p class="license-note">
        {{ t('license.notes.clearDoesNotReleaseSlot') }}
      </p>
      <p class="license-note">
        {{ t('license.notes.updateRequiresOnline') }}
      </p>
    </div>

    <license-activation v-else />
  </section>
</template>

<script setup lang="ts">
import { hasDonorFeatures } from '@pro/edition'
import OfficialBuild from '@host/community/officialBuild.vue'
import { useI18n } from 'vue-i18n'
import { ElMessageBox } from 'element-plus'
import DonorCard from '@/components/license/donorCard.vue'
import LicenseActivation from './activation.vue'
import LicenseError from './error.vue'
import { clearLocalLicense, licenseBusy, licenseCelebration, licenseState, verifyLicenseNow } from '@/services/license'

const { t } = useI18n()

async function confirmClear(): Promise<void> {
  const accepted = await ElMessageBox.confirm(
    t('license.notes.clearDoesNotReleaseSlot'),
    t('license.actions.clearLocal'),
    {
      confirmButtonText: t('license.actions.clearLocal'),
      cancelButtonText: t('folderSync.cancel'),
      type: 'warning'
    }
  ).then(() => true, () => false)
  if (!accepted) return
  await clearLocalLicense()
}
</script>

<style scoped>
.license-settings {
  max-width: 820px;
}

.license-active-card {
  padding: 22px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, #ca7848 34%, var(--floatBorderColor));
  background: color-mix(in srgb, #ca7848 5%, var(--editorBgColor));
}

.active-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.status-pill.active {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  background: color-mix(in srgb, #2ea043 18%, var(--floatBgColor));
  color: #2ea043;
  margin-bottom: 6px;
}

.active-title {
  margin: 0;
  font-size: 18px;
  color: var(--editorColor);
}

.active-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.action-btn {
  padding: 7px 13px;
  border-radius: 8px;
  border: 1px solid var(--floatBorderColor);
  background: var(--floatBgColor);
  color: var(--editorColor);
  font-size: 13px;
  cursor: pointer;
}

.action-btn.danger {
  color: #d9534f;
  border-color: color-mix(in srgb, #d9534f 35%, var(--floatBorderColor));
}

.action-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.license-details {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin: 0 0 16px;
  padding: 14px;
  border-radius: 10px;
  background: var(--floatBgColor);
  border: 1px solid var(--floatBorderColor);
}

.license-details dt {
  font-size: 11.5px;
  color: var(--editorColor60);
  margin-bottom: 3px;
}

.license-details dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--editorColor);
}

@container (width < 530px) {
  .license-details {
    grid-template-columns: 1fr;
  }
}

.license-note {
  margin: 8px 0 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--editorColor60);
}

.license-note.warn {
  padding: 9px 12px;
  border-radius: 8px;
  color: var(--editorColor);
  background: color-mix(in srgb, #d48c29 14%, var(--floatBgColor));
  border: 1px solid color-mix(in srgb, #d48c29 36%, transparent);
}
</style>
