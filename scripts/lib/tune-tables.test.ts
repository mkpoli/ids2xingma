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
