// Draw the README figures from the shipped deriver and the README accuracy table.
// Usage: CHROME=<chrome or chrome-headless-shell> bun scripts/render-figures.ts
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { deriveShapeCodes, SHAPE_METHODS, type ShapeMethod } from '../src/index'

const chrome = process.env.CHROME
if (!chrome) throw new Error('Set CHROME to a Chrome or chrome-headless-shell executable')
const root = resolve(import.meta.dirname, '..'), out = join(root, 'docs/images')
const NAMES: Record<ShapeMethod, [string, string]> = {
  cj5: ['倉頡五代', 'Cangjie 5'], wb86: ['五笔86', 'Wubi 86'], '4c': ['四角號碼', 'Four-Corner'], ashide: ['葦手', 'Ashide'],
  stroke: ['五筆畫', 'Five-Stroke'], zm: ['郑码', 'Zhengma'], array30: ['行列30', 'Array 30'], dayi4: ['大易四碼', 'Dayi 4'],
}

// Which part of 清 supplies each key: a = 氵, b = 青, x = Wubi's identification key.
const SHARES: Record<ShapeMethod, [string, string]> = {
  cj5: ['eqmb', 'abbb'], wb86: ['igeg', 'abbx'], '4c': ['3512', 'abab'], ashide: ['シキヘタ', 'abbb'],
  stroke: ['44411213511', 'aaabbbbbbbb'], zm: ['vcq', 'abb'], array30: ['cru', 'abb'], dayi4: ['xfj', 'abb'],
}
const codes = Object.fromEntries(deriveShapeCodes('⿰氵青').map(c => [c.method, c.code]))
for (const method of SHAPE_METHODS) {
  if (codes[method] !== SHARES[method][0]) throw new Error(`Update SHARES.${method}: the deriver now gives ${codes[method]}`)
}
const keys = ([code, shares]: [string, string]) => [...code].map((key, i) => `<b class="${shares[i]}">${key}</b>`).join('')
const composition = `<main class="composition">
  <section class="ids"><div class="glyph">清</div><div class="parts"><b class="op">⿰</b><b class="a">氵</b><b class="b">青</b></div></section>
  <section class="codes">${SHAPE_METHODS.map(m => `<div><span>${NAMES[m][0]}<small>${NAMES[m][1]}</small></span><code>${keys(SHARES[m])}</code></div>`).join('')}</section>
</main>`

const rows = [...readFileSync(join(root, 'README.md'), 'utf8').matchAll(/^\| `(\w+)` \| [\d,]+ \| ([\d.]+)% \| \d+ \| ([\d.]+)% \|/gm)]
  .map(([, method, top1, top3]) => ({ method: method as ShapeMethod, top1: Number(top1), top3: Number(top3) }))
if (rows.length !== SHAPE_METHODS.length) throw new Error('README accuracy table is incomplete')
const accuracy = `<main class="accuracy">
  <header><h1>Held-out accuracy</h1><p><i class="top1"></i>First candidate<i class="top3"></i>Within first three</p></header>
  ${rows.map(r => `<div class="row"><span>${NAMES[r.method][1]}</span><div class="track"><i class="top3" style="width:${r.top3}%"></i><i class="top1" style="width:${r.top1}%"></i></div><strong>${r.top1.toFixed(1)}%${r.top3 - r.top1 >= 1 ? `<small>${r.top3.toFixed(1)}%</small>` : ''}</strong></div>`).join('')}
  <footer><span></span><div>${[0, 25, 50, 75, 100].map(v => `<em style="left:${v}%">${v}%</em>`).join('')}</div><span></span></footer>
</main>`

const css = `
*{box-sizing:border-box;margin:0}
:root{--bg:#fff;--ink:#191919;--soft:#5f5f5f;--line:#dedede;--a:#b3470b;--a-bg:#fdeadd;--b:#1a63b8;--bar:#257de0;--bar-soft:#a9cdf6;--track:#f1f1f1}
:root.dark{--bg:#0d1117;--ink:#f0f0f0;--soft:#a3a9b1;--line:#30363d;--a:#ffa46b;--a-bg:#45260f;--b:#7db8ff;--bar:#338ced;--bar-soft:#1f4c7c;--track:#1b212a}
body{background:var(--bg);color:var(--ink);font-family:"BIZ UDPGothic","Hiragino Kaku Gothic ProN","Source Han Sans JP",sans-serif}
b,i,em{font-style:normal;font-weight:400}
.composition{display:grid;grid-template-columns:250px 1fr;gap:44px;padding:32px 36px;align-items:center;width:920px;height:380px}
.glyph,.parts{font-family:"Hiragino Mincho ProN","BIZ UDMincho",serif}
.ids{text-align:center}.glyph{font-size:176px;line-height:1.1}
.parts{display:flex;justify-content:center;gap:10px;font-size:40px;line-height:1.5;margin-top:14px}
.parts b{padding:0 8px;border-radius:6px}.parts .op{color:var(--soft);font-family:"Source Han Sans JP","Jigmo",sans-serif}
.a{color:var(--a);background:var(--a-bg)}.b{color:var(--b)}.x{color:var(--soft)}
.codes{display:grid;grid-template-columns:1fr}
.codes div{display:grid;grid-template-columns:240px 1fr;align-items:center;height:39px;border-top:1px solid var(--line)}
.codes div:first-child{border-top:0}
.codes span{font-size:17px}.codes small{color:var(--soft);font-size:14px;margin-left:10px}
code{font:25px/30px "BIZ UDGothic",monospace;letter-spacing:.06em}
code b{display:inline-block;padding:0 1px 0 3px}
.accuracy{width:920px;height:420px;padding:28px 36px}
.accuracy header{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}
h1{font-size:20px;font-weight:700}
header p{font-size:14px;color:var(--soft);display:flex;align-items:center}header i{width:12px;height:12px;border-radius:3px;margin:0 7px 0 20px}
i.top1{background:var(--bar)}i.top3{background:var(--bar-soft)}
.row,footer{display:grid;grid-template-columns:110px 1fr 118px;gap:16px;align-items:center}
.row{height:37px;font-size:16px}.track{height:18px;background:var(--track);position:relative}
.track i{position:absolute;inset:0 auto 0 0;border-radius:0 4px 4px 0}
.track .top1{box-shadow:2px 0 0 var(--bg)}
strong{font-weight:700;font-variant-numeric:tabular-nums}strong small{font-weight:400;font-size:14px;color:var(--soft);margin-left:8px}
footer{margin-top:6px;height:18px}footer div{position:relative;height:18px}footer em{position:absolute;transform:translateX(-50%);font-size:13px;color:var(--soft)}
`
const work = mkdtempSync(join(tmpdir(), 'figures-'))
try {
  for (const [name, body, size] of [['composition', composition, '920,380'], ['accuracy', accuracy, '920,420']] as const) {
    for (const theme of ['light', 'dark']) {
      const page = join(work, `${name}-${theme}.html`)
      writeFileSync(page, `<!doctype html><html lang="zh-Hant" class="${theme}"><meta charset="utf-8"><style>${css}</style>${body}`)
      const run = Bun.spawnSync([chrome, '--headless', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${size}`,
        '--virtual-time-budget=3000', `--screenshot=${join(out, `${name}-${theme}.png`)}`, `file://${page}`])
      if (run.exitCode !== 0) throw new Error(run.stderr.toString())
    }
  }
} finally { rmSync(work, { recursive: true, force: true }) }
