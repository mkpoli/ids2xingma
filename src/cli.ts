#!/usr/bin/env bun
import { deriveShapeCodes, SHAPE_METHODS } from './index'

const args = process.argv.slice(2)
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log('Usage: ids2xingma <ids-or-char> [...] [--json]')
  console.log(`Methods: ${SHAPE_METHODS.join(', ')}`)
  process.exit(0)
}

const asJson = args.includes('--json')
const inputs = args.filter(a => a !== '--json')

if (asJson) {
  const out = inputs.map(input => ({
    input,
    codes: Object.fromEntries(deriveShapeCodes(input).map(c => [c.method, c.code])),
  }))
  console.log(JSON.stringify(out, null, 2))
} else {
  for (const input of inputs) {
    const codes = deriveShapeCodes(input)
    const line = codes.map(c => `${c.method}:${c.code}`).join('  ')
    console.log(`${input}\t${line || '(none)'}`)
  }
}
