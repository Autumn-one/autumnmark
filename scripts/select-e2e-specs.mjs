#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const FULL_SHARDS = [1, 2, 3, 4]
const MAX_TARGETED_SPECS = 24
const SMOKE_SPECS = ['launch.spec.ts', 'save-roundtrip.spec.ts']

const IGNORED_PATH_PATTERNS = [
  /^docs\//,
  /^packages\/website\//,
  /\.md$/,
  /^\.github\/(ISSUE_TEMPLATE\/|FUNDING\.yml$|COMMENTING-GUIDELINES\.md$|CONTRIBUTING\.md$|PULL_REQUEST_TEMPLATE\.md$)/,
  /^packages\/desktop\/test\/unit\//,
  /^packages\/muya\/(test|e2e|examples)\//,
  /\/__tests__\//,
  /\.test\.[cm]?[jt]sx?$/
]

const INFRA_SMOKE_PATHS = new Set([
  '.github/workflows/e2e.yml',
  '.github/workflows/build.yml',
  '.github/workflows/release.yml',
  '.github/actions/setup/action.yml',
  'scripts/postinstall.ts',
  'scripts/select-e2e-specs.mjs',
  'packages/desktop/playwright.config.ts'
])

const GLOBAL_FULL_PATTERNS = [
  /^pnpm-lock\.yaml$/,
  /^pnpm-workspace\.yaml$/,
  /^packages\/desktop\/electron\.vite\.config\.ts$/,
  /^packages\/desktop\/src\/preload\//,
  /^packages\/desktop\/src\/main\/app\//,
  /^packages\/desktop\/src\/main\/config\.ts$/,
  /^packages\/desktop\/src\/renderer\/src\/(main\.ts|App\.vue)$/
]

const DOMAIN_RULES = [
  {
    name: 'large-file-and-scroll',
    pathPattern: /(largeFile|large-file|splitScroll|scrollPage|buffered|viewport)/i,
    specPatterns: [/^buffered-.*\.spec\.ts$/, /^large-file-.*\.spec\.ts$/, /^stitched-scroll\.spec\.ts$/, /^save-viewport-handoff\.spec\.ts$/, /^reading-position\.spec\.ts$/]
  },
  {
    name: 'table',
    pathPattern: /(^|\/)table(?!OfContents)[^/]*$|gfm\/table\//i,
    specPatterns: [/^table-layout\.spec\.ts$/, /^large-table-save\.spec\.ts$/, /^table-toolbar-tabs-5974\.spec\.ts$/, /^source-mode-table-wizard-3531\.spec\.ts$/]
  },
  {
    name: 'code-block',
    pathPattern: /(codeBlock|code-block|compactBlocks|codeFence)/i,
    specPatterns: [/^code-block-.*\.spec\.ts$/, /^buffered-scroll\.spec\.ts$/]
  },
  {
    name: 'export',
    pathPattern: /(export|pptx|pdf)/i,
    specPatterns: [/^export-.*\.spec\.ts$/]
  },
  {
    name: 'sidebar-and-files',
    pathPattern: /(sideBar|sidebar|fileTree|ripgrep|openedFiles|projectTree)/i,
    specPatterns: [/sidebar.*\.spec\.ts$/, /^ripgrep-search\.spec\.ts$/, /^compact-folder-search\.spec\.ts$/, /^file-icons\.spec\.ts$/]
  },
  {
    name: 'outline-and-toc',
    pathPattern: /(outline|toc|tableOfContents)/i,
    specPatterns: [/outline.*\.spec\.ts$/, /toc.*\.spec\.ts$/, /^table-of-contents\.spec\.ts$/]
  },
  {
    name: 'theme',
    pathPattern: /theme/i,
    specPatterns: [/theme.*\.spec\.ts$/]
  },
  {
    name: 'ai-and-chat',
    pathPattern: /(aiModel|documentChat|aiChat|\/ai\/)/i,
    specPatterns: [/^ai-models\.spec\.ts$/, /^document-chat\.spec\.ts$/, /^theme-chats\.spec\.ts$/, /^editor-theme-ai\.spec\.ts$/]
  },
  {
    name: 'media-and-drawing',
    pathPattern: /(image|media|video|drawing|excalidraw|compactImage)/i,
    specPatterns: [/image.*\.spec\.ts$/, /media.*\.spec\.ts$/, /^embedded-videos\.spec\.ts$/, /^excalidraw\.spec\.ts$/]
  },
  {
    name: 'find-and-search',
    pathPattern: /(findReplace|searchInFolder|\/search\/)/i,
    specPatterns: [/^find-.*\.spec\.ts$/, /^search-.*\.spec\.ts$/]
  },
  {
    name: 'menu-window-preferences',
    pathPattern: /(menu|titleBar|titlebar|preference|keybinding|shortcut|window)/i,
    specPatterns: [/^menu-sanity\.spec\.ts$/, /titlebar.*\.spec\.ts$/, /^preferences-window\.spec\.ts$/, /^host-keybindings\.spec\.ts$/, /^window-.*\.spec\.ts$/]
  },
  {
    name: 'tabs-and-session',
    pathPattern: /(tabBar|tabs\.|sessionHost|closeCoordinator|checkpoint|recovery)/i,
    specPatterns: [/^tabs\.spec\.ts$/, /^tab-.*\.spec\.ts$/, /^session-recovery-.*\.spec\.ts$/, /^close-.*\.spec\.ts$/]
  },
  {
    name: 'source-mode',
    pathPattern: /(sourceCode|codemirror)/i,
    specPatterns: [/^source-.*\.spec\.ts$/]
  },
  {
    name: 'toolbar-and-blocks',
    pathPattern: /(toolbar|format|footnote|alert|list|diagram|plantuml|mermaid)/i,
    specPatterns: [/^top-format-toolbar\.spec\.ts$/, /^inline-format\.spec\.ts$/, /^github-alerts.*\.spec\.ts$/, /^fancy-lists\.spec\.ts$/, /^list-indent\.spec\.ts$/, /^task-list-.*\.spec\.ts$/, /^diagram-viewer\.spec\.ts$/, /^plantuml\.spec\.ts$/]
  },
  {
    name: 'auto-updater',
    pathPattern: /(autoUpdater|updater)/i,
    specPatterns: [/^update-progress\.spec\.ts$/]
  },
  {
    name: 'muya-block-styles',
    pathPattern: /packages\/muya\/src\/assets\/styles\/(blockSyntax|inlineSyntax)\.css$/i,
    specPatterns: [/^all-blocks-roundtrip\.spec\.ts$/, /^table-layout\.spec\.ts$/, /^code-block-height\.spec\.ts$/, /^fancy-lists\.spec\.ts$/]
  },
  {
    name: 'i18n',
    pathPattern: /(locale|i18n)/i,
    specPatterns: [/^i18n-shell\.spec\.ts$/, /^command-palette-localization\.spec\.ts$/, /^issue-5408-locale-directory\.spec\.ts$/]
  }
]

function normalizePath (filePath) {
  return filePath.replaceAll('\\', '/').replace(/^\.\//, '')
}

function isIgnoredNonRuntimePath (filePath) {
  if (filePath.startsWith('packages/desktop/test/e2e/')) return false
  if (filePath.endsWith('.spec.ts') || filePath.endsWith('.spec.tsx')) return true
  return IGNORED_PATH_PATTERNS.some(pattern => pattern.test(filePath))
}

function isPackageManifest (filePath) {
  return filePath === 'package.json' || filePath === 'packages/desktop/package.json'
}

export function isVersionOnlyManifestDiff (diffText) {
  const changedLines = diffText
    .split(/\r?\n/)
    .filter(line => (line.startsWith('+') || line.startsWith('-')) && !line.startsWith('+++') && !line.startsWith('---'))
  if (changedLines.length === 0) return false
  return changedLines.every(line => /^[+-]\s*"version":\s*"[^"]+",?\s*$/.test(line))
}

export function selectE2ESpecs (changedFiles, availableSpecs, options = {}) {
  const versionOnlyManifests = new Set((options.versionOnlyManifests ?? []).map(normalizePath))
  const availableSet = new Set(availableSpecs)
  const smoke = SMOKE_SPECS.filter(spec => availableSet.has(spec))
  const matched = new Set()
  let sawInfraSmoke = false
  let sawDesktopOrMuyaRuntime = false

  for (const rawFile of changedFiles) {
    const file = normalizePath(rawFile)
    if (!file) continue

    if (file.startsWith('packages/desktop/test/e2e/')) {
      const base = path.posix.basename(file)
      if (availableSet.has(base)) matched.add(base)
      continue
    }

    if (isPackageManifest(file)) {
      if (versionOnlyManifests.has(file)) continue
      return {
        mode: 'full',
        specs: [],
        shards: FULL_SHARDS,
        reason: `Manifest change in ${file}`
      }
    }

    if (INFRA_SMOKE_PATHS.has(file)) {
      sawInfraSmoke = true
      continue
    }

    if (isIgnoredNonRuntimePath(file)) continue

    if (GLOBAL_FULL_PATTERNS.some(pattern => pattern.test(file))) {
      return {
        mode: 'full',
        specs: [],
        shards: FULL_SHARDS,
        reason: `Core runtime change in ${file}`
      }
    }

    const isRuntimeCode = file.startsWith('packages/desktop/src/') ||
      file.startsWith('packages/desktop/static/') ||
      file.startsWith('packages/muya/src/')
    if (!isRuntimeCode) continue

    sawDesktopOrMuyaRuntime = true
    let fileMatched = false
    for (const rule of DOMAIN_RULES) {
      if (!rule.pathPattern.test(file)) continue
      for (const spec of availableSpecs) {
        if (rule.specPatterns.some(pattern => pattern.test(spec))) {
          matched.add(spec)
          fileMatched = true
        }
      }
    }

    if (!fileMatched) {
      return {
        mode: 'full',
        specs: [],
        shards: FULL_SHARDS,
        reason: `Unmapped runtime file ${file}`
      }
    }
  }

  if (matched.size === 0 && !sawInfraSmoke && !sawDesktopOrMuyaRuntime) {
    return {
      mode: 'skip',
      specs: [],
      shards: [],
      reason: 'No desktop runtime or E2E files changed'
    }
  }

  for (const spec of smoke) matched.add(spec)
  const specs = [...matched].sort()

  if (specs.length > MAX_TARGETED_SPECS) {
    return {
      mode: 'full',
      specs: [],
      shards: FULL_SHARDS,
      reason: `Matched ${specs.length} specs (> ${MAX_TARGETED_SPECS})`
    }
  }

  return {
    mode: 'targeted',
    specs,
    shards: [1],
    reason: sawInfraSmoke && !sawDesktopOrMuyaRuntime
      ? 'CI/E2E workflow smoke check'
      : `Selected ${specs.length} targeted spec(s)`
  }
}

function readChangedFiles (repoRoot, base, head) {
  const out = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], {
    cwd: repoRoot,
    encoding: 'utf8'
  })
  return out.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
}

function detectVersionOnlyManifests (repoRoot, base, head, changedFiles) {
  const result = []
  for (const file of changedFiles) {
    const normalized = normalizePath(file)
    if (!isPackageManifest(normalized)) continue
    const diff = execFileSync('git', ['diff', `${base}...${head}`, '--', normalized], {
      cwd: repoRoot,
      encoding: 'utf8'
    })
    if (isVersionOnlyManifestDiff(diff)) result.push(normalized)
  }
  return result
}

function main () {
  const args = process.argv.slice(2)
  let base = ''
  let head = 'HEAD'
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--base' && args[i + 1]) base = args[++i]
    else if (args[i] === '--head' && args[i + 1]) head = args[++i]
  }

  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const e2eDir = path.join(repoRoot, 'packages', 'desktop', 'test', 'e2e')
  const availableSpecs = readdirSync(e2eDir).filter(name => name.endsWith('.spec.ts')).sort()

  if (!base) {
    console.log(JSON.stringify({ mode: 'full', specs: [], shards: FULL_SHARDS, reason: 'No base revision provided' }))
    return
  }

  const changedFiles = readChangedFiles(repoRoot, base, head)
  const versionOnlyManifests = detectVersionOnlyManifests(repoRoot, base, head, changedFiles)
  const plan = selectE2ESpecs(changedFiles, availableSpecs, { versionOnlyManifests })
  console.log(JSON.stringify(plan))
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectRun) {
  main()
}
