# WA Focus

Minimal, privacy-first Brave / Chromium Manifest V3 extension that hides the chat list and icon rail on [WhatsApp Web](https://web.whatsapp.com/).

## Features

- **Starts focused**: every page load begins with the chat list and icon rail hidden. The login screen is unaffected.
- **Three stages**, cycled by each press:
  1. Everything shown.
  2. Chat list hidden, icon rail shown.
  3. Chat list and icon rail hidden (the starting stage).
- Panels that open in the chat list area (Archived, Locked chats, Settings, New chat) are hidden with it. Show the list to use them.
- The welcome screen's **Send document** and **Ask Meta AI** buttons are hidden while anything is hidden.
- The remaining content fills the window, including small and pop-up windows. The emoji, GIF and sticker menu is kept on screen (left-to-right layouts).
- **Ways to toggle**:
  - Press **`Alt+H`** (customizable in `brave://extensions/shortcuts`).
  - Click the **WA Focus** icon in the Brave toolbar.
  - Optionally, a button on the left edge of the page. It is off by default: turn it on in the extension's options (`brave://extensions` → WA Focus → Details).
- **Strictly private & minimal**:
  - Only requests the `storage` permission (to remember the button setting).
  - Content script runs strictly on `https://web.whatsapp.com/*`.
  - Never reads, stores, logs, or transmits chat messages, contacts, cookies, or tokens.
  - Zero network requests, zero `eval`, zero `innerHTML`.

## Install in Brave (Unpacked)

1. Open `brave://extensions` in Brave Browser.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `wa-focus` directory.
4. Open [https://web.whatsapp.com/](https://web.whatsapp.com/).

After reloading the extension, refresh any open WhatsApp tab.

## Run Tests

Requires Node.js (`v20+`) and optionally Chromium (`/usr/bin/chromium`) for the headless layout tests:

```bash
node --test tests/*.test.mjs
```
