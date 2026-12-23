import { describe, expect, test } from 'bun:test'
import { deriveShapeCodeCandidates, deriveShapeCodes, resolveShapeCodes, parseShapeQuery, SHAPE_METHODS, normalizeShapeInput } from './index'
import { createDeriver, type Tables } from './derive'
import { compactZhengmaRoots, encodeZhengma } from './zhengma'
import rawTables from './data/shape-tables.json'
import { packTables, unpackTables, type PackedTables } from './tables'
const tables = { ...unpackTables(rawTables as PackedTables), tuned: {} }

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

  test('normalizes CJK Stroke leaves (U+31C0-U+31EF) to basic strokes', () => {
    const a = Object.fromEntries(deriveShapeCodes('⿰㇒木').map(c => [c.method, c.code]))
    const b = Object.fromEntries(deriveShapeCodes('⿰丿木').map(c => [c.method, c.code]))
    expect(a.zm).toBe(b.zm)
    expect(a.wb86).toBe(b.wb86)
    expect(a.stroke).toBe(b.stroke)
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

describe('candidate API and bounded component fallbacks', () => {
  test.each(['⿰木木','⿰氵青','⿴囗木','⿹戈木','⿻木木','⿰木','木','⿰'.repeat(300)+'木'.repeat(301)])('preserves primary ordering and candidate bounds', ids => {
    const primary=Object.fromEntries(deriveShapeCodes(ids).map(c=>[c.method,c.code]))
    for (const limit of [1,2,3,0,NaN,Infinity,100]) {
      const result=deriveShapeCodeCandidates(ids,limit)
      for (const method of SHAPE_METHODS) {
        expect(result[method][0]).toBe(primary[method])
        expect(new Set(result[method]).size).toBe(result[method].length)
        expect(result[method].length).toBeLessThanOrEqual(Number.isFinite(limit)?Math.max(1,Math.min(16,limit)):3)
      }
    }
  })
  test('offers alternative discriminator structure classes without changing primary', () => {
    expect(deriveShapeCodeCandidates('⿰木木').wb86).toEqual(['ssy','ssu','ssi'])
    expect(deriveShapeCodeCandidates('⿰木木',1).wb86).toEqual(['ssy'])
  })
  test('tries a resolvable alternate after a cyclic decomposition', () => {
    const engine=createDeriver({...tables,dayi:{木:'i'},rootPos:{},regional:{},frames:{},
      componentIds:{甲:'⿰乙木',乙:'⿰甲木'},componentAlternatives:{甲:['⿰木木']}})
    expect(engine.deriveShapeCodes('⿰甲木').find(c=>c.method==='dayi4')?.code).toBe('iii')
    const cyclic=createDeriver({...tables,dayi:{木:'i'},rootPos:{},regional:{},frames:{},
      componentIds:{甲:'⿰乙木',乙:'⿰甲木'},componentAlternatives:{}})
    expect(cyclic.deriveShapeCodes('⿰甲木').find(c=>c.method==='dayi4')).toBeUndefined()
  })
  test('preserves known positional components instead of expanding them', () => {
    const engine=createDeriver({...tables,as:{木:'ホ'},asL:{甲:'タ'},asR:{},regional:{},frames:{},
      componentIds:{甲:'⿰乙乙'},componentAlternatives:{}})
    expect(engine.deriveShapeCodes('⿰甲木').find(c=>c.method==='ashide')?.code).toBe('タホ')
  })
  test('frame opening and closing roots survive nested truncation', () => {
    const engine=createDeriver({...tables,array:{衣:'ylx',木:'v',口:';'},rootPos:{},regional:{},
      frames:{array30:{'⿴衣':{open:'y',close:'lx',take:64}}},componentIds:{},componentAlternatives:{}})
    const code=(ids:string)=>engine.deriveShapeCodes(ids).find(c=>c.method==='array30')?.code
    expect(code('⿴衣木')).toBe('yvlx')
    expect(code('⿰口⿴衣木')).toBe(';yvx')
  })
})

test('fallbacks respect scheme operators and normalize newly expanded leaves', () => {
  const engine=createDeriver({...tables,st:{木:'hspn'},stPos:{},array:{木:'v'},rootPos:{},
    regional:{array30:{朩:'木'}},componentIds:{甲:'⿻木木',乙:'⿰朩木'},
    componentAlternatives:{甲:['⿰木木']}})
  expect(engine.deriveShapeCodes('⿰甲木').find(c=>c.method==='stroke')?.code).toBe('123412341234')
  expect(engine.deriveShapeCodes('⿰乙木').find(c=>c.method==='array30')?.code).toBe('vvv')
})

test('atomic Wubi roots use root-character stroke keys, without discriminator alternatives', () => {
  const codes=deriveShapeCodeCandidates('⿻一丨')
  expect(codes.wb86[0]).toBe('fgh')
  expect(codes.wb86).not.toContain('fh')
  expect(codes.wb86).not.toContain('fj')
})

test('direct and expanded leaves receive one regional substitution', () => {
  const engine=createDeriver({...tables,array:{乙:'b',丙:'c',木:'v'},rootPos:{},
    regional:{array30:{甲:'乙',乙:'丙'}},componentIds:{丁:'⿰甲木'},componentAlternatives:{}})
  const code=(ids:string)=>engine.deriveShapeCodes(ids).find(c=>c.method==='array30')?.code
  expect(code('⿰甲木')).toBe('bv')
  expect(code('⿰丁木')).toBe('bvv')
})

test('stroke candidates cover both national standards', () => {
  const { stroke } = deriveShapeCodeCandidates('⿱艹青', 2)
  expect(stroke).toHaveLength(2)
  expect(stroke.map(code => code.slice(0, -8)).sort()).toEqual(['122', '2112'])
})

test('packed tables round-trip', () => {
  const full = unpackTables(rawTables as PackedTables)
  expect(packTables(full)).toEqual(rawTables as PackedTables)
  expect(unpackTables(packTables(full))).toEqual(full)
})

test('components absent from every encoded character still resolve', () => {
  for (const ids of ['⿰魚粵', '⿺乞怜', '⿱淚水', '⿸疒烙']) expect(deriveShapeCodes(ids).map(c => c.method).sort()).toEqual([...SHAPE_METHODS].sort())
})

test('listed rare components resolve', () => {
  for (const ids of ['⿰公𫮈', '⿱𥹱酒', '⿱䘏虫', '⿰扌𠩂']) expect(deriveShapeCodes(ids).length).toBeGreaterThan(0)
})
