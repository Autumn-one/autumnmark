<template>
  <div v-if="stars.canDownload && snapshot.verified" class="online-identity">
    <button type="button" class="plain-button" @click="stars.openDialog()">
      <stargazer-emblem :size="20" />
      <strong>{{ t('stargazer.badgeTitle') }}</strong>
      <span>@{{ snapshot.verified.login }}</span>
      <ArrowRight aria-hidden="true" />
    </button>
  </div>
  <section v-else class="star-gate" aria-live="polite">
    <span class="gold"><stargazer-emblem :size="44" :lit="snapshot.configured" /></span>
    <h3>{{ t('stargazer.online.title') }}</h3>
    <p>{{ message }}</p>
    <template v-if="snapshot.configured && snapshot.phase !== 'checking'">
      <button
        v-if="snapshot.phase === 'authorizing'"
        type="button"
        class="connect"
        @click="stars.openDialog()"
      >
        {{ t('stargazer.actions.signInAndVerify') }}
      </button>
      <button
        v-else-if="access === 'unauthenticated'"
        type="button"
        class="connect"
        :disabled="stars.busy"
        @click="signIn"
      >
        <User aria-hidden="true" /> {{ t('stargazer.actions.signInAndVerify') }}
      </button>
      <button v-else type="button" class="connect" :disabled="stars.busy" @click="stars.verify()">
        <Refresh aria-hidden="true" /> {{ t('stargazer.actions.verifyAgain') }}
      </button>
      <button v-if="access !== 'expired_network'" type="button" @click="stars.openRepository()">
        <Star aria-hidden="true" /> {{ t('stargazer.actions.goStar') }}
      </button>
      <button v-if="snapshot.account" type="button" :disabled="stars.busy" @click="stars.signOut()">
        {{ t('stargazer.actions.switchAccount') }}
      </button>
    </template>
    <small>{{ t('stargazer.online.offline') }}</small>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, Refresh, Star, User } from '@element-plus/icons-vue'
import { useStargazerStore } from '@/store/stargazer'
import StargazerEmblem from './stargazerEmblem.vue'

const { t } = useI18n()
const stars = useStargazerStore()
const snapshot = computed(() => stars.snapshot)
const access = computed(() => snapshot.value.onlineThemeAccess)
const message = computed(() => {
  const login = snapshot.value.account?.login ?? 'GitHub'
  if (!snapshot.value.configured) return t('stargazer.errors.unconfigured')
  if (snapshot.value.phase === 'checking') return t('stargazer.status.checking', { login })
  if (access.value === 'expired_network') return t('stargazer.errors.network_error')
  if (access.value === 'not_starred') return t('stargazer.status.notStarred', { login })
  if (snapshot.value.error === 'auth_invalid') return t('stargazer.errors.auth_invalid')
  return t('stargazer.online.description')
})

function signIn(): void {
  stars.openDialog()
  void stars.startSignIn()
}
</script>

<style scoped>
.online-identity { margin: 6px 10px; }
.online-identity button, .star-gate button {
  display: flex; align-items: center; justify-content: center; gap: 7px;
  border-radius: 8px; padding: 8px 12px; font: inherit; cursor: pointer;
  background: transparent; border: 0; color: var(--themeColor);
}
.online-identity button {
  width: 100%; border: 1px solid #cc912e70; color: color-mix(in srgb, #bd7712 55%, var(--editorColor));
  background: #eaa01e14; font-size: 12px;
}
.online-identity span { margin-left: auto; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; min-width: 0; }
.online-identity strong { flex: none; }
.online-identity svg:not(.stargazer-emblem), .star-gate button svg { width: 16px; height: 16px; flex: none; }
.star-gate {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 32px 15px; font-size: 13px; line-height: 1.7; text-align: center; color: var(--editorColor);
}
.gold {
  display: grid; place-items: center; border-radius: 50%; width: 66px; height: 66px;
  background: linear-gradient(140deg, #fffbed, #ffe7ac);
  box-shadow: 0 0 0 1px #d9b369, inset 0 0 0 4px #fff9e7, 0 0 0 9px #f0ae2923;
}
.star-gate h3 { margin: 22px 0 8px; font: 600 20px/1.5 'Noto Serif SC', serif; }
.star-gate p, .star-gate small { max-width: 310px; margin: 0 0 16px; color: var(--editorColor80); overflow-wrap: anywhere; }
.star-gate small { margin: 14px 0 0; font-size: 12px; }
.star-gate button { width: min(100%, 280px); }
.star-gate .connect { background: #292932; color: white; border: 1px solid #ffffff40; margin-bottom: 4px; }
.star-gate button:enabled:hover, .online-identity button:hover { box-shadow: inset 0 0 0 1px var(--themeColor); }
.star-gate button:disabled { opacity: .65; cursor: default; }
</style>
