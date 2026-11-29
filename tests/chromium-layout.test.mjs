import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_CSS = fs.readFileSync(path.join(ROOT_DIR, "content.css"), "utf8");
const CONTENT_JS = fs.readFileSync(path.join(ROOT_DIR, "content.js"), "utf8");
const CHROMIUM_PATH = "/usr/bin/chromium";

// Mirrors the structure captured from WhatsApp Web; the sizing rules are approximations.
function buildTestPageHtml(chatOpen) {
  const main = chatOpen
    ? '<div id="main" data-testid="conversation-panel-wrapper"><header data-testid="conversation-header">Chat</header></div>'
    : `<div id="welcome">Voice and video calling<div>
        <div><div><span><button id="sendDocument" data-tab="8">Send document</button></span></div><input type="file" hidden></div>
        <div><span><button id="addContact" data-tab="8"><svg><title>ic-person-add</title></svg>Add contact</button></span></div>
        <div><span><button id="askMetaAi" data-tab="8"><svg><clipPath id="WDSIconWdsIcLogoMetaAiColor__a"></clipPath></svg>Ask Meta AI</button></span></div>
      </div></div>`;

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    html, body { margin: 0; height: 100%; }
    #app { position: absolute; inset: 0; }
    /* Fixed minimums on the wrappers and the conversation, as a small window would hit them. */
    .shell { height: 100%; min-width: 748px; min-height: 500px; }
    #main, #welcome { min-width: 400px; }
    .two, .three { display: flex; position: relative; height: 100%; min-width: 748px; min-height: 500px; }
    .rail { flex: 0 0 63px; }
    .fullscreen { position: absolute; left: 63px; right: 0; top: 0; }
    .overlay { position: absolute; inset: 0; display: flex; pointer-events: none; }
    .drawer-left { flex: 0 0 456px; margin-left: 63px; border-left: 1.25px solid; }
    .drawer-middle { flex: 1; border-left: 1.25px solid; }
    .column { display: flex; flex-direction: column; flex: 0 0 456px; }
    .pane { flex: 0 0 60%; position: relative; }
    .cover { position: absolute; inset: 0; pointer-events: none; }
    #emoji { position: absolute; }
    #emoji ul { margin: 0; padding: 0; width: 560px; height: 544px; }
  </style>
  <style>${CONTENT_CSS}</style>
  <script>
    // Stand-in for the extension APIs; the test drives the captured listeners.
    window.chrome = {
      runtime: { id: "t", onMessage: { addListener(fn) { window.toggle = () => fn("wa-focus:toggle", { id: "t" }); } } },
      storage: {
        onChanged: { addListener(fn) { window.showButton = (v) => fn({ showButton: { newValue: v } }, "local"); } },
        local: { get() {} },
      },
    };
  </script>
  <script>${CONTENT_JS}</script>
</head>
<body>
  <div id="app"><div class="shell"><div class="shell"><div class="shell" data-testid="wa-web-main-screen">
    <div class="two">
      <header class="rail" id="rail" data-testid="chatlist-header" data-tab="2"></header>
      <div class="fullscreen" data-testid="drawer-fullscreen"></div>
      <div class="overlay">
        <div class="drawer-left" id="drawerLeft" data-testid="drawer-left"><span>Archived chats</span></div>
        <div class="drawer-middle" id="drawerMiddle" data-testid="drawer-middle"></div>
      </div>
      <div class="column" id="column">
        <header data-testid="chatlist-header">WhatsApp</header>
        <div id="side"><div id="pane-side">chats</div></div>
      </div>
      <div class="pane" id="pane">${main}</div>
      <div class="cover"></div>
      <div data-testid="drawer-right"></div>
      <div></div>
      <div id="wds-toast-container"></div>
    </div>
  </div></div></div>
    <div id="expressions-panel-container"><span>
      <div id="emoji" style="left: -202px; bottom: 76px; transform: scale(1)">
        <ul data-testid="expressions-panel"><div style="width: 560px">emoji</div></ul>
      </div>
    </span></div>
  </div>
  <script>
    addEventListener("load", () => {
      const $ = (id) => document.getElementById(id);
      const measure = () => ({
        column: getComputedStyle($("column")).display,
        rail: getComputedStyle($("rail")).display,
        toast: getComputedStyle($("wds-toast-container")).display,
        listPanelWidth: $("drawerLeft").getBoundingClientRect().width,
        middleX: $("drawerMiddle").getBoundingClientRect().x,
        middleWidth: $("drawerMiddle").getBoundingClientRect().width,
        middleBorder: getComputedStyle($("drawerMiddle")).borderLeftWidth,
        paneX: $("pane").getBoundingClientRect().x,
        paneWidth: $("pane").getBoundingClientRect().width,
        button: Boolean($("wa-focus-toggle-btn")),
        actions: ["sendDocument", "addContact", "askMetaAi"].map((id) => $(id) && getComputedStyle($(id)).display),
        emoji: $("emoji").getBoundingClientRect().toJSON(),
        emojiListWidth: $("emoji").firstElementChild.getBoundingClientRect().width,
        contentWidth: $("pane").firstElementChild.getBoundingClientRect().width,
        rowHeight: $("rail").parentElement.getBoundingClientRect().height,
      });
      const initial = measure();
      // The button is off until enabled in the options; enable it for the rest of the run.
      showButton(true);
      toggle();
      const shown = measure();
      $("wa-focus-toggle-btn").click();
      const listHidden = measure();
      $("wa-focus-toggle-btn").click();
      const hidden = measure();
      $("wa-focus-toggle-btn").click();
      const restored = measure();
      // Assumption: opening Contact info renames the layout row's class.
      $("wa-focus-toggle-btn").click();
      document.querySelector(".two").className = "three";
      const infoOpen = measure();
      const out = document.createElement("pre");
      out.id = "test-output";
      out.textContent = JSON.stringify({ initial, shown, listHidden, hidden, restored, infoOpen, width: innerWidth, height: innerHeight });
      document.body.appendChild(out);
    });
  </script>
</body>
</html>`;
}

async function render(chatOpen, windowSize) {
  const html = buildTestPageHtml(chatOpen);
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { stdout } = await execFileAsync(
      CHROMIUM_PATH,
      ["--headless", "--no-sandbox", "--disable-gpu", `--window-size=${windowSize}`,
        "--dump-dom", `http://127.0.0.1:${server.address().port}/`],
      { timeout: 15000 }
    );
    const match = stdout.match(/<pre id="test-output">([\s\S]*?)<\/pre>/);
    assert.ok(match, "Expected test-output JSON in Chromium DOM");
    return JSON.parse(match[1]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

for (const [name, chatOpen] of [["welcome screen", false], ["open chat", true]]) {
  for (const windowSize of ["1521,900", "600,700", "420,380"]) {
    test(`${name} at ${windowSize}: starts hidden, cycles all three stages`, {
      skip: !fs.existsSync(CHROMIUM_PATH),
    }, async () => {
      const { initial, shown, listHidden, hidden, restored, infoOpen, width, height } = await render(chatOpen, windowSize);

      assert.equal(initial.column, "none", "page load starts fully hidden");
      assert.equal(initial.rail, "none");
      assert.equal(initial.button, false, "button is off by default");

      assert.notEqual(shown.column, "none");
      assert.equal(shown.button, true);

      assert.equal(listHidden.column, "none", "first press hides the chat list");
      assert.notEqual(listHidden.rail, "none", "first press keeps the icon rail");
      assert.equal(listHidden.listPanelWidth, 0);
      assert.equal(listHidden.paneX, 63);
      assert.equal(listHidden.paneWidth, width - 63);

      assert.equal(hidden.column, "none", "whole chat list column, including its header");
      assert.equal(hidden.rail, "none");
      assert.equal(hidden.listPanelWidth, 0, "Archived / Locked chats panel is hidden too");
      assert.equal(hidden.middleX, 0);
      assert.equal(hidden.middleWidth, width);
      assert.equal(hidden.middleBorder, "0px", "no leftover divider line");
      assert.equal(hidden.paneX, 0);
      assert.equal(hidden.paneWidth, width);
      assert.notEqual(hidden.toast, "none", "toast notifications stay available");

      for (const stage of [listHidden, hidden]) {
        assert.equal(stage.contentWidth, stage.paneWidth, "conversation is not wider than the pane");
        assert.equal(stage.rowHeight, height, "layout is not taller than the window");
        const { emoji } = stage;
        assert.ok(emoji.left >= stage.paneX && emoji.right <= width, "emoji menu stays inside the pane");
        assert.ok(emoji.top >= 0 && emoji.bottom <= height, "emoji menu fits the window height");
        assert.ok(stage.emojiListWidth <= emoji.width, "emoji menu content shrinks with it");
      }

      assert.deepEqual(restored, shown);
      if (!chatOpen) {
        assert.deepEqual(shown.actions, ["inline-block", "inline-block", "inline-block"]);
        for (const stage of [listHidden, hidden]) {
          assert.deepEqual(stage.actions, ["none", "inline-block", "none"], "only Send document and Ask Meta AI go");
        }
      }
      assert.equal(infoOpen.column, "none", "list stays hidden with Contact info open");
      assert.equal(infoOpen.button, true);
    });
  }
}
