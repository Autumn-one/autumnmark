<template>
  <section
    class="activation"
    data-testid="license-activation"
  >
    <div class="activation-main">
      <h3 class="activation-title">
        {{ t('license.gate.activationTitle') }}
      </h3>
      <p class="activation-reason">
        {{ statusMessage }}
      </p>
      <div class="donor-transfer">
        <div class="donor-pricing">
          <div class="donor-tiers">
            <div
              v-for="tier in tiers"
              :key="tier.devices"
              class="donor-tier"
            >
              <strong>{{ t('license.transfer.price', { amount: tier.amount }) }}</strong>
              <span>{{ t('license.transfer.devices', { count: tier.devices }) }}</span>
            </div>
          </div>
          <div class="donor-terms">
            {{ t('license.transfer.terms') }}
          </div>
        </div>
        <i18n-t
          keypath="license.transfer.memo"
          tag="div"
          class="donor-memo"
        >
          <strong>autumnmark</strong>
        </i18n-t>
      </div>
      <license-error />

      <div
        v-if="canReverify"
        class="activation-reverify"
      >
        <button
          type="button"
          class="donor-btn"
          :disabled="licenseBusy || licenseState.verifying"
          @click="verifyLicenseNow()"
        >
          {{ (licenseBusy || licenseState.verifying) ? t('license.actions.verifying') : t('license.actions.verifyOnline') }}
        </button>
      </div>

      <form
        class="activation-form"
        @submit.prevent="submit"
      >
        <label class="donor-field">
          <span>{{ t('license.fields.email') }}</span>
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            :placeholder="t('license.fields.emailPlaceholder')"
            :disabled="licenseBusy"
            required
          >
        </label>
        <label class="donor-field">
          <span>{{ t('license.fields.code') }}</span>
          <input
            v-model="code"
            type="text"
            autocomplete="off"
            spellcheck="false"
            class="code-input"
            :placeholder="t('license.fields.codePlaceholder', { major: licenseState.majorVersion })"
            :disabled="licenseBusy"
            required
          >
        </label>
        <button
          type="submit"
          class="donor-btn"
          :disabled="licenseBusy || !email.trim() || !code.trim()"
        >
          {{ licenseBusy ? t('license.actions.activating') : t('license.actions.activate') }}
        </button>
      </form>

      <p class="activation-reassurance">
        {{ t('license.gate.dataSafeNote', { major: licenseState.majorVersion }) }}
      </p>
    </div>

    <announcement-donation />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AnnouncementDonation from '@/components/remoteContent/announcementDonation.vue'
import { activateLicense, licenseBusy, licenseState, verifyLicenseNow } from '@/services/license'
import LicenseError from './error.vue'

const { t } = useI18n()
const tiers = [
  { amount: '39.9', devices: 2 },
  { amount: '49.9', devices: 4 }
]
const email = ref('')
const code = ref('')

const canReverify = computed(() => {
  const s = licenseState.value
  return s.hasStoredToken && (s.status === 'update_required' || s.status === 'expired_offline' || s.status === 'network_error')
})

const statusMessage = computed(() => {
  const s = licenseState.value
  switch (s.status) {
    case 'update_required':
      return t('license.reasons.updateRequired', { version: s.appVersion })
    case 'expired_offline':
      return s.errorCode === 'clock_tampered'
        ? t('license.reasons.clockTampered')
        : t('license.reasons.expiredOffline')
    case 'revoked':
      return t('license.reasons.revoked')
    case 'major_mismatch':
      return t('license.reasons.majorMismatch', {
        currentMajor: s.majorVersion,
        licensedMajor: s.licensedMajor ?? '?'
      })
    case 'device_limit':
      return t('license.reasons.deviceLimit', {
        active: s.activeDevices ?? 0,
        max: s.maxDevices ?? 0
      })
    case 'network_error':
      return t('license.reasons.networkError')
    case 'verifying':
      return t('license.reasons.verifying')
    default:
      return t('license.reasons.unlicensed', { major: s.majorVersion })
  }
})

async function submit(): Promise<void> {
  if (!email.value.trim() || !code.value.trim()) return
  const result = await activateLicense({ email: email.value.trim(), code: code.value.trim() })
  if (result.granted) {
    code.value = ''
  }
}
</script>

<style scoped>
.activation {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(210px, 0.85fr);
  gap: 20px;
  align-items: start;
  padding: 22px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, #ca7848 32%, var(--floatBorderColor));
  background: color-mix(in srgb, #ca7848 5%, var(--editorBgColor));
}

@container (max-width: 580px) {
  .activation {
    grid-template-columns: 1fr;
  }
}

.activation-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 650;
  color: var(--editorColor);
}

.activation-reason {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--editorColor80);
}

.donor-transfer {
  margin-block: 14px 16px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--editorColor);
}

.donor-pricing {
  padding: 10px 8px;
  background: color-mix(in srgb, #ca7848 8%, var(--floatBgColor));
  border-radius: 9px;
  text-align: center;
}

.donor-tiers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.donor-tier {
  display: flex;
  align-items: baseline;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0 8px;
  padding-inline: 6px;
}

.donor-tier + .donor-tier {
  border-inline-start: 1px solid var(--floatBorderColor);
}

.donor-tier strong {
  font-size: 17px;
  font-weight: 650;
  color: color-mix(in srgb, #c87439 65%, var(--editorColor));
  white-space: nowrap;
}

.donor-terms {
  margin-top: 4px;
  font-size: 12px;
  color: var(--editorColor80);
}

.donor-memo {
  margin-top: 10px;
}

.donor-memo strong {
  font-family: ui-monospace, Consolas, monospace;
  user-select: all;
}

.activation-reverify {
  margin-bottom: 14px;
}

.activation-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.donor-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
  color: var(--editorColor80);
}

.donor-field input {
  min-width: 0;
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid var(--floatBorderColor);
  background: var(--editorBgColor);
  color: var(--editorColor);
  font: inherit;
}

.donor-field input.code-input {
  font-family: ui-monospace, 'Cascadia Mono', 'SF Mono', Consolas, monospace;
  letter-spacing: 0.06em;
}

.donor-btn {
  padding: 9px 14px;
  border: 0;
  border-radius: 8px;
  background: var(--buttonPrimaryBgColor);
  color: var(--buttonPrimaryFontColor);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.donor-btn:enabled:hover {
  background: var(--buttonPrimaryBgColorHover);
  color: var(--buttonPrimaryFontColorHover);
}

.donor-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.activation-reassurance {
  margin: 14px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--editorColor60);
}
</style>
