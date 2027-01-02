# Releasing AutumnMark

For stable releases and release candidates, pushing the version tag triggers `Release AutumnMark` (`.github/workflows/release.yml`). It validates the tag and application version, then verifies the code and builds Windows x64, macOS ARM64 (Apple Silicon), and Linux x64 in parallel. Publication waits for verification and all three builds.

All pre-release testing takes place on GitHub-hosted runners. During release preparation, do not run local tests of any kind, including unit, conformance, smoke and end-to-end tests. This policy also applies to hotfixes and previews.

Release notes explicitly compare against the highest published stable `vX.Y.Z` version below the new version, selected from all release pages by `scripts/select-release-base.py`. Drafts, prereleases, and the current version are excluded. RCs compare against the previous stable cycle; hotfixes exclude newer versions. For example, `v0.22.0` compares against `v0.21.2` even if that tag is on a separate release branch. A repository with no published stable releases may publish its first release cycle without a comparison base. Otherwise, the workflow fails if no earlier stable release exists. Verify the `Full Changelog` link during release review.

AutumnMark checks published stable releases in `Autumn-one/autumnmark` on the `autumnmark` channel configured in `packages/desktop/electron-builder.yml`. Upload the generated installers, blockmaps, and `autumnmark*.yml` files together. Keep both package versions equal to the pushed tag (without `v`), and increase the version for each update. Users upgrading from 0.24.8 or earlier need to install an independent release manually before receiving updates on this channel. In-app updates are available for Windows x64, Apple Silicon Macs and Linux AppImage installations.

The flow below covers both release candidates and stable releases — same steps, only the version string differs.

## Prerequisites

- Push access to `Autumn-one/autumnmark`
- `gh` CLI authenticated (`gh auth status`)
- A release checkout that includes the current workspace features and all subsequent fixes from the latest stable release and `develop`

## Check the release scope

For a general release, review the active workspace before changing branches. Include staged, unstaged and untracked project changes. Check other active worktrees for newer feature work. Compare the intended features with the latest published version and remote `develop`. Keep temporary files, secrets and local discussion records out of the release.

If the workspace started on an old tag, reconcile the newer work in a separate release worktree. When the latest stable version is ahead of `develop`, preserve those shipped fixes too. For each feature, verify that its UI, supporting code, translations, tests and documentation are present in the candidate. Repeat the comparison before tagging and run the corresponding hosted checks on the exact release commit. Use the hotfix procedure only for an explicitly scoped hotfix.

Apple Silicon builds use the exact `autumnmark-mac-arm64-X.Y.Z.dmg` entry from `SHA256SUMS.txt`. Keep the DMG filename and manifest format in sync with `portableUpdates.ts`. Starting with 0.30.34, the app stages the verified bundle beside the current installation. The native helper swaps the bundles on quit and waits for startup confirmation. Keep the manual disk image available for older clients and installations without write access. Ad-hoc signatures cannot establish a shared signing identity for Squirrel.Mac.

## 1. Choose the version and cut a release branch

Unless the user explicitly requests a different version or bump level, **increment only the patch number** of the highest published stable GitHub release. For example, after `v0.30.1`, publish `v0.30.2` even if the release includes new features. Ignore drafts, prereleases and local development versions when choosing the base. A patch release still includes all completed work in scope.

When `develop` includes the latest stable version, start from the updated branch and integrate the workspace changes identified above. Otherwise start from the latest stable release and integrate any newer development changes as well.

```bash
git checkout develop
git pull --ff-only
git checkout -b release/vX.Y.Z     # e.g. release/v0.30.2
```

Reuse `release/vX.Y.Z` for every RC of that target version (`rc.1`, `rc.2`, …) and its eventual stable tag.

## 2. Bump the application version

Set the same `version` in the root `package.json` and `packages/desktop/package.json`. The desktop package determines the installer and application version. Muya and the website keep their independent package versions.

Update `packages/website/content/docs/CHANGELOG.md` (English) and `packages/website/content/docs/CHANGELOG.zh-CN.md` (Chinese) with the release highlights so the in-app update dialog and GitHub Release page display bilingual release notes. If dependencies changed, update and commit the lockfile. The tag workflow checks the frozen lockfile, runs lint, typecheck and unit tests, and builds the installers on GitHub-hosted runners.

| Stage             | Version string                  |
| ----------------- | ------------------------------- |
| Release candidate | `0.30.2-rc.1`, `0.30.2-rc.2`, … |
| Stable            | `0.30.2`                        |

## 3. Commit and push the branch

```bash
git add package.json packages/desktop/package.json packages/website/content/docs/CHANGELOG.md
git commit -m "chore(release): vX.Y.Z[-rc.N]"
git push -u origin release/vX.Y.Z
```

For desktop UI changes, check the hosted E2E result from the PR covering the change. If an interaction still needs testing, dispatch `E2E Test` on the pushed release branch and wait for it to pass before tagging. For example, this runs the clipboard tests on a virtual display:

```bash
gh workflow run e2e.yml --ref release/vX.Y.Z -f grep=clipboard
```

Omit `-f grep=clipboard` to run the full desktop suite. Add `-f platform=windows` for Windows-specific behavior such as the NSIS updater. Both runners use their own windows and clipboard.

Use `-f platform=macos` for Apple Silicon. If those runners are unavailable, `-f platform=macos-intel` can verify architecture-independent macOS behavior such as file creation times. The installer target remains Apple Silicon.

## 4. Tag and push

A tag push automatically publishes a public release after all builds succeed. Before pushing, recheck the highest published stable version, the release commit and the required CI checks. If the stable version advanced, update the default patch target and repeat the hosted checks on the revised commit.

```bash
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
```

For a release candidate, append `-rc.N` to the tag in both commands (e.g. `v0.30.2-rc.1`). The workflow marks these releases as **pre-release**. Plain `vX.Y.Z` tags publish as stable releases.

## 5. Open a tracking PR (RC only)

Open a **draft** PR from `release/vX.Y.Z` → `develop` for visibility. Do **not** merge it until the matching stable tag is pushed — merging an RC commit would freeze `develop` at the RC version.

```bash
gh pr create --draft --base develop --head release/vX.Y.Z \
  --title "chore(release): vX.Y.Z release branch (DO NOT MERGE until stable)" \
  --body "Tracking branch for vX.Y.Z. Merge after the stable tag is published."
```

## 6. Monitor the workflow

```bash
gh run list --workflow=release.yml --limit 3
gh run watch <run-id> --exit-status
```

If a runner fails transiently, use `gh run rerun <run-id> --failed` to retry the failed jobs for that tag.

## 7. Verify the published release

```bash
gh release view vX.Y.Z     # append -rc.N for a release candidate
```

Confirm:

- `Pre-release` badge on the release page (RC only)
- **18 assets**:
  - **Linux x64** (5): `AppImage`, `deb`, `rpm`, `snap`, `tar.gz`
  - **macOS arm64** (4): `dmg`, `dmg.blockmap`, `zip`, `zip.blockmap`
  - **Windows x64** (4): `setup.exe`, `setup.exe.blockmap`, `zip`, `7z`
  - **Auto-updater metadata** (3): `autumnmark.yml`, `autumnmark-mac.yml`, `autumnmark-linux.yml`
  - **Build diagnostics** (1): `builder-debug.yml`
  - **Checksums** (1): `SHA256SUMS.txt`
- Auto-generated release notes compare against the selected previous stable release

## 8. Post-stable cleanup (after stable `vX.Y.0` ships)

1. Mark the tracking PR from step 5 ready for review and merge into `develop`
2. Open a follow-up PR bumping `develop`'s root and desktop `package.json` files to the next patch development version (e.g. `0.30.1-dev` after `0.30.0`), unless the user explicitly specifies another target.

---

For hotfixes off a previously-released tag, see [RELEASE_HOTFIX.md](RELEASE_HOTFIX.md). Once the hotfix branch is ready, steps 2–7 above apply.
