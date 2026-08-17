# Mute Tab

A Chrome extension (Manifest V3) that mutes and unmutes the current tab with one
keyboard shortcut.

**Shortcut:** `Option+S` (macOS) / `Alt+S` (Windows, Linux)

Muting is **per tab**, not per site: it sets the tab's own muted flag via
`chrome.tabs.update`. Two tabs on the same site are muted independently, and
nothing is written to Chrome's site-level sound permission.

## Layout

| Path                   | What it is                                          |
| ---------------------- | --------------------------------------------------- |
| `manifest.json`        | MV3 manifest: one command, one permission (`tabs`)  |
| `background.js`        | The whole extension — service worker and toggle     |
| `test/toggle.test.js`  | Test suite (`node:test`, no dependencies)           |
| `tools/make-icons.mjs` | Regenerates `icons/*.png` from code                 |
| `store-assets/`        | Store screenshots and promo tiles, plus their generator |
| `STORE_LISTING.md`     | Copy and asset checklist for the Chrome Web Store   |
| `PRIVACY.md`           | Privacy policy to publish alongside the listing     |

`background.js` is ~15 lines and is reproduced verbatim in the store listing, so
users can read the whole thing before installing. A test fails if the two drift
apart — after editing it, re-copy the source into `STORE_LISTING.md`.

The tests import `background.js` with a fake `chrome` global installed, then
invoke the command listener it registers. That means they exercise the real
wiring, not a copy of the logic.

## Develop

```sh
npm test        # run the test suite
npm run icons   # regenerate icons
npm run assets  # regenerate store screenshots and promo tiles
npm run zip     # build dist/mute-tab.zip for store upload
```

The shipped extension has no build step and no dependencies. Playwright is a dev
dependency used only by `npm run assets`, and it drives your installed Chrome
rather than downloading its own — so no `npx playwright install` needed.
`package.json`, `test/`, `tools/`, and `store-assets/` are all excluded from the
packaged zip.

## Releasing

`manifest.json`'s `version` drives everything. To cut a release, bump it (and
`package.json` to match — a test enforces that), then push to `main`:

- **CI** (`.github/workflows/ci.yml`) runs the tests on every push and PR and
  uploads `mute-tab-v<version>.zip` as a build artifact.
- **Release** (`.github/workflows/release.yml`) runs only when `manifest.json`
  changes on `main`. If no `v<version>` tag exists yet, it tests, builds, and
  publishes a GitHub release with the zip attached. Re-running on an already
  released version is a no-op, so it's safe to touch the manifest for other
  reasons.

No tagging by hand — the tag comes from the manifest.

## Load it locally

1. Go to `chrome://extensions`, turn on **Developer mode**
2. **Load unpacked**, select this directory
3. Press `Option+S` on a tab playing audio

## Changing the shortcut

Rebind at `chrome://extensions/shortcuts` — no code change needed, and that page
is the only reliable place to see whether a combo is already taken by Chrome,
DevTools, or another extension. To change the shipped default instead, edit
`suggested_key.default` in `manifest.json`.

Note that on macOS `Ctrl` in a manifest means **Command**; use `MacCtrl` for the
literal Control key.

## Verifying a change

The tests cover the toggle logic against a fake `chrome.tabs`, but they cannot
tell you the extension works in a browser. After changing anything, reload it at
`chrome://extensions` and confirm on a real tab that audio actually stops, the
tab's speaker icon shows muted, and a second tab on the same site keeps playing.
