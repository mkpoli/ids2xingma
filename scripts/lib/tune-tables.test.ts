import { expect, test } from 'bun:test'
import { createDeriver, type Tables } from '../../src/derive'
import { SHAPE_METHODS, type ShapeMethod } from '../../src/methods'
import { tuneTables } from './tune-tables'

const empty = (): Tables => ({ fcOuter: {}, fcInner: {}, componentIds: {}, cjHead: {}, cjBody: {}, stPos: {}, wbStructure: {}, wbLast: {}, wbRight: {},
  fc: {}, fcL: {}, fcR: {}, fcT: {}, fcB: {}, cj: {}, wb: {}, as: {}, asL: {}, asR: {}, st: {} })
const labelled = (method: ShapeMethod, entries: Record<string, string>) => {
  const labels = Object.fromEntries(SHAPE_METHODS.map(m => [m, new Map<string, string[]>()])) as Record<ShapeMethod, Map<string, string[]>>
  for (const [ch, code] of Object.entries(entries)) labels[method].set(ch, [code])
  return labels
}
const code = (t: Tables, method: ShapeMethod, ids: string) => createDeriver(t).deriveShapeCodes(ids).find(c => c.method === method)?.code

test('a wrong component value is corrected from complete compound codes', () => {
  const t = { ...empty(), array: { 甲: 'zz', 木: 'v', 口: ';', 日: 'k' } }
  tuneTables(t, [{ ch: '一', ids: '⿰甲木' }, { ch: '二', ids: '⿰甲口' }], labelled('array30', { 一: 'av', 二: 'a;' }))
  expect(code(t, 'array30', '⿰甲日')).toBe('ak')
})

test('a value that helps no compound leaves the tables unchanged', () => {
  const t = { ...empty(), array: { 甲: 'a', 木: 'v' } }
  tuneTables(t, [{ ch: '一', ids: '⿰甲木' }], labelled('array30', { 一: 'av' }))
  expect(t).toMatchObject({ tuned: { array30: {} } })
})

test('later extensions train the mainland stroke profile only', () => {
  const t = { ...empty(), st: { 甲: 'hh', 木: 'hspn', 口: 'szh' } }
  tuneTables(t, [{ ch: '一', ids: '⿰甲木' }, { ch: '\u{30001}', ids: '⿰甲口' }], labelled('stroke', { 一: 'hhhspn', '\u{30001}': 'pszh' }))
  const encode = (standard: 'taiwan' | 'mainland') => { const e = createDeriver(t, standard); return e.stroke({ op: '⿰', parts: ['甲', '木'] } as never) }
  expect([encode('taiwan'), encode('mainland')]).toEqual(['hhhspn', 'phspn'])
})

test('a value favoured only by the sampled rows is rejected', () => {
  const t = { ...empty(), array: { 甲: 'a', 木: 'v' } }
  const examples = Array.from({ length: 600 }, (_, i) => ({ ch: String.fromCodePoint(0x4E00 + i), ids: '⿰甲木' }))
  const codes = Object.fromEntries(examples.map(({ ch }, i) => [ch, i % 2 === 0 && i < 320 ? 'bv' : 'av']))
  tuneTables(t, examples, labelled('array30', codes))
  expect(code(t, 'array30', '⿰甲木')).toBe('av')
})

test('tuned values apply by position in Ashide and through radical forms', () => {
  const t = { ...empty(), as: { 甲: 'ア', 木: 'キ' }, asL: { 甲: 'ア' }, cj: { 儿: 'lu', 木: 'd' }, tuned: { ashide: { '⿰0甲': 'イ' }, cj5: { 儿: 'hu' } } }
  expect(code(t, 'ashide', '⿰甲木')).toBe('イキ')
  const three = { ...t, tuned: { ashide: { '⿳2甲': 'ウ', '⿱1甲': 'エ' } } }
  expect(code(three, 'ashide', '⿳木木甲')).toBe('キキウ')
  expect(code(t, 'cj5', '⿰⼉木')).toBe(code(t, 'cj5', '⿰儿木'))
})

test('both deriver standards offer the other as a stroke candidate', () => {
  const t = { ...empty(), st: { 甲: 'hh', 木: 'hspn' }, mainland: { stroke: { 甲: 'p' }, cues: '' } }
  for (const standard of ['taiwan', 'mainland'] as const) {
    expect(createDeriver(t, standard).deriveShapeCodeCandidates('⿰甲木').stroke.sort()).toEqual(['111234', '31234'])
  }
})
