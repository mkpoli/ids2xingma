// Label-free fallback decompositions. CHISE alone defines the benchmark split.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import { gunzipSync } from 'node:zlib'
import { isNode, parse, type Part } from 'ids-input'
import { sourceFiles, idsMap, heldOutLabels } from './shape-sources'

export function readComponentSources() {
  const alternatives = new Map<string, string[]>()
  const dir = process.env.SHAPE_IDS_DIR ?? resolve(homedir(), 'projects/Philology/ids-input/data')
  function add(ch: string, ids: string) {
    if ([...ch].length !== 1 || ids === ch || ids.length > 256 || /[&?？〾↔↷]/u.test(ids)) return
    const p = parse(ids)
    const supported = (n: Part): boolean => typeof n === 'string'
      ? [...n].length === 1 && n !== ch && !/[\uE000-\uF8FF\u{F0000}-\u{10FFFF}]/u.test(n)
      : isNode(n) && '⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻'.includes(n.op) && n.parts.every(supported)
    if (p.problem || !isNode(p.tree) || !supported(p.tree)) return
    const list = alternatives.get(ch) ?? []
    if (!list.includes(ids)) list.push(ids)
    alternatives.set(ch, list)
  }
  const babel = resolve(dir, 'babelstone-ids.tsv.gz')
  if (existsSync(babel)) {
    sourceFiles.add(babel)
    for (const line of gunzipSync(readFileSync(babel)).toString('utf8').split('\n')) {
      if (line.startsWith('#')) continue
      const [ch, seq] = line.split('\t')
      if (!seq) continue
      for (const variant of seq.split(' ')) add(ch, variant.replace(/\([A-Z]+\)$/u, ''))
    }
  }
  const corpus = resolve(dir, 'ids-corpus.json.gz')
  if (existsSync(corpus)) {
    sourceFiles.add(corpus)
    const data = JSON.parse(gunzipSync(readFileSync(corpus)).toString('utf8'))
    const columns: string[] = data.descriptions.columns
    for (const row of data.descriptions.rows) {
      const subject: string = row[columns.indexOf('subject')]
      if (!/^ucs:[0-9A-F]+$/i.test(subject) || row[columns.indexOf('status')] !== 'ready') continue
      add(String.fromCodePoint(parseInt(subject.slice(4), 16)), row[columns.indexOf('text')])
    }
  }
  return alternatives
}

/** Exclude supplemental same-description aliases without changing CHISE split membership. */
export function componentHoldoutAliases(alternatives: Map<string,string[]>) {
  const descriptions=new Set<string>()
  for (const ch of heldOutLabels) {
    const ids=idsMap.get(ch)
    if (ids) descriptions.add(ids)
    for (const seq of alternatives.get(ch) ?? []) descriptions.add(seq)
  }
  const excluded=new Set(heldOutLabels)
  for (const [ch,seq] of idsMap) if (descriptions.has(seq)) excluded.add(ch)
  for (const [ch,seqs] of alternatives) if (seqs.some(seq=>descriptions.has(seq))) excluded.add(ch)
  return excluded
}
