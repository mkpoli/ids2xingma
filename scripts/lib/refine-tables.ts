import { isNode, parse, type Part } from 'ids-input'
import { createDeriver, type Tables, type FrameRule } from '../../src/derive'
import { SHAPE_METHODS, type ShapeMethod } from '../../src/methods'
import { encodeZhengma } from '../../src/zhengma'

type Labels = Record<ShapeMethod, Map<string, string[]>>
const ends = (s: string, n: number) => s.length <= n ? s : s.slice(0,n-1)+s.at(-1)
const keys = ['gfd','hjk','tre','yui','nbv']

/** All examples are supplied by the filtered training pool, never evaluation labels. */
export function refineTables(t: Tables, examples: {ids: string; ch: string}[], labels: Labels) {
  const parsed = examples.flatMap(e => {
    const p = parse(e.ids)
    return !p.problem && isNode(p.tree) ? [{...e,node:p.tree}] : []
  })
  // Glyph variants are normalized per scheme only after complete training
  // compounds demonstrate a consistent gain. Simplified/traditional roots stay distinct.
  t.regional = {}
  const groups = ['⺇几','⺼月','⺝月','朩木','戶户','⺾艹','⺿艹','⻌辶','⻍辶','⻎辶','⺮竹','⻖阝','⻏阝','𠄠二']
  for (const method of SHAPE_METHODS) {
    const aliases:Record<string,string>={}
    for (const group of groups) {
      const [a,b]=[...group]
      for (const [from,to] of [[a,b],[b,a]]) {
        const cases=parsed.filter(e=>e.ids.includes(from) && labels[method].has(e.ch))
        if (cases.length<4) continue
        const engine=createDeriver(t)
        let before=0,after=0
        for (const e of cases) {
          const truth=labels[method].get(e.ch)!
          const normalize=(code:string|undefined)=>method==='stroke'?code?.replace(/[1-5]/g,c=>'hspnz'[Number(c)-1]):code
          const old=normalize(engine.deriveShapeCodes(e.ids).find(c=>c.method===method)?.code)
          const next=normalize(engine.deriveShapeCodes(e.ids.replaceAll(from,to)).find(c=>c.method===method)?.code)
          if (truth.includes(old!)) before++
          if (truth.includes(next!)) after++
        }
        if (after>=before+3 && after/cases.length>=0.8) aliases[from]=to
      }
    }
    t.regional[method]=aliases
  }
  // Positional roots distinguish terminal Array padding from internal roots.
  t.rootPos = {}
  for (const [method,table] of [['array30','array'],['dayi4','dayi']] as const) {
    for (let pass=0;pass<2;pass++) {
      const engine = createDeriver(t), votes = new Map<string,Map<string,number>>()
      for (const {ch,node} of parsed) {
        if (!'⿰⿱'.includes(node.op) || node.parts.length !== 2) continue
        const truth = labels[method].get(ch)
        if (!truth) continue
        const codes = node.parts.map(p => engine.componentCode(method,p))
        for (let i=0;i<2;i++) {
          const part = node.parts[i], neighbour = codes[1-i]
          if (typeof part !== 'string' || !neighbour) continue
          const candidates = new Set<string>()
          for (const code of truth) for (let start=0;start<code.length;start++) for (let n=1;n<=3;n++) {
            const c = code.slice(start,start+n)
            if (c.length !== n) continue
            if (ends(i ? neighbour+c : c+neighbour,4) === code) candidates.add(c)
          }
          const current = t.rootPos[table+node.op+i+part] ?? codes[i]
          if (current && candidates.has(current)) { candidates.clear(); candidates.add(current) }
          if (candidates.size !== 1) continue
          const key = table+node.op+i+part, c = [...candidates][0]
          const counts = votes.get(key) ?? new Map<string,number>()
          counts.set(c,(counts.get(c) ?? 0)+1); votes.set(key,counts)
        }
      }
      for (const [key,counts] of votes) {
        const [value,count] = [...counts].sort((a,b)=>b[1]-a[1])[0]
        if (count >= 3 && count/[...counts.values()].reduce((a,b)=>a+b,0)>=0.85) t.rootPos[key]=value
      }
    }
  }
  // Refine discriminator strokes only when the complete roots are independently known.
  {
    const engine = createDeriver(t), last = new Map<string,Map<string,number>>()
    for (const {ch,node} of parsed) {
      const roots = engine.wubiRoots(node)
      if (!roots || roots.roots.length >= 4) continue
      const truth = labels.wb86.get(ch)?.find(c=>c.length===roots.roots.length+1 && c.startsWith(roots.roots))
      if (!truth) continue
      const zone = keys.findIndex(k=>k.includes(truth.at(-1)!))
      if (zone<0) continue
      let tail: Part = node
      while (isNode(tail)) tail = tail.parts[tail.op === '⿶' && tail.parts[0] === '凵' ? 0 : tail.parts.length-1]
      if (typeof tail !== 'string') continue
      const counts = last.get(tail) ?? new Map<string,number>(), stroke = 'hspnz'[zone]
      counts.set(stroke,(counts.get(stroke) ?? 0)+1); last.set(tail,counts)
    }
    for (const [ch,counts] of last) {
      const [value,count] = [...counts].sort((a,b)=>b[1]-a[1])[0]
      if (count>=3 && count/[...counts.values()].reduce((a,b)=>a+b,0)>=0.9) t.wbLast[ch]=value
    }
  }
  // Frame masks choose exterior/interior corners independently. A repeated corner
  // becomes zero; restored right corners apply only where the interior is attached.
  t.corners = {}
  {
    const engine = createDeriver(t), groups = new Map<string,{truth:string[];channels:string;baseline:string|null}[]>()
    for (const {ch,node} of parsed) {
      const frame=node.parts[0]
      if (!'⿴⿵⿶⿷⿸⿹⿺'.includes(node.op) || typeof frame !== 'string') continue
      const truth=labels['4c'].get(ch), a=engine.componentCode('4c',frame), b=engine.componentCode('4c',node.parts[1])
      if (!truth || !a || !b) continue
      const key=node.op+frame, list=groups.get(key) ?? []
      list.push({truth, channels:a+b+(b[1]==='0'?b[0]:b[1])+(b[3]==='0'?b[2]:b[3]),baseline:engine.componentCode('4c',node)})
      groups.set(key,list)
    }
    for (const [key,rows] of groups) {
      if (rows.length<4) continue
      const value=(r:typeof rows[number],c:string)=>/[0-9]/.test(c)?c:r.channels[c.charCodeAt(0)-97]
      let beam=['']
      for (let i=0;i<4;i++) {
        const seen=new Set<string>()
        const options=[...'abcdefghij0123456789'].filter(c=> {
          const signature=rows.map(r=>value(r,c)).join('')
          if (seen.has(signature)) return false
          seen.add(signature); return true
        }).map(c=>[c,rows.filter(r=>r.truth.some(code=>code[i]===value(r,c))).length] as const)
          .sort((a,b)=>b[1]-a[1]).slice(0,4)
        beam=beam.flatMap(prefix=>options.map(([c])=>prefix+c))
          .map(mask=>[mask,rows.filter(r=>r.truth.some(code=>code.startsWith([...mask].map(c=>value(r,c)).join('')))).length] as const)
          .sort((a,b)=>b[1]-a[1]).slice(0,32).map(([mask])=>mask)
      }
      const mask=beam[0]
      const score=rows.filter(r=>r.truth.includes([...mask].map(c=>/[0-9]/.test(c)?c:r.channels[c.charCodeAt(0)-97]).join(''))).length
      const baseline=rows.filter(r=>r.truth.includes(r.baseline!)).length
      if (score>=baseline+2 && score/rows.length>=0.75) t.corners[key]=mask
    }
  }
  t.frames = {}
  for (const method of SHAPE_METHODS.filter(m=>m!=='4c')) {
    const engine=createDeriver(t)
    type Example={inside:string; outside:string; truth:string[]; baseline:string|null; node:Part; last:string}
    const groups=new Map<string,Example[]>()
    for (const {ch,node} of parsed) {
      const frame=node.parts[0]
      if (!'⿴⿵⿶⿷⿸⿹⿺'.includes(node.op) || typeof frame !== 'string') continue
      let truth=labels[method].get(ch)
      const inside=engine.componentCode(method,node.parts[1]),outside=engine.componentCode(method,frame)
      if (!truth || !inside || !outside) continue
      const key=node.op+frame,list=groups.get(key) ?? []
      const baseline=method==='zm'?encodeZhengma(engine.componentCode(method,node)?.split(' ') ?? []):engine.deriveShapeCodes(node.op+frame+serialize(node.parts[1])).find(c=>c.method===method)?.code ?? null
      if (method==='stroke') truth=truth.map(s=>s.replace(/[1-5]/g,c=>'hspnz'[Number(c)-1]))
      list.push({inside,outside,truth,baseline:method==='stroke'?baseline?.replace(/[1-5]/g,c=>'hspnz'[Number(c)-1]) ?? null:baseline,node,last:engine.wubiRoots(node)?.lastStroke ?? ''})
      groups.set(key,list)
    }
    const rules: Record<string,FrameRule>={}
    for (const [key,rows] of groups) {
      if (rows.length<4) continue
      const candidates=new Map<string,FrameRule>()
      function add(rule:FrameRule) { candidates.set(JSON.stringify(rule),rule) }
      const takes=method==='cj5'?[1,2,3,4,5]:method==='ashide'?[3,4,5]:[64]
      for (const r of rows) for (const take of takes) {
        const outside=method==='zm'?r.outside.split(' '):[...r.outside]
        for (let cut=0;cut<=outside.length;cut++) add({open:outside.slice(0,cut).join(method==='zm'?' ':''),close:outside.slice(cut).join(method==='zm'?' ':''),take})
        // Infer frame roots by removing the independently derived interior.
        if (method==='zm') continue
        const inner=ends(r.inside,take)
        for (const truth of r.truth) {
          const targets=method==='wb86'?[truth,truth.slice(0,-1)]:[truth]
          for (const target of targets) {
            const i=target.indexOf(inner)
            if (i<0 || !inner || target.length<=inner.length) continue
            const open=target.slice(0,i),close=target.slice(i+inner.length)
            if (open.length+close.length<=r.outside.length+1) add({open,close,take})
          }
        }
      }
      function encode(rule:FrameRule,r:Example) {
        if (method==='zm') return encodeZhengma([...rule.open.split(' '),...r.inside.split(' '),...rule.close.split(' ')].filter(Boolean))
        const raw=rule.open+ends(r.inside,rule.take)+rule.close
        if (method==='stroke') return raw.slice(0,32)
        if (method==='wb86') {
          const structure=Number(t.wbStructure[key] ?? 2)
          return raw.length>=4?ends(raw,4):raw+(keys['hspnz'.indexOf(r.last)]?.[structure] ?? '')
        }
        return ends(raw,method==='cj5'||method==='ashide'?5:4)
      }
      let best=rows.filter(r=>r.truth.includes(r.baseline!)).length
      const baseline=best
      for (const rule of candidates.values()) {
        const score=rows.filter(r=>r.truth.includes(encode(rule,r)!)).length
        if (score>best && score>=baseline+2 && score/rows.length>=0.75) { best=score; rules[key]=rule }
      }
    }
    t.frames[method]=rules
  }
}
function serialize(node:Part):string {
  return typeof node==='string'?node:isNode(node)?node.op+node.parts.map(serialize).join(''):''
}
