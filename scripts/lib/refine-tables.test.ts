import { expect, test } from 'bun:test'
import { parse } from 'ids-input'
import { refineTables } from './refine-tables'
import { createDeriver, type Tables } from '../../src/derive'
import { SHAPE_METHODS, type ShapeMethod } from '../../src/methods'
import rawTables from '../../src/data/shape-tables.json'
import { unpackTables, type PackedTables } from '../../src/tables'
const tables = { ...unpackTables(rawTables as PackedTables), tuned: {} }

test('corner alternatives are scored as complete codes', () => {
  // Synthetic codes exercise joint selection; neither marginal winner is valid.
  const t:Tables={...tables,fc:{甲:'1499',木:'3200',水:'3200',火:'3200',土:'3200'},
    componentIds:{},componentAlternatives:{},fcOuter:{},fcInner:{},corners:{}}
  const labels=Object.fromEntries(SHAPE_METHODS.map(m=>[m,new Map<string,string[]>()])) as Record<ShapeMethod,Map<string,string[]>>
  const examples=[... '木水火土'].map((leaf,i)=>({ch:String(i),ids:'⿺甲'+leaf}))
  for (const {ch} of examples) labels['4c'].set(ch,['1200','3400'])
  refineTables(t,examples,labels)
  const engine=createDeriver(t)
  for (const {ids} of examples) expect(['1200','3400']).toContain(engine.componentCode('4c',idsToTree(ids)) ?? '')
})
function idsToTree(ids:string) { return parse(ids).tree! }
