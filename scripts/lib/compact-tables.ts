import { createDeriver, type Tables } from '../../src/derive'

/** Remove entries whose runtime fallback returns exactly the same component code. */
export function compactTables(t:Tables) {
  const engine=createDeriver(t)
  const ends=(code:string,n:number)=>code.length<=n?code:code.slice(0,n-1)+code.at(-1)
  for (const [field,n] of [['cjHead',2],['cjBody',3]] as const) {
    for (const [ch,code] of Object.entries(t[field])) {
      if (!t.cj[ch]) continue
      const base=engine.componentCode('cj5',ch)
      if (base && code===ends(base,n)) delete t[field][ch]
    }
  }
  for (const field of ['asL','asR'] as const) for (const [ch,code] of Object.entries(t[field])) {
    if (code===t.as[ch]) delete t[field][ch]
  }
  for (const [key,code] of Object.entries(t.rootPos ?? {})) {
    const table=key.startsWith('array')?'array':'dayi'
    if (code===t[table]?.[key.slice(table.length+2)]) delete t.rootPos![key]
  }
  for (const ch of Object.keys(t.componentIds)) {
    if ([t.cj,t.wb,t.fc,t.as,t.st,t.zm,t.array,t.dayi].every(table=>table?.[ch])) {
      delete t.componentIds[ch]
      if (t.componentAlternatives) delete t.componentAlternatives[ch]
    }
  }
  return t
}
