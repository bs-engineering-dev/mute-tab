# Chrome Web Store listing — Mute Tab

Copy-paste source for the Developer Dashboard, plus what still needs to be made
by hand.

> Store requirements change without much notice. Confirm sizes and required
> fields against the dashboard itself as you submit — the numbers below are
> current as of writing but are not something to trust blindly a year from now.

The detailed description embeds the extension's entire source. `npm test` fails
if it drifts from the real files, so re-copy it from here after any code change.

---

## Ready to paste

**Name** (max 75 chars)

```
Mute Tab
```

**Short description** (max 132 chars — this one is 108)

```
Mute or unmute the current tab with one keyboard shortcut. Per-tab, not per-site. No tracking, no data collected.
```

**Category:** Productivity → Tools
**Language:** English (United States)

**Detailed description** (max 16,000 chars)

```
Mute Tab does one thing: it mutes and unmutes the tab you're on, with a single keyboard shortcut.

Press Option+S on macOS, or Alt+S on Windows and Linux, and the current tab goes silent. Press it again and the sound comes back. That's the whole extension.

PER TAB, NOT PER SITE
Muting applies to the one tab you're on — not to the whole website. Two tabs open on the same site are muted independently, and nothing is written to Chrome's site-level sound settings. Mute the noisy tab, leave the other one playing.

PICK YOUR OWN SHORTCUT
The defaults are Option+S on macOS and Alt+S on Windows and Linux. If that conflicts with something you already use, change it at chrome://extensions/shortcuts.

NO DATA COLLECTION
No analytics, no telemetry, no servers, no network requests. The extension cannot read your browsing history, your page content, or anything you type. It requests a single Chrome permission, "tabs", because Chrome requires it to change a tab's muted state — and that is the only thing it's used for.

NO INTERFACE
There's no popup, no toolbar clutter, no settings page. Install it, press the shortcut, done.

THE COMPLETE SOURCE CODE
This extension is small enough to read in a minute, so here is all of it. There is no build step and no minification — what you install is exactly this.

background.js:

const TOGGLE_COMMAND = "toggle-mute";

// Flips the muted state of the active tab. This is per tab, not per site: it
// sets the tab's own muted flag and never touches Chrome's site-level sound
// setting, so a second tab on the same site keeps playing.
async function toggleMuteForActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return;

  await chrome.tabs.update(tab.id, { muted: !tab.mutedInfo?.muted });
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== TOGGLE_COMMAND) return;
  await toggleMuteForActiveTab();
});

manifest.json:

{
  "manifest_version": 3,
  "name": "Mute Tab",
  "version": "1.0.0",
  "description": "Mute or unmute the current tab with a single keyboard shortcut. No tracking, no data collection.",
  "homepage_url": "https://github.com/bs-engineering-dev/mute-tab",
  "permissions": ["tabs"],
  "icons": {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  },
  "background": {
    "service_worker": "background.js"
  },
  "commands": {
    "toggle-mute": {
      "suggested_key": {
        "default": "Alt+S"
      },
      "description": "Mute/unmute the current tab"
    }
  }
}

That's the entire extension, plus four PNG icons.

Source code, issue tracker, and privacy policy: https://github.com/bs-engineering-dev/mute-tab
```

---

## Required fields in the dashboard

**Single purpose** (Privacy tab)

```
Mute Tab has one purpose: to mute and unmute the user's currently active browser tab in response to a keyboard shortcut.
```

**Justification for the `tabs` permission** (Privacy tab)

```
The "tabs" permission is required by Chrome to read a tab's muted state (tab.mutedInfo) and to change it via chrome.tabs.update({ muted }). The extension uses this permission solely to identify the active tab and toggle its muted flag when the user presses the keyboard shortcut. It does not read tab URLs, titles, history, or page content, and it transmits nothing. The extension's complete source is reproduced in the listing description and is roughly fifteen lines.
```

**Data usage disclosures** (Privacy tab) — check nothing. The extension collects
no user data. Then sign the three certifications: data is not sold to third
parties, is not used for unrelated purposes, and is not used to determine
creditworthiness or for lending.

**Privacy policy URL** — paste this:

```
https://github.com/bs-engineering-dev/mute-tab/blob/main/PRIVACY.md
```

The repo is public and this URL resolves. It lists contact@bsengineering.dev as
the contact address.

**Homepage / support URL**

```
https://github.com/bs-engineering-dev/mute-tab
```

**Account:** a Chrome Web Store developer account requires a one-time $5
registration fee before you can publish.

---

## Assets

### Done — generated, in `icons/`

- `icon128.png` — the store icon (128×128). Also the manifest icon.
- `icon16.png`, `icon32.png`, `icon48.png` — in-browser sizes.

Regenerate any of them with `npm run icons`; the shapes and colors live in
`tools/make-icons.mjs`.

### Done — generated, in `store-assets/`

Rebuild all six with `npm run assets`. Layout lives in
`store-assets/generate.mjs`, rendered to PNG with Playwright.

**Screenshots** (1280×800 — at least 1 required, up to 5 allowed)

| File                        | Says                                          |
| --------------------------- | --------------------------------------------- |
| `screenshot-1-shortcut.png` | The shortcut, and a tab going silent          |
| `screenshot-2-per-tab.png`  | Per tab, not per site — the main selling point |
| `screenshot-3-source.png`   | The complete source on screen                 |
| `screenshot-4-privacy.png`  | One permission, nothing collected             |

Upload them in that order; the first is the one people actually see.

**Promo tiles** — `promo-small-440x280.png`, `promo-marquee-1400x560.png`.
Both optional. They matter for featuring, not for approval.

#### These are explanatory graphics, not screen captures

Worth being clear about, since it affects how honest the listing is. Mute Tab
has no UI of its own — its entire visible effect is the speaker icon in Chrome's
tab strip — so there is no meaningful screen to capture. The images lay out what
the extension actually does: the real shortcut, real per-tab behavior, and in
screenshot 3 the real source, read from `background.js` at render time so it
cannot drift.

The browser frame is deliberately generic rather than a Chrome look-alike, and
the tab titles are invented but unbranded. Nothing depicted is a capability the
extension lacks — that's the line that matters, and staying on the right side of
it is why the frame is abstract instead of a pixel-copy of Chrome.

If you'd rather ship literal captures, take them like this and swap them in:

1. Load the extension, open a tab playing audio, press `Option+S`.
2. `Cmd+Shift+4`, Space, click the window.
3. `sips -z 800 1280 shot.png --out screenshot-1280x800.png`

---

## Submitting

Easiest path: bump `version` in `manifest.json`, push to `main`, and let the
Release workflow build and publish `mute-tab-v<version>.zip`. Download it from
the GitHub release and upload that.

To build the same zip locally:

```sh
npm test        # green before you ship
npm run zip     # → dist/mute-tab-v1.0.0.zip
```

The zip contains only `manifest.json`, `background.js`, and `icons/` — no tests,
tooling, or docs. Upload it under **Items → Add new item**.

Review typically takes a few days. A single-permission extension with no remote
code and no data collection is about the least friction a submission can have,
but there's no guaranteed turnaround.

### Bump the version for each update

The store rejects a re-upload that doesn't increase `manifest.json`'s version.
`manifest.json` is the source of truth for the zip name, the git tag, and the
release title; `package.json` must carry the same number, and a test fails if
the two drift.
