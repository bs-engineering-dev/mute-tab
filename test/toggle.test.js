import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));

// Minimal stand-in for the chrome APIs the service worker touches. Installed as
// a global before importing background.js, which registers its listener at load
// time; `tabs` is swapped per test.
const listeners = [];
const chromeStub = {
  commands: { onCommand: { addListener: (fn) => listeners.push(fn) } },
  tabs: null,
};
globalThis.chrome = chromeStub;

await import("../background.js");

const onCommand = listeners[0];
const COMMAND = Object.keys(manifest.commands)[0];

function fakeTabs(tab) {
  const updates = [];
  const queries = [];
  chromeStub.tabs = {
    updates,
    queries,
    async query(info) {
      queries.push(info);
      return tab ? [tab] : [];
    },
    async update(id, props) {
      updates.push({ id, props });
    },
  };
  return chromeStub.tabs;
}

test("background.js registers exactly one command listener", () => {
  assert.equal(listeners.length, 1);
  assert.equal(typeof onCommand, "function");
});

test("mutes a tab that is currently unmuted", async () => {
  const tabs = fakeTabs({ id: 7, mutedInfo: { muted: false } });

  await onCommand(COMMAND);

  assert.deepEqual(tabs.updates, [{ id: 7, props: { muted: true } }]);
});

test("unmutes a tab that is currently muted", async () => {
  const tabs = fakeTabs({ id: 7, mutedInfo: { muted: true } });

  await onCommand(COMMAND);

  assert.deepEqual(tabs.updates, [{ id: 7, props: { muted: false } }]);
});

test("treats a tab with no mutedInfo as unmuted", async () => {
  const tabs = fakeTabs({ id: 7 });

  await onCommand(COMMAND);

  assert.deepEqual(tabs.updates, [{ id: 7, props: { muted: true } }]);
});

test("targets the active tab in the last focused window", async () => {
  const tabs = fakeTabs({ id: 7, mutedInfo: { muted: false } });

  await onCommand(COMMAND);

  assert.deepEqual(tabs.queries, [{ active: true, lastFocusedWindow: true }]);
});

test("does nothing when there is no active tab", async () => {
  const tabs = fakeTabs(null);

  await onCommand(COMMAND);

  assert.deepEqual(tabs.updates, []);
});

test("ignores commands it does not own", async () => {
  const tabs = fakeTabs({ id: 7, mutedInfo: { muted: false } });

  await onCommand("some-other-command");

  assert.deepEqual(tabs.queries, [], "should not even look up a tab");
  assert.deepEqual(tabs.updates, []);
});

test("only the active tab is touched, never a site-wide setting", async () => {
  const tabs = fakeTabs({ id: 42, mutedInfo: { muted: false } });

  await onCommand(COMMAND);

  const [{ id, props }] = tabs.updates;
  assert.equal(id, 42);
  assert.deepEqual(Object.keys(props), ["muted"]);
});

test("the manifest command name matches the one background.js listens for", async () => {
  // background.js has no exports, so verify by behavior: the manifest's command
  // must be the string that actually triggers a mute.
  const tabs = fakeTabs({ id: 7, mutedInfo: { muted: false } });

  await onCommand(COMMAND);

  assert.equal(tabs.updates.length, 1, `"${COMMAND}" did not trigger the toggle`);
});

test("manifest is a valid MV3 extension with the permissions it needs", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.permissions.includes("tabs"), "muting requires the tabs permission");
  assert.deepEqual(manifest.permissions, ["tabs"], "no permissions beyond tabs");
  assert.equal(manifest.background.service_worker, "background.js");
  assert.equal(Object.keys(manifest.commands).length, 1, "exactly one command");
});

test("every icon referenced by the manifest exists on disk", () => {
  for (const [size, path] of Object.entries(manifest.icons)) {
    assert.ok(existsSync(join(ROOT, path)), `missing ${size}px icon at ${path}`);
  }
  assert.ok(manifest.icons["128"], "the Chrome Web Store requires a 128x128 icon");
});

test("package.json version tracks the manifest, which drives releases", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.equal(
    pkg.version,
    manifest.version,
    "the release workflow tags from manifest.json — let package.json drift and the two disagree",
  );
});

test("the listing embeds the current source, not a stale copy", () => {
  const listing = readFileSync(join(ROOT, "STORE_LISTING.md"), "utf8");
  const source = readFileSync(join(ROOT, "background.js"), "utf8").trim();
  const manifestText = readFileSync(join(ROOT, "manifest.json"), "utf8").trim();

  assert.ok(listing.includes(source), "STORE_LISTING.md has a stale copy of background.js");
  assert.ok(listing.includes(manifestText), "STORE_LISTING.md has a stale copy of manifest.json");
});
