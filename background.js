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
