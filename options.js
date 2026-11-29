"use strict";

const box = document.getElementById("showButton");

chrome.storage.local.get(["showButton"], (items) => {
  box.checked = items.showButton === true;
});

box.addEventListener("change", () => {
  chrome.storage.local.set({ showButton: box.checked });
});
