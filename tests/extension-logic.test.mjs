import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_JS = fs.readFileSync(path.join(ROOT_DIR, "content.js"), "utf8");
const BACKGROUND_JS = fs.readFileSync(path.join(ROOT_DIR, "background.js"), "utf8");

// loggedIn controls whether WhatsApp's icon rail exists.
function createEnvironment(initialStorage = {}, { loggedIn = true } = {}) {
  const attributes = new Map();
  const children = [];
  const root = {
    setAttribute(name, value) { attributes.set(name, String(value)); },
    removeAttribute(name) { attributes.delete(name); },
    appendChild(child) { children.push(child); },
  };
  const messageListeners = [];
  const changeListeners = [];
  const dispatchedWindowEvents = [];

  vm.runInNewContext(CONTENT_JS, {
    window: {
      dispatchEvent(evt) { dispatchedWindowEvents.push(evt.type); },
      requestAnimationFrame(cb) { cb(); },
    },
    document: {
      documentElement: root,
      querySelector: (sel) => (sel === '[data-testid="wa-web-main-screen"] > div > header[data-tab="2"]' && loggedIn ? {} : null),
      createElement: () => ({
        addEventListener(_type, fn) { this.click = fn; },
        remove() { children.splice(children.indexOf(this), 1); },
      }),
    },
    chrome: {
      runtime: { id: "wa-focus-test-id", onMessage: { addListener(fn) { messageListeners.push(fn); } } },
      storage: {
        onChanged: { addListener(fn) { changeListeners.push(fn); } },
        local: { get(_key, cb) { cb({ ...initialStorage }); } },
      },
    },
    Event: class MockEvent { constructor(type) { this.type = type; } },
  });

  return {
    children,
    dispatchedWindowEvents,
    stage: () => attributes.get("data-wa-focus-stage"),
    changeSetting(value, area = "local") {
      for (const fn of changeListeners) fn({ showButton: { newValue: value } }, area);
    },
    toggle(message = "wa-focus:toggle", senderId = "wa-focus-test-id") {
      for (const fn of messageListeners) fn(message, { id: senderId });
    },
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test("every load starts fully hidden", () => {
  assert.equal(createEnvironment({ stage: 0 }).stage(), "2");
});

test("toggles cycle 2 → shown → 1 → 2 and fire resize", () => {
  const env = createEnvironment();
  for (const stage of [undefined, "1", "2"]) {
    env.toggle();
    assert.equal(env.stage(), stage);
  }
  assert.ok(env.dispatchedWindowEvents.includes("resize"));
});

test("login screen: nothing toggles", () => {
  const env = createEnvironment({}, { loggedIn: false });
  env.toggle();
  assert.equal(env.stage(), "2");
});

test("button exists only while enabled, once, and toggles", () => {
  assert.equal(createEnvironment().children.length, 0);
  assert.equal(createEnvironment({ showButton: true }).children.length, 1);

  const env = createEnvironment();
  env.changeSetting(true, "sync");
  assert.equal(env.children.length, 0);
  env.changeSetting(true);
  env.changeSetting(true);
  assert.equal(env.children.length, 1);
  env.children[0].click();
  assert.equal(env.stage(), undefined);
  env.changeSetting(false);
  assert.equal(env.children.length, 0);
});

test("runtime message sender validation: ignores spoofed senders", () => {
  const env = createEnvironment();
  env.toggle("wa-focus:toggle", "untrusted-extension-id");
  env.toggle("other:action");
  assert.equal(env.stage(), "2");
});

test("background.js: icon and shortcut message the tab, tolerating tabs without the script", async () => {
  const sent = [];
  let onClicked;
  let onCommand;

  vm.runInNewContext(BACKGROUND_JS, {
    chrome: {
      action: { onClicked: { addListener(fn) { onClicked = fn; } } },
      commands: { onCommand: { addListener(fn) { onCommand = fn; } } },
      tabs: {
        sendMessage(tabId, message) {
          sent.push([tabId, message]);
          return Promise.reject(new Error("Receiving end does not exist"));
        },
      },
    },
  });

  onClicked({ id: 7 });
  onCommand("toggle-sidebar", { id: 42 });
  onCommand("toggle-sidebar", undefined);
  onCommand("unrelated-command", { id: 9 });

  assert.deepEqual(sent, [[7, "wa-focus:toggle"], [42, "wa-focus:toggle"]]);
});
