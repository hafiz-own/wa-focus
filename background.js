"use strict";

function toggle(tab) {
  // Rejects on tabs without the content script; nothing to do there.
  if (tab?.id !== undefined) chrome.tabs.sendMessage(tab.id, "wa-focus:toggle").catch(() => {});
}

chrome.action.onClicked.addListener(toggle);
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "toggle-sidebar") toggle(tab);
});
