#!/usr/bin/env node
// Benchmark the live demo matcher (gichbe's frontend/demo_dialog.mjs) on paraphrased and misheard student lines.
//   node scripts/bench_matching.mjs [--frontend <dir with demo_dialog.mjs and audio/emma/demo.json>]
// Writes bench/matching/report.md. Each of the 10 conversations runs the demo steps in order with one phrasing per
// step and two off-script remarks after steps 2 and 8 (state matters: lines are used once, some need earlier flags).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fi = process.argv.indexOf('--frontend');
const fe = fi > 0 ? resolve(process.argv[fi + 1]) : resolve(root, 'frontend');
const { DemoDialog } = await import(pathToFileURL(resolve(fe, 'demo_dialog.mjs')).href);
const demo = JSON.parse(readFileSync(resolve(fe, 'audio/emma/demo.json'), 'utf8'));
const V = JSON.parse(readFileSync(resolve(root, 'bench/matching/migraine_variants.json'), 'utf8'));

const rows = [], dis = [];
const nRuns = V.steps[0].variants.length;
for (let r = 0; r < nRuns; r++) {
  const d = new DemoDialog(demo); d.start();
  V.steps.forEach((s, k) => {
    const u = s.variants[r], m = d.handle(u);
    rows.push({ r, step: s.step, what: s.what, u, got: m ? m.line.step : null, via: m ? m.trigger : '' });
    if (k === 1 || k === 6) for (const x of [V.distractors[(2 * r + (k === 1 ? 0 : 1)) % V.distractors.length]]) {
      const md = d.handle(x); dis.push({ r, u: x, got: md ? md.line.step : null, via: md ? md.trigger : '' });
    }
  });
}
// all 20 distractors also once each on a fresh dialog (no state needed for a miss)
for (const x of V.distractors) { const d = new DemoDialog(demo); d.start(); if (!dis.some(z => z.u === x)) { const m = d.handle(x); dis.push({ r: '-', u: x, got: m ? m.line.step : null, via: m ? m.trigger : '' }); } }

const ok = rows.filter(x => x.got === x.step).length, wrong = rows.filter(x => x.got !== null && x.got !== x.step).length;
const none = rows.filter(x => x.got === null).length, fp = dis.filter(x => x.got !== null).length;
const scriptOk = rows.filter(x => x.r === 0 && x.got === x.step).length;
const pct = (a, b) => `${Math.round(100 * a / b)}%`;
const L = ['# Live demo matcher: benchmark', '',
  `${rows.length} student lines in ${nRuns} simulated conversations (the script + paraphrases + misheard speech), ${dis.length} off-script remarks.`, '',
  `| Result | Count | Share |`, `|---|---|---|`,
  `| Emma gives the **right** reply | ${ok} | **${pct(ok, rows.length)}** |`,
  `| Emma gives a **wrong** reply | ${wrong} | ${pct(wrong, rows.length)} |`,
  `| No reply (student has to rephrase) | ${none} | ${pct(none, rows.length)} |`,
  `| Off-script remark wrongly answered | ${fp} of ${dis.length} | ${pct(fp, dis.length)} |`,
  `| The exact script lines | ${scriptOk} of ${V.steps.length} | ${pct(scriptOk, V.steps.length)} |`, '',
  '## Per step', '', '| Step | What | Right | Wrong | None |', '|---|---|---|---|---|'];
for (const s of V.steps) { const x = rows.filter(y => y.step === s.step); L.push(`| ${s.step} | ${s.what} | ${x.filter(y => y.got === s.step).length} | ${x.filter(y => y.got !== null && y.got !== s.step).length} | ${x.filter(y => y.got === null).length} |`); }
L.push('', '## Not right', '', '| Conv. | Step | Student said | Emma answered step | Matched on |', '|---|---|---|---|---|');
for (const x of rows.filter(y => y.got !== y.step)) L.push(`| ${x.r} | ${x.step} | ${x.u} | ${x.got ?? 'none'} | ${x.via} |`);
L.push('', '## Off-script remarks answered', '', '| Said | Emma answered step | Matched on |', '|---|---|---|');
for (const x of dis.filter(y => y.got !== null)) L.push(`| ${x.u} | ${x.got} | ${x.via} |`);
writeFileSync(resolve(root, 'bench/matching/report.md'), L.join('\n') + '\n');
console.log(L.slice(4, 11).join('\n'));
