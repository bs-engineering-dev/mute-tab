// Renders the Chrome Web Store screenshots and promo tiles by laying them out
// in HTML and screenshotting them with Playwright. Run: npm run assets
//
// These are explanatory graphics, not literal screen captures. The extension has
// no UI of its own, so there is nothing to capture — what it does is visible
// only in Chrome's tab strip. Everything depicted here reflects real behavior:
// the shortcut, the per-tab muting, and the source shown verbatim from disk.
// The browser frame is deliberately generic rather than a Chrome look-alike.
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

const icon = readFileSync(join(ROOT, "icons", "icon128.png")).toString("base64");
const ICON_URL = `data:image/png;base64,${icon}`;
const SOURCE = readFileSync(join(ROOT, "background.js"), "utf8").trimEnd();

const INDIGO = "#4f46e5";
const INK = "#0f1222";
const MUTE_GRAY = "#6b7280";

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// --- little pieces ----------------------------------------------------------

const speakerPlaying = (color = "#374151") => `
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${color}"
       stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="${color}" stroke="none"/>
    <path d="M15.5 8.5a5 5 0 0 1 0 7"/>
    <path d="M18.5 5.5a9 9 0 0 1 0 13"/>
  </svg>`;

// Chrome's tab mute indicator is Material's volume_off: the speaker and its
// waves with one diagonal struck through the whole glyph. The `bg`-colored line
// underneath cuts the gap that makes the slash read as passing over the icon —
// which is why this needs to know what it's sitting on.
const speakerMuted = (color = "#9ca3af", bg = "#ffffff") => `
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${color}"
       stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="${color}" stroke="none"/>
    <path d="M15.5 8.5a5 5 0 0 1 0 7"/>
    <path d="M18.5 5.5a9 9 0 0 1 0 13"/>
    <line x1="3.5" y1="2.5" x2="21" y2="20" stroke="${bg}" stroke-width="4.5"/>
    <line x1="3.5" y1="2.5" x2="21" y2="20"/>
  </svg>`;

function favicon(color, letter) {
  return `<span style="width:16px;height:16px;border-radius:4px;background:${color};
    display:inline-flex;align-items:center;justify-content:center;color:#fff;
    font:600 9px ${FONT};flex-shrink:0;">${letter}</span>`;
}

function tab({ title, color, letter, active = false, muted = false, audio = false }) {
  const bg = active ? "#ffffff" : "#e8eaf0";
  const weight = active ? 600 : 500;
  const textColor = active ? INK : "#4b5563";
  const indicator = muted ? speakerMuted("#9ca3af", bg) : audio ? speakerPlaying() : "";
  return `
    <div style="display:flex;align-items:center;gap:9px;padding:0 14px;height:38px;
      background:${bg};border-radius:10px 10px 0 0;min-width:200px;max-width:240px;
      ${active ? "box-shadow:0 -1px 3px rgba(0,0,0,0.08);" : ""}">
      ${favicon(color, letter)}
      ${indicator}
      <span style="font:${weight} 12.5px ${FONT};color:${textColor};white-space:nowrap;
        overflow:hidden;text-overflow:ellipsis;flex:1;">${title}</span>
    </div>`;
}

function browserFrame(tabs, { url = "", width = "100%", bodyHeight = 132 } = {}) {
  return `
    <div style="width:${width};border-radius:14px;overflow:hidden;
      box-shadow:0 18px 50px rgba(15,18,34,0.18);border:1px solid #d9dce5;">
      <div style="background:#dfe2ea;padding:9px 14px 0;display:flex;align-items:flex-end;gap:5px;">
        <div style="display:flex;gap:7px;padding:0 10px 12px 0;">
          <span style="width:11px;height:11px;border-radius:50%;background:#ff5f57;"></span>
          <span style="width:11px;height:11px;border-radius:50%;background:#febc2e;"></span>
          <span style="width:11px;height:11px;border-radius:50%;background:#28c840;"></span>
        </div>
        ${tabs}
      </div>
      <div style="background:#fff;padding:11px 16px;border-bottom:1px solid #eceef3;">
        <div style="background:#f1f3f7;border-radius:16px;padding:7px 14px;
          font:400 12px ${FONT};color:${MUTE_GRAY};">${url}</div>
      </div>
      <div style="background:#fff;height:${bodyHeight}px;padding:22px 26px;
        display:flex;flex-direction:column;gap:12px;">
        <div style="height:13px;width:42%;background:#eef0f5;border-radius:6px;"></div>
        <div style="height:9px;width:76%;background:#f3f5f9;border-radius:5px;"></div>
        <div style="height:9px;width:64%;background:#f3f5f9;border-radius:5px;"></div>
      </div>
    </div>`;
}

function keycap(label, big = false) {
  const pad = big ? "14px 22px" : "10px 16px";
  const size = big ? "26px" : "18px";
  return `
    <span style="display:inline-block;padding:${pad};background:#fff;border-radius:12px;
      border:1px solid #d2d6e0;box-shadow:0 3px 0 #d2d6e0;font:600 ${size} ${FONT};
      color:${INK};">${label}</span>`;
}

const plus = `<span style="font:400 22px ${FONT};color:${MUTE_GRAY};margin:0 4px;">+</span>`;

// Both platforms get identical treatment — neither is the footnote.
function shortcutGroup(modifier, platform) {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;gap:16px;">
      <div style="display:flex;align-items:center;">
        ${keycap(modifier, true)}${plus}${keycap("S", true)}
      </div>
      <div style="font:600 13px ${FONT};color:${MUTE_GRAY};letter-spacing:1.6px;
        text-transform:uppercase;">${platform}</div>
    </div>`;
}

function page(inner, { bg = "#f6f7fb" } = {}) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{background:${bg};font-family:${FONT};-webkit-font-smoothing:antialiased;overflow:hidden;}
  </style></head><body>${inner}</body></html>`;
}

function heading(title, sub) {
  return `
    <h1 style="font:700 44px ${FONT};color:${INK};letter-spacing:-1.2px;">${title}</h1>
    <p style="font:400 20px ${FONT};color:${MUTE_GRAY};margin-top:14px;max-width:760px;
      line-height:1.5;">${sub}</p>`;
}

// --- the screens ------------------------------------------------------------

const SHOT = { width: 1280, height: 800 };

function screenShortcut() {
  const tabs = [
    tab({ title: "Morning Playlist", color: "#ef4444", letter: "M", muted: true, active: true }),
    tab({ title: "Docs — Project Plan", color: "#3b82f6", letter: "D" }),
    tab({ title: "Team Chat", color: "#10b981", letter: "T" }),
  ].join("");

  return page(`
    <div style="height:800px;display:flex;flex-direction:column;align-items:center;
      justify-content:center;padding:0 70px;text-align:center;">
      <img src="${ICON_URL}" width="76" height="76" style="border-radius:18px;margin-bottom:26px;"/>
      ${heading("Mute the tab you're on.", "One keyboard shortcut. No popup, no toolbar button, no settings to dig through.")}
      <div style="display:flex;align-items:center;gap:58px;margin:40px 0 24px;">
        ${shortcutGroup("Option", "macOS")}
        <span style="width:1px;height:86px;background:#dde1ea;"></span>
        ${shortcutGroup("Alt", "Windows &amp; Linux")}
      </div>
      <div style="display:inline-flex;align-items:center;gap:9px;margin-bottom:40px;
        background:#eceffa;border:1px solid #dfe3f4;border-radius:999px;padding:10px 20px;">
        <span style="font:600 15px ${FONT};color:${INDIGO};">⌘</span>
        <span style="font:500 14.5px ${FONT};color:#3d4459;">
          Both fully configurable — pick any combo at
          <span style="font-family:${MONO};color:${INK};">chrome://extensions/shortcuts</span>
        </span>
      </div>
      ${browserFrame(tabs, { url: "the tab goes silent — press again to bring it back", width: "830px" })}
    </div>`);
}

function screenPerTab() {
  const tabs = [
    tab({ title: "Live Stream — Channel", color: "#ef4444", letter: "L", muted: true, active: true }),
    tab({ title: "Live Stream — Channel", color: "#ef4444", letter: "L", audio: true }),
    tab({ title: "Inbox", color: "#3b82f6", letter: "I" }),
  ].join("");

  return page(`
    <div style="height:800px;display:flex;flex-direction:column;align-items:center;
      justify-content:center;padding:0 70px;text-align:center;">
      ${heading("Per tab, not per site.", "Muting applies to the one tab you're on. Two tabs on the same site stay independent, and nothing is written to Chrome's site-level sound settings.")}
      <div style="margin:44px 0 0;">
        ${browserFrame(tabs, { url: "same site, two tabs — one muted, one still playing", width: "880px" })}
      </div>
      <div style="display:flex;gap:56px;margin-top:38px;">
        <div style="display:flex;align-items:center;gap:10px;">
          ${speakerMuted(MUTE_GRAY, "#f6f7fb")}
          <span style="font:500 15px ${FONT};color:${MUTE_GRAY};">this tab: muted</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          ${speakerPlaying("#374151")}
          <span style="font:500 15px ${FONT};color:#374151;">that tab: still playing</span>
        </div>
      </div>
    </div>`);
}

function screenSource() {
  // Comments dimmed at line granularity — safer than pretending to tokenize.
  const code = SOURCE.split("\n")
    .map((line) => {
      const esc = line
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const color = line.trim().startsWith("//") ? "#8b93a7" : "#e6e9f2";
      // white-space:pre — otherwise HTML eats the leading indentation and the
      // code renders flat, which would misrepresent the source.
      return `<div style="color:${color};min-height:22px;white-space:pre;">${esc || " "}</div>`;
    })
    .join("");

  return page(`
    <div style="height:800px;display:flex;flex-direction:column;align-items:center;
      justify-content:center;padding:0 70px;text-align:center;">
      ${heading("The whole extension, on one screen.", "Fifteen lines, no build step, no minification. The complete source is in the store description too — read it before you install.")}
      <div style="margin-top:36px;width:900px;background:#161a2b;border-radius:14px;
        box-shadow:0 18px 50px rgba(15,18,34,0.24);overflow:hidden;text-align:left;">
        <div style="display:flex;align-items:center;gap:9px;padding:12px 18px;
          background:#1e2338;border-bottom:1px solid #2a3050;">
          <span style="width:10px;height:10px;border-radius:50%;background:#ff5f57;"></span>
          <span style="width:10px;height:10px;border-radius:50%;background:#febc2e;"></span>
          <span style="width:10px;height:10px;border-radius:50%;background:#28c840;"></span>
          <span style="font:500 12.5px ${MONO};color:#8b93a7;margin-left:10px;">background.js</span>
        </div>
        <div style="padding:22px 26px;font:400 14px/1.6 ${MONO};">${code}</div>
      </div>
    </div>`);
}

function screenPrivacy() {
  const rows = [
    ["No analytics", "No telemetry, no servers, no network requests at all."],
    ["One permission", "&ldquo;tabs&rdquo; — Chrome requires it to change a tab's muted state."],
    ["Nothing collected", "Can't read your history, page content, or anything you type."],
  ]
    .map(
      ([title, body]) => `
      <div style="display:flex;gap:16px;align-items:flex-start;text-align:left;
        background:#fff;border:1px solid #e5e8f0;border-radius:14px;padding:22px 24px;width:100%;">
        <span style="width:26px;height:26px;border-radius:50%;background:${INDIGO};color:#fff;
          display:inline-flex;align-items:center;justify-content:center;font:700 14px ${FONT};
          flex-shrink:0;">✓</span>
        <div>
          <div style="font:600 17px ${FONT};color:${INK};">${title}</div>
          <div style="font:400 15px/1.5 ${FONT};color:${MUTE_GRAY};margin-top:4px;">${body}</div>
        </div>
      </div>`,
    )
    .join("");

  return page(`
    <div style="height:800px;display:flex;flex-direction:column;align-items:center;
      justify-content:center;padding:0 70px;text-align:center;">
      ${heading("It can't spy on you.", "There is nowhere for your data to go, and the source is short enough to verify that yourself.")}
      <div style="display:flex;flex-direction:column;gap:14px;margin-top:38px;width:700px;">${rows}</div>
      <div style="margin-top:34px;font:400 15px ${FONT};color:${MUTE_GRAY};">
        Prefer a different key? Rebind it at
        <span style="font-family:${MONO};color:${INK};">chrome://extensions/shortcuts</span>
      </div>
    </div>`);
}

function promo(width, height) {
  const big = width > 600;
  return page(
    `<div style="width:${width}px;height:${height}px;display:flex;align-items:center;
      justify-content:center;gap:${big ? 40 : 22}px;
      background:linear-gradient(135deg,#4f46e5 0%,#6366f1 55%,#818cf8 100%);padding:0 ${big ? 70 : 34}px;">
      <img src="${ICON_URL}" width="${big ? 150 : 84}" height="${big ? 150 : 84}"
        style="border-radius:${big ? 34 : 20}px;box-shadow:0 12px 34px rgba(0,0,0,0.22);flex-shrink:0;"/>
      <div style="text-align:left;">
        <div style="font:700 ${big ? 62 : 32}px ${FONT};color:#fff;letter-spacing:-1.6px;">Mute Tab</div>
        <div style="font:400 ${big ? 25 : 14}px ${FONT};color:rgba(255,255,255,0.88);
          margin-top:${big ? 14 : 7}px;line-height:1.4;">
          Silence the current tab with one shortcut.${big ? "<br/>Per tab, not per site. No data collected." : ""}
        </div>
      </div>
    </div>`,
    { bg: "transparent" },
  );
}

// --- render -----------------------------------------------------------------

const TARGETS = [
  ["screenshot-1-shortcut.png", screenShortcut(), SHOT],
  ["screenshot-2-per-tab.png", screenPerTab(), SHOT],
  ["screenshot-3-source.png", screenSource(), SHOT],
  ["screenshot-4-privacy.png", screenPrivacy(), SHOT],
  ["promo-small-440x280.png", promo(440, 280), { width: 440, height: 280 }],
  ["promo-marquee-1400x560.png", promo(1400, 560), { width: 1400, height: 560 }],
];

mkdirSync(HERE, { recursive: true });
// Uses the locally installed Chrome rather than Playwright's own download, so
// `npx playwright install` isn't a prerequisite. Drop `channel` to use a
// Playwright-managed Chromium instead.
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ deviceScaleFactor: 1 });

for (const [name, html, viewport] of TARGETS) {
  const p = await context.newPage();
  await p.setViewportSize(viewport);
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.screenshot({ path: join(HERE, name) });
  await p.close();
  console.log(`wrote store-assets/${name} (${viewport.width}x${viewport.height})`);
}

await browser.close();
