// Runs all tests on a built site, one browser at a time.   node run_all.mjs <site folder> <results folder> [plan ...]
// EDGE_GPU=1 uses the graphics card in place of drawing in software. RUN_TIMEOUT=<ms> limits each plan.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const here = import.meta.dirname, [site, out, ...names] = process.argv.slice(2);
const plans = names.length ? names : fs.readdirSync(path.join(here, "plans")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
let bad = false;
for (const p of plans) {
  const dir = path.join(out, p), t0 = Date.now();
  fs.rmSync(dir, { recursive: true, force: true });
  const r = spawnSync(process.execPath, [path.join(here, "run.mjs"), site, dir, path.join(here, "plans", p + ".json")], { stdio: "inherit", timeout: 660000 });
  let text = ""; try { text = fs.readFileSync(path.join(dir, "console.txt"), "utf8"); } catch {}
  for (const l of text.split("\n")) if (/TEST FAIL|\[yt-rule\]|\[exception\]|\[timeout\]|callback failed|Unhandled/.test(l)) console.log("  " + l.slice(0, 220));
  const result = text.match(/RESULT=.*/)?.[0];
  console.log(`${p}: ${result || "exit " + r.status} (${Math.round((Date.now() - t0) / 1000)} s)`);
  if (r.status !== 0 || /RESULT=FAIL|\[yt-rule\]/.test(text) || (p.startsWith("tests") && !result)) bad = true;
}
console.log(bad ? "ALL=FAIL" : "ALL=PASS");
process.exit(bad ? 1 : 0);
