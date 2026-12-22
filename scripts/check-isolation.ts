// Offline integration check: poisoned held-out labels must not change a strict
// holdout rebuild. Production tables are also checked against a clean rebuild.
import { strict as assert } from 'node:assert'
import { buildTables } from './build-tables'
import { heldOutLabels, trainSet, fcMap, cjMap, wbMap, wbFull, ashideMap, strokeMap, zmMap, zmStems, arrayMap, dayiMap } from './lib/shape-sources'
import tables from '../src/data/shape-tables.json'
import { componentHoldoutAliases, readComponentSources } from './lib/component-sources'

// Production is rebuilt against the unmodified sources first. The poisoning
// assertion always compares independent strict-holdout builds, including aliases
// introduced by supplemental IDS sources; production labels never enter that path.
const production = (tables as {trainingMode?:string}).trainingMode === 'production'
if (production) assert.deepEqual(buildTables({production:true}), tables)
const reference = production ? buildTables() : tables
const excluded = componentHoldoutAliases(readComponentSources())

for (const ch of heldOutLabels) {
  assert(!trainSet.has(ch), 'Held-out character leaked into training targets')
}
for (const ch of excluded) {
  for (const map of [fcMap, cjMap, wbMap, ashideMap, zmMap, zmStems, arrayMap, dayiMap]) map.set(ch, ['poison'])
  wbFull.set(ch, 'poison')
  strokeMap.set(ch, 'poison')
}
assert.deepEqual(buildTables(), reference)
console.log(`Label isolation passed: ${excluded.size} held-out characters and aliases, all eight methods and phrase stems.`)
