import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readExtFile(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), "utf8");
}

function readPngDimensions(relPath) {
  const buf = fs.readFileSync(path.join(ROOT_DIR, relPath));
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.subarray(0, 8).equals(sig), `${relPath} must have a valid PNG signature`);
  assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", `${relPath} must start with IHDR`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test("manifest.json follows strict MV3 minimal-permission rules", () => {
  const manifest = JSON.parse(readExtFile("manifest.json"));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(typeof manifest.name, "string");
  assert.ok(manifest.name.length > 0);
  assert.equal(typeof manifest.version, "string");

  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.optional_permissions, undefined);
  assert.equal(manifest.optional_host_permissions, undefined);
  assert.equal(manifest.web_accessible_resources, undefined);
  assert.equal(manifest.externally_connectable, undefined);

  assert.equal(manifest.content_scripts.length, 1);
  const cs = manifest.content_scripts[0];
  assert.deepEqual(cs.matches, ["https://web.whatsapp.com/*"]);
  assert.deepEqual(cs.css, ["content.css"]);
  assert.deepEqual(cs.js, ["content.js"]);
  assert.equal(cs.run_at, "document_start");

  assert.equal(manifest.background.service_worker, "background.js");
  assert.ok(manifest.action && typeof manifest.action === "object");
  assert.equal(manifest.action.default_popup, undefined);
  assert.equal(manifest.commands["toggle-sidebar"].suggested_key.default, "Alt+H");
  assert.equal(manifest.options_ui.page, "options.html");

  for (const [size, iconPath] of Object.entries(manifest.icons)) {
    const fullPath = path.join(ROOT_DIR, iconPath);
    assert.ok(fs.existsSync(fullPath), `Missing icon ${iconPath}`);
    const dims = readPngDimensions(iconPath);
    assert.equal(dims.width, Number(size));
    assert.equal(dims.height, Number(size));
  }

  for (const [size, iconPath] of Object.entries(manifest.action.default_icon)) {
    assert.ok(fs.existsSync(path.join(ROOT_DIR, iconPath)), `Missing action icon ${iconPath}`);
    const dims = readPngDimensions(iconPath);
    assert.equal(dims.width, Number(size));
    assert.equal(dims.height, Number(size));
  }
});

test("extension source files contain zero dangerous APIs, network calls, or data access", () => {
  const codeFiles = ["background.js", "content.js", "content.css", "options.js", "options.html"];

  const forbiddenPatterns = [
    { name: "eval", re: /\beval\s*\(/ },
    { name: "new Function", re: /\bnew\s+Function\b/ },
    { name: "innerHTML", re: /\.innerHTML\b/ },
    { name: "outerHTML", re: /\.outerHTML\b/ },
    { name: "insertAdjacentHTML", re: /\binsertAdjacentHTML\b/ },
    { name: "document.write", re: /\bdocument\.write(?:ln)?\b/ },
    { name: "DOMParser", re: /\bDOMParser\b/ },
    { name: "fetch", re: /\bfetch\s*\(/ },
    { name: "XMLHttpRequest", re: /\bXMLHttpRequest\b/ },
    { name: "WebSocket", re: /\bWebSocket\b/ },
    { name: "EventSource", re: /\bEventSource\b/ },
    { name: "sendBeacon", re: /\bsendBeacon\b/ },
    { name: "localStorage/sessionStorage", re: /\b(?:localStorage|sessionStorage)\b/ },
    { name: "indexedDB", re: /\bindexedDB\b/ },
    { name: "document.cookie", re: /\bdocument\.cookie\b/ },
  ];

  for (const file of codeFiles) {
    const src = readExtFile(file);
    for (const { name, re } of forbiddenPatterns) {
      assert.equal(re.test(src), false, `${file} must not use ${name}`);
    }

    const urlMatches = src.match(/https?:\/\/[^\s"'`)]+/g) || [];
    const allowedUrls = new Set();
    for (const url of urlMatches) {
      assert.ok(allowedUrls.has(url), `${file} contains unexpected URL: ${url}`);
    }
  }
});

test("extension directory contains no unexpected or leftover files", () => {
  const entries = fs.readdirSync(ROOT_DIR).filter((name) => name !== ".git").sort();
  assert.deepEqual(entries, [
    "README.md",
    "background.js",
    "content.css",
    "content.js",
    "icons",
    "manifest.json",
    "options.html",
    "options.js",
    "tests",
  ]);
});
