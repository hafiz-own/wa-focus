(() => {
  "use strict";

  const root = document.documentElement;
  // 0: everything shown, 1: chat list hidden, 2: chat list and icon rail hidden.
  // Every page load starts fully hidden.
  let stage = 2;
  let button = null;

  // content.css does all the hiding. The attribute exists only while something is hidden.
  function render() {
    if (stage) root.setAttribute("data-wa-focus-stage", stage);
    else root.removeAttribute("data-wa-focus-stage");
  }

  function toggle() {
    // No icon rail means no logged-in layout, so there is nothing to hide.
    if (!document.querySelector('[data-testid="wa-web-main-screen"] > div > header[data-tab="2"]')) return;
    stage = (stage + 1) % 3;
    render();
    window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }

  // The edge button exists only when enabled in the extension options.
  function showButton(show) {
    if (show !== true) {
      button?.remove();
      button = null;
    } else if (!button) {
      button = document.createElement("button");
      button.id = "wa-focus-toggle-btn";
      button.type = "button";
      button.textContent = "⇔";
      button.title = button.ariaLabel = "Toggle WhatsApp sidebar (Alt+H)";
      button.addEventListener("click", toggle);
      // Outside the tree WhatsApp renders into.
      root.appendChild(button);
    }
  }

  render();

  // Alt+H and the toolbar icon both arrive here from the background worker.
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender.id === chrome.runtime.id && message === "wa-focus:toggle") toggle();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.showButton) showButton(changes.showButton.newValue);
  });
  chrome.storage.local.get("showButton", (items) => showButton(items?.showButton));
})();
