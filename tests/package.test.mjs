// Checks on what this release contains and what it leaves out.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { html, block } from "./load.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (f) => readFileSync(root + f, "utf8");
const listed = () => read("RELEASE-FILES.txt").split(/\r?\n/).filter((l) => l && !l.startsWith("#"));

test("the folder holds exactly the files on the release list", () => {
  const skip = /^(\.git|review|node_modules)([\\/]|$)/; // review/ is private hand-over material, kept out by .gitignore
  const here = readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => relative(root, join(e.parentPath, e.name)).replaceAll("\\", "/")).filter((f) => !skip.test(f)).sort();
  assert.deepEqual(here, listed().sort());
});

test("the app has no email, password or Shortcuts code", () => {
  for (const word of [/smtp/i, /mailmessage/i, /get-credential/i, /securestring/i, /account\.json/i, /type="email"/i, /app password/i, /automation/i, /shortcuts/i])
    assert.doesNotMatch(html(), word);
});

test("the page loads nothing from other sites and links only to known pages", () => {
  assert.doesNotMatch(html(), /<(script|img|iframe|link)[^>]+(src|href)=["']?(https?:)?\/\//i);
  assert.doesNotMatch(html(), /@import|\burl\(|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/i);
  const links = [...new Set(html().match(/https?:\/\/[^"'`\s<)]+/g))].sort();
  assert.deepEqual(links, [
    "https://github.com/FDH2/UxPlay",
    "https://github.com/leapbtw/uxplay-windows",
    "https://github.com/leapbtw/uxplay-windows/releases/tag/${RECEIVER}",
    "https://support.apple.com/106380",
  ]);
});

test("it keeps its files in its own folder, apart from other programs", () => {
  assert.match(html(), /\$\{home\}\\\\\.screen-bridge`/);
});

test("no file carries a user folder, an email address or a private artifact link", () => {
  for (const f of listed()) {
    const t = read(f);
    assert.doesNotMatch(t, /[A-Z]:[\\/]+Users[\\/]+\w/i, f);
    assert.doesNotMatch(t, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, f);
    assert.doesNotMatch(t, /claude\.ai\/(artifact|chat|code)\/\w/i, f);
  }
});

test("every element the code looks up exists in the page", () => {
  const ids = new Set([...html().matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, id] of html().matchAll(/\$\("([^"]+)"\)/g)) assert.ok(ids.has(id), `#${id} is missing`);
});

test("the page says it cannot control the iPhone", () => {
  assert.match(html(), /can(no|')t (tap|control)/i);
  assert.doesNotMatch(html(), /control your iPhone from/i);
  assert.match(block("helper"), /'cast'/);
});

test("the name is Screen Bridge for iPhone everywhere, so no Apple trademark is part of the product name", () => {
  assert.match(html(), /<title>Screen Bridge for iPhone<\/title>/);
  assert.match(html(), /titled "Screen Bridge for iPhone"/);
  assert.match(read("README.md"), /^# Screen Bridge for iPhone\r?\n/);
  for (const f of listed()) assert.doesNotMatch(read(f), /iphone[- ]bridge/i, f);
});
