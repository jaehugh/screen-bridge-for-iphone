// Pulls the testable blocks straight out of index.html, so tests run what ships.
import { readFileSync } from "node:fs";
import vm from "node:vm";

export const html = () => readFileSync(new URL("../index.html", import.meta.url), "utf8");

export function block(id) {
  const m = html().match(new RegExp(`<script[^>]*id="${id}"[^>]*>([\\s\\S]*?)</script>`));
  if (!m) throw new Error(`index.html has no <script id="${id}">`);
  return m[1];
}

export function loadLogic() {
  // Runs in this realm so deepEqual compares ordinary arrays and objects.
  return vm.runInThisContext(`(() => { ${block("logic")}\n return IPB; })()`);
}
