// Offline integration check: rebuilding with poisoned test labels must reproduce
// the shipped tables exactly. Run after bun scripts/build-tables.ts.
import { strict as assert } from 'node:assert'
import { buildTables } from './build-tables'
import { heldOutLabels, trainSet, fcMap, cjMap, wbMap, wbFull, ashideMap, strokeMap, zmMap, zmStems, arrayMap, dayiMap } from './lib/shape-sources'
import tables from '../src/data/shape-tables.json'

for (const ch of heldOutLabels) {
  assert(!trainSet.has(ch), 'Held-out character leaked into training targets')
  for (const map of [fcMap, cjMap, wbMap, ashideMap, zmMap, zmStems, arrayMap, dayiMap]) map.set(ch, ['poison'])
  wbFull.set(ch, 'poison')
  strokeMap.set(ch, 'poison')
}
assert.deepEqual(buildTables(), tables)
console.log(`Label isolation passed: ${heldOutLabels.size} held-out characters and aliases, all eight methods and phrase stems.`)
