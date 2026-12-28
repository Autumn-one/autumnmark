export type StargazerEditionId =
  | 'amber-ginkgo'
  | 'crimson-maple'
  | 'moonlit-ink'
  | 'pine-frost'

export interface StargazerEdition {
  id: StargazerEditionId
  surfaceStart: string
  surfaceMid: string
  surfaceEnd: string
  accent: string
  accentSoft: string
  ink: string
  inkMuted: string
  border: string
  foil: string
}

export interface StargazerAccount {
  id: number
  login: string
  name?: string
  avatarUrl?: string
}

export interface StargazerRecord {
  githubId: number
  login: string
  name?: string
  avatarUrl?: string
  /** UTC epoch milliseconds when the user starred the repo, if GitHub reported it. */
  starredAt: number | null
  /** UTC epoch milliseconds when the client verified the star. */
  verifiedAt: number
}

export interface StargazerDevicePrompt {
  userCode: string
  verificationUri: string
  /** UTC epoch milliseconds after which the device code expires on GitHub. */
  expiresAt: number
  intervalSeconds: number
}

export type StargazerPhase =
  | 'idle'
  | 'authorizing'
  | 'checking'
  | 'not_starred'
  | 'verified'

export type StargazerErrorCode =
  | 'unconfigured'
  | 'expired'
  | 'denied'
  | 'auth_invalid'
  | 'network_error'

export const ONLINE_THEME_ACCESS_DENIED = 'ONLINE_THEME_ACCESS_DENIED'

export const isOnlineThemeAccessError = (error: unknown): boolean =>
  String(error).includes(ONLINE_THEME_ACCESS_DENIED)

export interface StargazerSnapshot {
  onlineThemeAccess: 'granted' | 'unauthenticated' | 'not_starred' | 'expired_network' | 'unconfigured' | 'checking'
  persistenceUnavailable: boolean
  configured: boolean
  phase: StargazerPhase
  account: StargazerAccount | null
  verified: StargazerRecord | null
  device: StargazerDevicePrompt | null
  error: StargazerErrorCode | null
}

export interface ConstellationStar {
  x: number
  y: number
  size: number
  opacity: number
}

export const STARGAZER_EDITIONS: readonly StargazerEdition[] = [
  {
    id: 'amber-ginkgo',
    surfaceStart: '#261b12',
    surfaceMid: '#372515',
    surfaceEnd: '#1e150e',
    accent: '#f2c162',
    accentSoft: 'rgba(242, 193, 98, 0.22)',
    ink: '#fbf2df',
    inkMuted: 'rgba(251, 242, 223, 0.72)',
    border: 'rgba(242, 193, 98, 0.42)',
    foil: 'rgba(255, 232, 166, 0.42)'
  },
  {
    id: 'crimson-maple',
    surfaceStart: '#291516',
    surfaceMid: '#3f1e1f',
    surfaceEnd: '#201012',
    accent: '#f0a67c',
    accentSoft: 'rgba(240, 166, 124, 0.22)',
    ink: '#fdf0e8',
    inkMuted: 'rgba(253, 240, 232, 0.72)',
    border: 'rgba(240, 166, 124, 0.42)',
    foil: 'rgba(255, 212, 186, 0.4)'
  },
  {
    id: 'moonlit-ink',
    surfaceStart: '#151926',
    surfaceMid: '#21283c',
    surfaceEnd: '#10141f',
    accent: '#ebd08c',
    accentSoft: 'rgba(235, 208, 140, 0.2)',
    ink: '#f2f4fa',
    inkMuted: 'rgba(242, 244, 250, 0.72)',
    border: 'rgba(235, 208, 140, 0.4)',
    foil: 'rgba(248, 233, 186, 0.38)'
  },
  {
    id: 'pine-frost',
    surfaceStart: '#14221d',
    surfaceMid: '#1e342c',
    surfaceEnd: '#101b17',
    accent: '#e4c274',
    accentSoft: 'rgba(228, 194, 116, 0.2)',
    ink: '#eef6f1',
    inkMuted: 'rgba(238, 246, 241, 0.72)',
    border: 'rgba(228, 194, 116, 0.4)',
    foil: 'rgba(245, 224, 168, 0.38)'
  }
]

const mix32 = (seed: number): number => {
  let x = (seed >>> 0) ^ 0x9e3779b9
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}

/** Deterministically maps a GitHub numeric ID to one of the four keepsake editions. */
export const deriveStargazerEdition = (githubId: number | null | undefined): StargazerEdition => {
  if (typeof githubId !== 'number' || !Number.isFinite(githubId) || githubId <= 0) {
    return STARGAZER_EDITIONS[0]
  }
  const index = mix32(Math.trunc(githubId)) % STARGAZER_EDITIONS.length
  return STARGAZER_EDITIONS[index]
}

/** Generates subtle deterministic background star coordinates for a user's bookplate. */
export const deriveStargazerConstellation = (
  githubId: number | null | undefined,
  count = 11
): ConstellationStar[] => {
  let state = mix32(typeof githubId === 'number' && Number.isFinite(githubId) ? Math.trunc(githubId) : 2026)
  const nextUnit = (): number => {
    state = mix32(state + 0x7f4a7c15)
    return (state & 0xffff) / 0xffff
  }
  const stars: ConstellationStar[] = []
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.round((8 + nextUnit() * 84) * 10) / 10,
      y: Math.round((10 + nextUnit() * 78) * 10) / 10,
      size: Math.round((1.4 + nextUnit() * 2.1) * 10) / 10,
      opacity: Math.round((0.22 + nextUnit() * 0.42) * 100) / 100
    })
  }
  return stars
}

/** Formats a UTC timestamp as YYYY.MM.DD in the user's local timezone. */
export const formatStargazerDate = (timestampMs: number | null | undefined): string => {
  if (typeof timestampMs !== 'number' || !Number.isFinite(timestampMs) || timestampMs <= 0) return ''
  const date = new Date(timestampMs)
  if (Number.isNaN(date.getTime())) return ''
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}.${month}.${day}`
}

/** Accepts only HTTPS GitHub avatar URLs so untrusted hosts never load into the bookplate. */
export const normalizeGitHubAvatarUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return undefined
  try {
    const parsed = new URL(value)
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'avatars.githubusercontent.com' ||
      parsed.port !== '' ||
      parsed.username !== '' ||
      parsed.password !== ''
    ) {
      return undefined
    }
    return parsed.href
  } catch {
    return undefined
  }
}

export const createEmptyStargazerSnapshot = (configured: boolean): StargazerSnapshot => ({
  configured,
  onlineThemeAccess: configured ? 'unauthenticated' : 'unconfigured',
  persistenceUnavailable: false,
  phase: 'idle',
  account: null,
  verified: null,
  device: null,
  error: null
})
