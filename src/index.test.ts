import { describe, expect, test } from 'bun:test'
import { deriveShapeCodes, resolveShapeCodes, parseShapeQuery } from './index'

describe('ids2xingma', () => {
  test('derives all five shape codes from IDS', () => {
    const codes = Object.fromEntries(deriveShapeCodes('⿰氵青').map(c => [c.method, c.code]))
    expect(codes.cj5).toBe('eqmb')
    expect(codes.wb86).toBe('igeg')
    expect(codes['4c']).toBe('3512')
    expect(codes.stroke).toBe('44411213511')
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
  })
})
