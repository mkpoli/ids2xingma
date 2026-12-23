// Offline evaluation: every labelled target is counted, including missing predictions.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, basename } from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { idsMap, testSet, trainSet, heldOutLabels, sourceFiles, fcMap, cjMap, wbMap, ashideMap, strokeMap, zmMap, arrayMap, dayiMap } from './lib/shape-sources'
import { readComponentSources, componentHoldoutAliases } from './lib/component-sources'
import { unpackTables } from '../src/tables'
import { SHAPE_METHODS, type ShapeMethod } from '../src/methods'

const args = process.argv.slice(2)
const option = (name: string) => args.includes(name) ? args[args.indexOf(name) + 1] : undefined
const baseline = option('--baseline')
let temporary: string | undefined
try {
  let modulePath = resolve(import.meta.dirname, '../src/derive.ts')
  if (baseline) {
    temporary = mkdtempSync(resolve(import.meta.dirname, '.benchmark-'))
    const fromGit = (file: string) => execFileSync('git', ['show', `${baseline}:${file}`], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
    modulePath = resolve(temporary, 'derive.ts')
    // The historical builder must use its own runtime during table inference.
    writeFileSync(resolve(temporary,'tables.json'),fromGit('src/data/shape-tables.json'))
    writeFileSync(modulePath, fromGit('src/derive.ts')
      .replace("'./data/shape-tables.json'", "'./tables.json'")
      .replace("'./methods'", "'../../src/methods'").replace("'./zhengma'", "'../../src/zhengma'").replace("'./tables'", "'../../src/tables'"))
    const originalBuilder = fromGit('scripts/build-tables.ts')
      .replaceAll("'./lib/", "'../lib/").replaceAll("'../src/", "'../../src/")
      .replace("'../../src/derive'", "'./derive'")
    const builder = resolve(temporary, 'build.ts')
    writeFileSync(builder, originalBuilder)
    execFileSync(process.execPath, [builder, '--output', resolve(temporary, 'tables.json')], { stdio: 'pipe' })
  }
  const imported = await import(pathToFileURL(modulePath).href) as typeof import('../src/derive')
  const tablePath = option('--tables') ?? (temporary ? resolve(temporary,'tables.json') : resolve(import.meta.dirname,'../src/data/shape-tables.json'))
  const tables = JSON.parse(readFileSync(tablePath,'utf8'))
  if (tables.trainingMode === 'production') throw new Error('Benchmark requires holdout tables; rebuild with --holdout or pass --tables')
  const engine = option('--tables') ? imported.createDeriver(unpackTables(tables)) : imported
  const deriveShapeCodes = engine.deriveShapeCodes
  const k = Number(option('--top-k') ?? 3)
  if (!Number.isInteger(k) || k < 1 || k > 16) throw new Error('--top-k must be an integer from 1 to 16')
  const maps: Record<ShapeMethod, Map<string, string[]>> = { cj5: cjMap, wb86: wbMap, '4c': fcMap, ashide: ashideMap,
    stroke: new Map([...strokeMap].map(([ch, code]) => [ch, [code.replace(/[hspnz]/g, c => String('hspnz'.indexOf(c) + 1)).slice(0, 32)]])),
    zm: zmMap, array30: arrayMap, dayi4: dayiMap }
  const rows = Object.fromEntries(SHAPE_METHODS.map(m => [m, { total: 0, covered: 0, exact: 0, missing: 0, accuracy: 0, topKExact: 0, topKRecall: 0, candidates: 0, averageCandidates: 0 }]))
  const errors: unknown[] = []
  const split = args.includes('--train') ? trainSet : testSet
  for (const ch of split) {
    const ids = idsMap.get(ch)!
    const got = Object.fromEntries(deriveShapeCodes(ids).map(c => [c.method, c.code]))
    const candidates = 'deriveShapeCodeCandidates' in engine ? engine.deriveShapeCodeCandidates(ids,k) : Object.fromEntries(Object.entries(got).map(([m,c])=>[m,[c]]))
    for (const method of SHAPE_METHODS) {
      const truth = maps[method].get(ch)
      if (!truth?.length) continue
      const row = rows[method]; row.total++
      const choices = candidates[method] ?? []
      if (choices[0] !== got[method]) throw new Error(`Primary candidate mismatch for ${method}`)
      row.candidates += choices.length
      if (choices.some((code: string)=>truth.includes(code))) row.topKExact++
      const code = got[method]
      if (code) row.covered++; else row.missing++
      if (truth.includes(code)) row.exact++
      else if (args.includes('--errors')) errors.push({method, ch, ids, got: code ?? null, truth})
    }
  }
  for (const row of Object.values(rows)) {
    row.accuracy = row.total ? row.exact / row.total * 100 : 0
    row.topKRecall = row.total ? row.topKExact / row.total * 100 : 0
    row.averageCandidates = row.total ? row.candidates / row.total : 0
  }
  const supplementalExclusions = tables.componentAlternatives ? componentHoldoutAliases(readComponentSources()).size - heldOutLabels.size : 0
  const sources = Object.fromEntries([...sourceFiles].sort().map(path => [basename(path), createHash('sha256').update(readFileSync(path)).digest('hex')]))
  const selectedIds = new Set([...testSet].map(ch => idsMap.get(ch)!))
  const excludedAliases = [...heldOutLabels].filter(ch => !testSet.has(ch) && selectedIds.has(idsMap.get(ch)!)).length
  const result = { baseline: baseline ?? null, split: args.includes('--train') ? 'train' : process.env.SHAPE_VALIDATION ? 'validation' : 'test',
    train: trainSet.size, test: testSet.size, excludedAliases,
    excludedOtherHoldout: heldOutLabels.size - testSet.size - excludedAliases,
    supplementalExclusions, topK: k, tableBytes: Buffer.byteLength(JSON.stringify(tables)), tableSha256: createHash('sha256').update(JSON.stringify(tables)).digest('hex'), rows, sources, ...(args.includes('--errors') ? {errors} : {}) }
  const json = JSON.stringify(result, null, 2) + '\n'
  const output = option('--output')
  if (output) writeFileSync(output, json); else console.log(json)
} finally {
  if (temporary) rmSync(temporary, { recursive: true, force: true })
}
