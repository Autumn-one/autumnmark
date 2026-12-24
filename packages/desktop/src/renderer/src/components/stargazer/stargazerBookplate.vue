<template>
  <div
    class="bookplate-stage"
    @pointermove="handlePointerMove"
    @pointerleave="resetTilt"
  >
    <article
      class="bookplate-card"
      :class="{ 'is-lit': isLit, 'is-unlocking': newlyUnlocked }"
      :style="cardStyle"
    >
      <div
        class="bookplate-foil"
        aria-hidden="true"
      />
      <div
        v-if="newlyUnlocked"
        class="bookplate-bloom"
        aria-hidden="true"
      />

      <svg
        class="bookplate-constellation"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <circle
          v-for="(star, idx) in stars"
          :key="idx"
          :cx="star.x"
          :cy="star.y"
          :r="star.size * 0.24"
          :fill="edition.accent"
          :fill-opacity="isLit ? star.opacity : star.opacity * 0.45"
        />
      </svg>

      <!-- Subtle stationery watermark leaf in the lower-right corner -->
      <svg
        class="bookplate-watermark"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          d="M11.6 17.5C7.3 15.3 3.9 17.1 1.6 15.8c-1.2-.7-1.4-2.9-.1-4.5-.1-2.1 1.2-3.9 2.7-4.1.6-1.8 2.4-2.4 3.6-2.2l2.3 5.2-.6-5.7c2.1-1.3 4.5-.5 5.1.3 1.4-.3 3.2.8 3.5 1.9 1.7 1.2 2.1 3.4.7 4.5-2.1 1.4-5.2 2.2-7.2 6.3Z"
          fill="none"
          :stroke="edition.accent"
          stroke-width="0.65"
        />
        <path
          d="M11.2 15.6q.8 2.9 6.2 5.4"
          fill="none"
          :stroke="edition.accent"
          stroke-width="0.65"
          stroke-linecap="round"
        />
      </svg>

      <div class="bookplate-frame">
        <header class="bookplate-header">
          <div class="bookplate-brand">
            <span class="bookplate-exlibris">EX LIBRIS · {{ APP_NAME.toUpperCase() }}</span>
            <span class="bookplate-edition">
              {{ t(`stargazer.editions.${edition.id}`) }}
            </span>
          </div>
          <div
            class="bookplate-seal"
            :class="{ 'is-lit': isLit }"
          >
            <stargazer-emblem
              :size="30"
              :lit="isLit"
            />
          </div>
        </header>

        <div class="bookplate-body">
          <div
            class="bookplate-avatar"
            :class="{ 'is-lit': isLit }"
          >
            <img
              v-if="avatarUrl && !avatarBroken"
              :src="avatarUrl"
              alt=""
              draggable="false"
              @error="avatarBroken = true"
            >
            <span
              v-else
              class="avatar-initials"
            >{{ initials }}</span>
          </div>
          <div class="bookplate-identity">
            <div class="bookplate-handle">
              {{ displayHandle }}
            </div>
            <div class="bookplate-sub">
              {{ subtitle }}
            </div>
          </div>
        </div>

        <footer class="bookplate-footer">
          <span class="bookplate-inscription">
            {{ isLit ? t('stargazer.bookplate.inscriptionLit') : t('stargazer.bookplate.inscriptionUnlit') }}
          </span>
          <span class="bookplate-date">
            {{ dateStamp }}
          </span>
        </footer>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { APP_NAME } from '@shared/brand'
import {
  deriveStargazerConstellation,
  deriveStargazerEdition,
  formatStargazerDate,
  type StargazerAccount,
  type StargazerRecord
} from '@shared/stargazer'
import StargazerEmblem from './stargazerEmblem.vue'

const props = defineProps<{
  verified: StargazerRecord | null
  account: StargazerAccount | null
  newlyUnlocked?: boolean
}>()

const { t } = useI18n()

const tiltX = ref(0)
const tiltY = ref(0)
const glareX = ref(50)
const glareY = ref(28)
const hovering = ref(false)
const avatarBroken = ref(false)

const isLit = computed(() => props.verified !== null)
const identityId = computed(() => props.verified?.githubId ?? props.account?.id ?? null)
const edition = computed(() => deriveStargazerEdition(identityId.value))
const stars = computed(() => deriveStargazerConstellation(identityId.value))

const avatarUrl = computed(() => props.verified?.avatarUrl ?? props.account?.avatarUrl)
watch(avatarUrl, () => {
  avatarBroken.value = false
})

const displayHandle = computed(() => {
  const login = props.verified?.login ?? props.account?.login
  return login ? `@${login}` : t('stargazer.bookplate.placeholderHandle')
})

const initials = computed(() => {
  const login = props.verified?.login ?? props.account?.login
  if (!login) return '★'
  return login.slice(0, 2).toUpperCase()
})

const subtitle = computed(() => {
  if (props.verified) {
    return props.verified.name && props.verified.name.toLowerCase() !== props.verified.login.toLowerCase()
      ? `${props.verified.name} · ${t('stargazer.badgeTitle')}`
      : t('stargazer.badgeTitle')
  }
  if (props.account) {
    return t('stargazer.bookplate.awaitingStar')
  }
  return t('stargazer.bookplate.previewSubtitle')
})

const dateStamp = computed(() => {
  if (!props.verified) return 'AUTUMNMARK'
  const starred = formatStargazerDate(props.verified.starredAt)
  if (starred) return t('stargazer.bookplate.starredOn', { date: starred })
  const verified = formatStargazerDate(props.verified.verifiedAt)
  return verified ? t('stargazer.bookplate.verifiedOn', { date: verified }) : 'AUTUMNMARK'
})

const cardStyle = computed(() => ({
  '--bp-start': edition.value.surfaceStart,
  '--bp-mid': edition.value.surfaceMid,
  '--bp-end': edition.value.surfaceEnd,
  '--bp-accent': edition.value.accent,
  '--bp-accent-soft': edition.value.accentSoft,
  '--bp-ink': edition.value.ink,
  '--bp-ink-muted': edition.value.inkMuted,
  '--bp-border': edition.value.border,
  '--bp-foil': edition.value.foil,
  '--bp-rx': `${tiltX.value}deg`,
  '--bp-ry': `${tiltY.value}deg`,
  '--bp-gx': `${glareX.value}%`,
  '--bp-gy': `${glareY.value}%`,
  '--bp-glare-opacity': hovering.value ? '1' : '0.45'
}))

const handlePointerMove = (event: PointerEvent): void => {
  const host = event.currentTarget
  if (!(host instanceof HTMLElement)) return
  const rect = host.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const ratioX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  const ratioY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  hovering.value = true
  tiltY.value = Number(((ratioX - 0.5) * 14).toFixed(2))
  tiltX.value = Number(((0.5 - ratioY) * 11).toFixed(2))
  glareX.value = Math.round(ratioX * 100)
  glareY.value = Math.round(ratioY * 100)
}

const resetTilt = (): void => {
  hovering.value = false
  tiltX.value = 0
  tiltY.value = 0
  glareX.value = 50
  glareY.value = 28
}
</script>

<style scoped>
.bookplate-stage {
  perspective: 960px;
  padding: 4px 2px 8px;
}

.bookplate-card {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  padding: 10px;
  color: var(--bp-ink);
  background: linear-gradient(135deg, var(--bp-start) 0%, var(--bp-mid) 52%, var(--bp-end) 100%);
  border: 1px solid var(--bp-border);
  box-shadow:
    0 14px 32px rgba(0, 0, 0, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.14);
  transform: rotateX(var(--bp-rx, 0deg)) rotateY(var(--bp-ry, 0deg));
  transform-style: preserve-3d;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, filter 260ms ease;
  user-select: none;
}

.bookplate-card:not(.is-lit) {
  filter: saturate(0.45) brightness(0.92);
}

.bookplate-foil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: var(--bp-glare-opacity, 0.45);
  background:
    radial-gradient(
      circle at var(--bp-gx, 50%) var(--bp-gy, 28%),
      var(--bp-foil) 0%,
      rgba(255, 255, 255, 0.08) 28%,
      transparent 66%
    ),
    linear-gradient(
      118deg,
      transparent 28%,
      rgba(255, 246, 212, 0.09) 48%,
      transparent 66%
    );
  transition: opacity 220ms ease;
}

.bookplate-bloom {
  position: absolute;
  inset: -40%;
  pointer-events: none;
  background: linear-gradient(
    115deg,
    transparent 35%,
    rgba(255, 242, 186, 0.55) 50%,
    transparent 65%
  );
  animation: bookplate-unlock-sweep 1150ms cubic-bezier(0.22, 1, 0.36, 1) 1;
}

@keyframes bookplate-unlock-sweep {
  from {
    transform: translateX(-60%);
    opacity: 0.9;
  }
  to {
    transform: translateX(65%);
    opacity: 0;
  }
}

.bookplate-constellation {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.bookplate-watermark {
  position: absolute;
  right: 12px;
  bottom: 8px;
  width: 96px;
  height: 96px;
  opacity: 0.13;
  transform: rotate(-10deg);
  pointer-events: none;
}

.bookplate-frame {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  min-height: 184px;
  padding: 14px 16px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--bp-accent) 28%, transparent);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.04), rgba(0, 0, 0, 0.08));
}

.bookplate-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.bookplate-brand {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.bookplate-exlibris {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--bp-ink-muted);
}

.bookplate-edition {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--bp-accent) 36%, transparent);
  background: var(--bp-accent-soft);
  color: var(--bp-accent);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.bookplate-seal {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--bp-accent) 34%, transparent);
  background: radial-gradient(circle at 35% 30%, rgba(255, 245, 210, 0.14), rgba(0, 0, 0, 0.28));
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35);
}

.bookplate-seal.is-lit {
  box-shadow:
    0 0 16px color-mix(in srgb, var(--bp-accent) 26%, transparent),
    inset 0 1px 1px rgba(255, 250, 224, 0.25);
}

.bookplate-body {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.bookplate-avatar {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--bp-accent) 52%, transparent);
  background: rgba(255, 255, 255, 0.08);
  color: var(--bp-accent);
  font-size: 15px;
  font-weight: 600;
}

.bookplate-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.bookplate-identity {
  min-width: 0;
}

.bookplate-handle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 17px;
  font-weight: 650;
  letter-spacing: 0.01em;
  color: var(--bp-ink);
}

.bookplate-sub {
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--bp-ink-muted);
}

.bookplate-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid color-mix(in srgb, var(--bp-accent) 20%, transparent);
  font-size: 11px;
}

.bookplate-inscription {
  min-width: 0;
  color: var(--bp-ink-muted);
  line-height: 1.4;
}

.bookplate-date {
  flex: none;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;
  color: var(--bp-accent);
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .bookplate-card {
    transform: none !important;
    transition: none;
  }
  .bookplate-bloom {
    animation: none;
    display: none;
  }
}
</style>
