#!/usr/bin/env node
// Turn-taking benchmark (Avelios hard part 4) for the live demo matcher (gichbe's frontend/demo_dialog.mjs).
//   node scripts/bench_turntaking.mjs [--frontend <dir with demo_dialog.mjs and audio/emma/demo.json>]
// Writes bench/turntaking/report.md. A scenario is right when exactly the expected replies fire, in order.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fi = process.argv.indexOf('--frontend');
const fe = fi > 0 ? resolve(process.argv[fi + 1]) : resolve(root, 'frontend');
const { DemoDialog } = await import(pathToFileURL(resolve(fe, 'demo_dialog.mjs')).href);
const demo = JSON.parse(readFileSync(resolve(fe, 'audio/emma/demo.json'), 'utf8'));
const si = process.argv.indexOf('--scenarios');
const scenFile = si > 0 ? resolve(process.argv[si + 1]) : resolve(root, 'bench/turntaking/scenarios.json');
const S = JSON.parse(readFileSync(scenFile, 'utf8')).scenarios;
const oi = process.argv.indexOf('--out');
const outFile = oi > 0 ? resolve(process.argv[oi + 1]) : resolve(root, 'bench/turntaking/report.md');

const fmt = m => `${m.line.step}${m.line.events?.find(e => /initiative|emotion_(resolved|missed)/.test(e)) ? ' (' + m.line.events.find(e => /initiative|emotion_(resolved|missed)/.test(e)) + ')' : ''}`;
const rows = S.map(sc => {
  const d = new DemoDialog(demo); d.start();
  for (const p of sc.prefix || []) d.handle(p);
  const fired = [];
  for (const u of sc.say) { const m = d.handle(u); if (m) fired.push(m); }
  const ok = fired.length === sc.expect.length && sc.expect.every((e, i) => fired[i].line.step === e.step && (!e.event || (fired[i].line.events || []).includes(e.event)));
  return { ...sc, ok, got: fired.map(fmt).join(', ') || 'no reply', want: sc.expect.map(e => e.step + (e.event ? ` (${e.event})` : '')).join(', ') || 'no reply' };
});
const cats = [...new Set(S.map(s => s.cat))];
const L = ['# Turn-taking benchmark (live demo matcher)', '',
  `${rows.length} scenarios; right = exactly the expected replies fire, in order. Interruptions (talking while Emma speaks) are not testable offline and not supported: the mic is muted while she talks.`, '',
  '| Behaviour | Right | Share |', '|---|---|---|'];
for (const c of cats) { const x = rows.filter(r => r.cat === c), k = x.filter(r => r.ok).length; L.push(`| ${c} | ${k} of ${x.length} | ${Math.round(100 * k / x.length)}% |`); }
const k = rows.filter(r => r.ok).length; L.push(`| **all** | **${k} of ${rows.length}** | **${Math.round(100 * k / rows.length)}%** |`, '| interruption (barge-in) | not supported | |');
L.push('', '## Not right', '', '| Behaviour | Student said | Expected | Emma answered |', '|---|---|---|---|');
for (const r of rows.filter(r => !r.ok)) L.push(`| ${r.cat} | ${r.say.join(' [pause] ')} | ${r.want} | ${r.got} |`);
writeFileSync(outFile, L.join('\n') + '\n');
console.log(L.slice(4).join('\n'));
