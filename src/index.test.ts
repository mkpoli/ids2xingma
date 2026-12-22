import { describe, expect, test } from 'bun:test'
import { deriveShapeCodes, resolveShapeCodes, parseShapeQuery, SHAPE_METHODS, normalizeShapeInput } from './index'
import { createDeriver, type Tables } from './derive'
import { compactZhengmaRoots, encodeZhengma } from './zhengma'
import tables from './data/shape-tables.json'

describe('ids2xingma', () => {
  test('derives all eight methods from IDS', () => {
    const codes = Object.fromEntries(deriveShapeCodes('⿰木木').map(c => [c.method, c.code]))
    expect(codes).toEqual({ cj5: 'dd', wb86: 'ssy', '4c': '4499', ashide: 'ホホ',
      stroke: '12341234', zm: 'ffvv', array30: 'vv', dayi4: 'ii' })
    expect(Object.keys(codes).sort()).toEqual([...SHAPE_METHODS].sort())
  })

  test('derives positional components', () => {
    const codes = Object.fromEntries(deriveShapeCodes('⿰氵青').map(c => [c.method, c.code]))
    expect(codes.cj5).toBe('eqmb')
    expect(codes.wb86).toBe('igeg')
    expect(codes['4c']).toBe('3512')
    expect(codes.stroke).toBe('44411213511')
    expect(codes.zm).toBe('vcq')
    expect(codes.array30).toBe('cru')
    expect(codes.dayi4).toBe('xfj')
    expect(codes.ashide).toBeTruthy()
  })

  test('derives codes for unencoded compounds', () => {
    const codes = Object.fromEntries(deriveShapeCodes('⿰氵⿰木木').map(c => [c.method, c.code]))
    expect(codes.cj5).toBe('edd')
    expect(codes.wb86).toBe('issy')
    expect(codes['4c']).toBe('3419')
  })

  test('merges manual overrides per method', () => {
    const merged = resolveShapeCodes(['⿰氵青'], [{ method: 'cj5', code: 'zzzz' }])
    expect(merged.find(c => c.method === 'cj5')).toEqual({ method: 'cj5', code: 'zzzz', manual: true })
    expect(merged.find(c => c.method === 'wb86')).toEqual({ method: 'wb86', code: 'igeg', manual: false })
  })

  test('parses method-prefixed queries', () => {
    expect(parseShapeQuery('cj:eqmb')).toEqual({ method: 'cj5', code: 'eqmb' })
    expect(parseShapeQuery('wb:igeg')).toEqual({ method: 'wb86', code: 'igeg' })
    expect(parseShapeQuery('4c:3512')).toEqual({ method: '4c', code: '3512' })
    expect(parseShapeQuery('as:ほほ')).toEqual({ method: 'ashide', code: 'ホホ' })
    expect(parseShapeQuery('stroke:hspnz')).toEqual({ method: 'stroke', code: '12345' })
    expect(parseShapeQuery('zm:VCQ')).toEqual({ method: 'zm', code: 'vcq' })
    expect(parseShapeQuery('array:Ａ；／')).toEqual({ method: 'array30', code: 'a;/' })
    expect(parseShapeQuery('dy:U/30')).toEqual({ method: 'dayi4', code: 'u/30' })
    expect(normalizeShapeInput('array30', 'a1')).toBe('')
    expect(normalizeShapeInput('dayi4', 'abcde')).toBe('')
    expect(normalizeShapeInput('zm', 'abcde')).toBe('')
  })

  test('rejects incomplete and excessive IDS', () => {
    expect(deriveShapeCodes('⿰木')).toEqual([])
    expect(deriveShapeCodes('⿰'.repeat(300) + '木'.repeat(301))).toEqual([])
  })

  test('Wubi preserves positional roots and lower enclosure ordering', () => {
    const engine = createDeriver({ ...tables, wb: { 木: 's', 凵: 'b', 糸: 'xi' },
      wbRight: {}, wbPos: { '⿰0糸': 'x' }, componentIds: {}, st: { 木: 'hspn', 凵: 'zs' },
      wbLast: {}, wbStructure: {} } as Tables)
    const wb = (ids: string) => engine.deriveShapeCodes(ids).find(c => c.method === 'wb86')?.code
    expect(wb('⿰糸木')).toBe('xsy')
    expect(wb('⿶凵木')).toBe('sbk')
  })
})

describe('Zhengma root composition', () => {
  test.each([
    [['f'], 'fa'], [['zm'], 'zm'], [['kib'], 'kib'],
    [['f', 'f'], 'ffvv'], [['zm', 'mc'], 'zmmc'],
    [['v', 'c', 'q'], 'vcq'], [['n', 'y', 'bi'], 'nybi'],
    [['bm', 'ya', 'mo'], 'bmym'], [['kib', 'j', 'f'], 'kibf'],
    [['d', 's', 'zz', 'ed'], 'dsze'],
    [['su', 'f', 'j', 'pd'], 'sujp'],
    [['d', 's', 'f', 'zz', 'ed'], 'dsze'],
  ] as [string[], string][])('encodes roots %j as %s', (roots, code) => {
    expect(encodeZhengma(roots)).toBe(code)
  })

  test('nested compaction preserves penultimate roots across every boundary', () => {
    for (const first of ['a', 'ab', 'abc']) {
      const roots = [first, 'de', 'f', 'gh', 'i', 'jk', 'l']
      for (let split = 1; split < roots.length; split++) {
        const joined = [...compactZhengmaRoots(roots.slice(0, split)), ...compactZhengmaRoots(roots.slice(split))]
        expect(encodeZhengma(joined)).toBe(encodeZhengma(roots))
      }
    }
  })

  test('nested IDS retains root boundaries and outside-first enclosure order', () => {
    const engine = createDeriver({ ...tables, zm: { 木: 'f', 女: 'zm', 生: 'mc', 辶: 'w', 首: 'ud n l' }, componentIds: {} })
    const zm = (ids: string) => engine.deriveShapeCodes(ids).find(c => c.method === 'zm')?.code
    expect(zm('⿰女⿱木生')).toBe('zmfm')
    expect(zm('⿺辶首')).toBe('wunl')
    expect(zm('⿰木水')).toBeUndefined()
  })
})
