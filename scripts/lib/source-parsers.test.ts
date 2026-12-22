import { describe, expect, test } from 'bun:test'
import { parseArray30, parseRime, parseU18, parseZhengma } from './source-parsers'

describe('shape source parsers', () => {
  test('U18 keeps all alternatives, supplementary characters, and source ordering', () => {
    const result = parseU18('\uFEFF字\tabc de abc\r\n𰀀\tz\r\n字\tfg\r\n詞語\tab\n# comment\n坏\t12 abcdef')
    expect([...result]).toEqual([['字', ['abc', 'de', 'fg']], ['𰀀', ['z']]])
    expect(parseU18('字\tzz ay', /^[a-y]{1,4}$/).get('字')).toEqual(['ay'])
  })

  test('Rime only reads the body and preserves method punctuation and digits', () => {
    const result = parseRime('字\tbad\n---\nname: test\n...\n力\t,\n金\t0\n口\t;\n字\tab\n字\tab\n詞語\tab\n字\tABCDE\n# comment', /^[a-z0-9;,./]{1,4}$/g)
    expect([...result]).toEqual([['力', [',']], ['金', ['0']], ['口', [';']], ['字', ['ab']]])
    expect(parseRime('字\tab', /^[a-z]+$/).size).toBe(0)
  })

  test('Zhengma stems are separate from accepted character labels', () => {
    const { codes, stems } = parseZhengma('...\n月\tq\t20\n月\t\t\tqv\n木\tfa\t10\tfa\n明\tkq\n明\tkqvv\n詞語\tcode\t\tstem')
    expect(codes.get('月')).toEqual(['q'])
    expect(stems.get('月')).toEqual(['qv'])
    expect(codes.get('明')).toEqual(['kq', 'kqvv'])
    expect(stems.get('木')).toEqual(['fa'])
    expect(codes.has('詞語')).toBe(false)
  })

  test('Array excludes shortcuts and removes only unambiguous selectors', () => {
    const { codes, stats } = parseArray30(`---
name: array30
...
# Begin of Array30 Special Code
清\tcr!
字\tab
# End of Array30 Special Code
# Begin of 1-key and 2-key characters
清\tcr@
# End of 1-key and 2-key characters
# Begin of CJK Unified Ideographs + Extension A
清\tcru
平\tai
扌\tooooi
字\tabcde
人\tk@
# Begin of CJK Unified Ideographs Extension B
𠀀\tabi
𠀁\tabcii
𠀂\tabc
`)
    expect([...codes]).toEqual([
      ['清', ['cru']], ['平', ['ai']], ['扌', ['oooo']],
      ['𠀀', ['ab']], ['𠀁', ['abci']], ['𠀂', ['abc']],
    ])
    expect(stats).toEqual({ acceptedRows: 6, strippedSelectors: 3, ambiguousTrailingI: 1, skippedShortOrSpecial: 4 })
    expect(codes.has('字')).toBe(false)
  })
})
