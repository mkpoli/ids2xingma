// Compositional IDS → shape-code derivation.
// Derived codes are inferred from IDS structure, never attested claims.
import { compatibilitySequences, isNode, parse, type Part as IdsPart } from 'ids-input'
import shapeTables from './data/shape-tables.json'
import { unpackTables, type PackedTables } from './tables'
import { encodeZhengma, compactZhengmaRoots } from './zhengma'
import { SHAPE_METHOD_INFO, SHAPE_METHODS, type ShapeMethod, type DerivedShapeCode } from './methods'

const composeKeepingShapes = (text: string) => compatibilitySequences(text).normalize('NFC')
const STROKE_EQUIVALENT: Record<string, string> = {
  '㇀': '一', '㇐': '一', '㇑': '丨', '㇒': '丿', '㇓': '丿', '㇔': '丶', '㇏': '丶',
  '㇚': '亅', '㇟': '乚', '㇖': '乛',
  '㇁': '乙', '㇂': '乙', '㇃': '乙', '㇄': '乙', '㇅': '乙', '㇆': '乙', '㇇': '乙',
  '㇈': '乙', '㇉': '乙', '㇊': '乙', '㇋': '乙', '㇌': '乙', '㇍': '乙', '㇎': '乙',
  '㇕': '乙', '㇗': '乙', '㇘': '乙', '㇙': '乙', '㇛': '乙', '㇜': '乙', '㇝': '乙',
  '㇞': '乙', '㇠': '乙', '㇡': '乙', '㇢': '乙', '㇣': '乙',
}
const radicalEquivalent = (char: string) => {
  const cp = char.codePointAt(0) ?? 0
  if (cp >= 0x2F00 && cp <= 0x2FD5) return char.normalize('NFKC')
  return STROKE_EQUIVALENT[char] ?? char
}

export type FrameRule = { open: string; close: string; take: number }
export type Tables = {
  trainingMode?: 'holdout' | 'production'
  /** Per-method component values keyed by position (`⿰0` + component), bare component, or serialized subtree. */
  tuned?: Partial<Record<ShapeMethod, Record<string, string>>>
  /** Stroke values that differ under the mainland standard, and components whose presence implies it. */
  mainland?: { stroke: Record<string, string>; cues: string }
  componentAlternatives?: Record<string, string[]>
  frames?: Partial<Record<ShapeMethod, Record<string, FrameRule>>>
  corners?: Record<string, string>
  rootPos?: Record<string, string>
  regional?: Partial<Record<ShapeMethod, Record<string, string>>>
  zm?: Record<string, string>
  array?: Record<string, string>
  dayi?: Record<string, string>
  fcOuter: Record<string, string>
  fcInner: Record<string, string>
  componentIds: Record<string, string>
  cjHead: Record<string, string>
  cjBody: Record<string, string>
  stPos: Record<string, string>
  wbStructure: Record<string, string>
  wbLast: Record<string, string>
  wbPos?: Record<string, string>
  wbRight: Record<string, string>
  fc: Record<string, string>
  fcL: Record<string, string>
  fcR: Record<string, string>
  fcT: Record<string, string>
  fcB: Record<string, string>
  cj: Record<string, string>
  wb: Record<string, string>
  as: Record<string, string>
  asL: Record<string, string>
  asR: Record<string, string>
  st: Record<string, string>
}
export const serializeIds = (node: IdsPart): string => typeof node === 'string' ? node : isNode(node) ? node.op + node.parts.map(serializeIds).join('') : ''
export type StrokeStandard = 'taiwan' | 'mainland'
export function createDeriver(T: Tables, standard: StrokeStandard = 'taiwan') {

const CJ_RADICAL: Record<string, string> = {
  '氵': 'e', '⺡': 'e', '扌': 'q', '⺘': 'q', '亻': 'o', '艹': 't', '⺾': 't', '⺿': 't',
  '辶': 'y', '⻌': 'y', '⻍': 'y', '⻎': 'y', '阝': 'nl', '⻖': 'nl', '⻏': 'nl',
  '犭': 'kh', '⺨': 'kh', '礻': 'if', '⺭': 'if', '衤': 'l', '⻂': 'l',
  '忄': 'p', '⺖': 'p', '灬': 'f', '⺣': 'f', '⺮': 'h', '⺼': 'b', '⺩': 'mg', '⻊': 'rm',
  '釒': 'c', '⻐': 'c', '飠': 'oi', '⻞': 'oi', '⻟': 'oi', '⻝': 'oi', '訁': 'yr', '糹': 'vf',
  '刂': 'ln', '⺉': 'ln', '攵': 'ok', '⺙': 'ok', '彡': 'hhh', '宀': 'j', '广': 'i', '厂': 'm',
  '疒': 'k', '尸': 's', '囗': 'w', '門': 'an', '凵': 'u', '匚': 's', '勹': 'p', '冂': 'b',
  '冖': 'b', '⺆': 'b', '⺈': 'n', '⺤': 'b', '⺥': 'b', '⺫': 'wl', '⺱': 'wl', '⺲': 'wl', '⺳': 'wl',
  '⻗': 'mb', '⻃': 'mw', '⻄': 'mw', '讠': 'iv', '⻈': 'iv', '钅': 'op', '纟': 'vm',
  '⻠': 'nv', '⻢': 'sqsm', '⻥': 'nwm', '⻦': 'pym', '门': 'ls', '⻔': 'ls',
  '⺧': 'hq', '⺶': 'tq', '⺸': 'tq', '⺹': 'jkp', '廴': 'nk', '彳': 'ho',
  '夂': 'he', '夊': 'he', '屮': 'u', '巛': 'vvv', '彐': 'sm', '⺕': 'sm', '⺔': 'sm',
  '⺒': 'su', '⺓': 'vi', '⺐': 'iku', '⺎': 'iku', '⺋': 'sl', '卩': 'sl',
}

const FC_RADICAL: Record<string, string> = {
  '氵': '3010', '⺡': '3010', '扌': '5000', '⺘': '5000', '亻': '2020', '艹': '4400', '⺾': '4400', '⺿': '4400',
  '辶': '3030', '⻌': '3030', '⻍': '3030', '⻎': '3030', '廴': '1040',
  '阝': '7020', '⻖': '7020', '⻏': '7020', '讠': '3070', '⻈': '3070', '钅': '8070', '纟': '2010',
  '犭': '4020', '⺨': '4020', '礻': '3020', '⺭': '3020', '衤': '3020', '⻂': '3020',
  '忄': '9000', '⺖': '9000', '灬': '0033', '⺣': '0033', '⺮': '8800', '⺼': '7020', '⺩': '1010', '⻊': '6010',
  '釒': '8010', '⻐': '8010', '飠': '8070', '⻞': '8070', '⻟': '8070', '訁': '0060', '糹': '2090',
  '刂': '0200', '⺉': '0200', '攵': '2840', '⺙': '2840', '彡': '2020', '宀': '3000',
  '广': '0020', '厂': '7120', '疒': '0010', '尸': '7720', '户': '3020', '戶': '3020',
  '囗': '6000', '門': '7700', '门': '3700', '⻔': '3700', '鬥': '7700', '凵': '2277', '匚': '7171',
  '勹': '2722', '冂': '7722', '冖': '3700', '⺆': '7722', '⺈': '2700', '⺤': '2020', '⺥': '2020',
  '⺫': '6000', '⺱': '6000', '⺲': '6000', '⺳': '6000', '⻗': '1000', '⻃': '1060', '⻄': '1060',
}

const SHIBIE: Record<string, readonly [string, string, string]> = {
  h: ['g', 'f', 'd'],
  s: ['h', 'j', 'k'],
  p: ['t', 'r', 'e'],
  n: ['y', 'u', 'i'],
  z: ['n', 'b', 'v'],
}

const STROKE_TO_DIGIT: Record<string, string> = { h: '1', s: '2', p: '3', n: '4', z: '5' }

const normLeaf = (ch: string) => radicalEquivalent(ch)
const tunedValue = (table: Record<string, string> | undefined, pos: string, ch: string) => table?.[pos + ch] ?? table?.[pos + normLeaf(ch)]
const tunedAt = (method: ShapeMethod, pos: string, ch: string) =>
  (method === 'stroke' && standard === 'mainland' ? tunedValue(T.mainland?.stroke, pos, ch) ?? tunedValue(T.mainland?.stroke, '', ch) : undefined) ?? tunedValue(T.tuned?.[method], pos, ch)
const tunedAny = (method: ShapeMethod, ch: string) => tunedValue(T.tuned?.[method], '', ch)
const ends = (code: string, n: number) => code.length <= n ? code : code.slice(0, n - 1) + code.at(-1)
// Expand only missing references. No target character or whole-IDS code lookup is used.
function expandMissing(node: IdsPart, known: (ch: string, pos: string) => boolean, depth = 0, budget = { remaining: 512 }, pos = '', visiting = new Set<string>(), options: {normalize?:(ch:string)=>string; overlap?:boolean} = {}): IdsPart {
  if (depth >= 12 || --budget.remaining < 0) return node
  if (typeof node === 'string') {
    node = options.normalize?.(node) ?? node
    if (known(node,pos) || known(normLeaf(node),pos) || visiting.has(node)) return node
    const primary = T.componentIds?.[node] ?? T.componentIds?.[normLeaf(node)]
    const choices = [...new Set([primary, ...(T.componentAlternatives?.[node] ?? [])].filter((s): s is string => !!s))]
    visiting.add(node)
    let first: IdsPart = node
    const complete = (n: IdsPart, p: string): boolean => typeof n === 'string'
      ? known(n,p) || known(normLeaf(n),p)
      : isNode(n) && (options.overlap !== false || n.op !== '⿻') && n.parts.every((c,i) => complete(c,n.op+i))
    for (const ids of choices) {
      const p = parse(ids)
      if (p.problem || !p.tree) continue
      const expanded = expandMissing(p.tree, known, depth + 1, budget, pos, visiting, options)
      if (first === node) first = expanded
      if (complete(expanded,pos)) { visiting.delete(node); return expanded }
    }
    visiting.delete(node)
    return first
  }
  return isNode(node) ? { ...node, parts: node.parts.map((p,i) => expandMissing(p, known, depth + 1, budget, node.op + i, visiting, options)) } : node
}
function frameKey(node: IdsPart): string {
  return isNode(node) && typeof node.parts[0] === 'string' ? node.op + normLeaf(node.parts[0]) : ''
}
function wrapFrame(method: ShapeMethod, node: IdsPart, inside: string): string | undefined {
  const rule = T.frames?.[method]?.[frameKey(node)]
  return rule ? rule.open + ends(inside, rule.take) + rule.close : undefined
}
const delayed = (raw: string) => !!raw && '辶⻌⻍⻎廴'.includes(raw)
// A tuned subtree becomes one leaf named by its own serialization.
function foldTuned(node:IdsPart,method:ShapeMethod,pos=''): IdsPart {
  if (!isNode(node)) return node
  const key=serializeIds(node)
  if (pos && (tunedAt(method,pos,key) || tunedAny(method,key))) return key
  return {...node,parts:node.parts.map((p,i)=>foldTuned(p,method,node.op+i))}
}
function prepare(node:IdsPart,method:ShapeMethod): IdsPart {
  return foldTuned(expandMissing(node,(c,pos)=> {
    if (tunedAt(method,pos,c) || tunedAny(method,c)) return true
    switch(method) {
      case 'cj5': return !!(T.cj[c] ?? CJ_RADICAL[c] ?? T.cjHead?.[c] ?? T.cjBody?.[c])
      case 'wb86': return !!(T.wbPos?.[pos+c] ?? T.wb[c])
      case '4c': return !!(T.fc[c] ?? FC_RADICAL[c] ?? ({'⿰0':T.fcL,'⿰1':T.fcR,'⿱0':T.fcT,'⿱1':T.fcB}[pos]?.[c]))
      case 'ashide': return !!(T.as[c] ?? (pos.endsWith('0') ? T.asL[c] : T.asR[c]))
      case 'stroke': return !!(T.st[c] ?? T.stPos?.[pos+c])
      case 'zm': return !!T.zm?.[c]
      default: {
        const table=method==='array30'?'array':'dayi'
        return !!(T.rootPos?.[table+pos+c] ?? T[table]?.[c])
      }
    }
  },0,{remaining:512},'',new Set(),{normalize:c=>T.regional?.[method]?.[c] ?? c,overlap:!['stroke','zm','array30','dayi4'].includes(method)}),method)
}



function fcPosCode(node: IdsPart, pos: 'full' | 'L' | 'R' | 'T' | 'B', at = ''): string | null {
  if (typeof node === 'string') {
    const c = normLeaf(node), tuned = tunedAt('4c', at, node)
    if (tuned) return pos === 'full' ? tuned : pos === 'L' ? tuned[0] + tuned[2] : pos === 'R' ? tuned[1] + tuned[3] : pos === 'T' ? tuned.slice(0, 2) : tuned.slice(2)
    if (pos === 'L' && (T.fcL[node] ?? T.fcL[c])) return T.fcL[node] ?? T.fcL[c]
    if (pos === 'R' && (T.fcR[node] ?? T.fcR[c])) return T.fcR[node] ?? T.fcR[c]
    if (pos === 'T' && (T.fcT[node] ?? T.fcT[c])) return T.fcT[node] ?? T.fcT[c]
    if (pos === 'B' && (T.fcB[node] ?? T.fcB[c])) return T.fcB[node] ?? T.fcB[c]
    const base = tunedAny('4c', node) ?? T.fc[node] ?? T.fc[c] ?? FC_RADICAL[node] ?? FC_RADICAL[c]
    if (!base) return null
    if (pos === 'full') return base
    if (pos === 'L') return base[0] + base[2]
    if (pos === 'R') return (base[1] === '0' ? base[0] : base[1]) + (base[3] === '0' ? base[2] : base[3])
    if (pos === 'T') return base[0] + base[1]
    return base[2] + base[3]
  }
  if (!isNode(node)) return null
  const full = deriveFourCorner(node)
  if (!full) return null
  if (pos === 'full') return full
  if (pos === 'L') return full[0] + full[2]
  if (pos === 'R') return (full[1] === '0' ? full[0] : full[1]) + (full[3] === '0' ? full[2] : full[3])
  if (pos === 'T') return full[0] + full[1]
  return full[2] + full[3]
}

function deriveFourCorner(node: IdsPart, at = ''): string | null {
  if (typeof node === 'string') return fcPosCode(node, 'full', at)
  if (!isNode(node)) return null
  const { op, parts } = node
  const firstRaw = typeof parts[0] === 'string' ? normLeaf(parts[0]) : ''
  if (op === '⿰' && parts.length === 2) {
    const l = fcPosCode(parts[0], 'L', op + 0), r = fcPosCode(parts[1], 'R', op + 1)
    return l && r ? l[0] + r[0] + l[1] + r[1] : null
  }
  if (op === '⿲' && parts.length === 3) {
    const l = fcPosCode(parts[0], 'L', op + 0), r = fcPosCode(parts[2], 'R', op + 2)
    return l && r ? l[0] + r[0] + l[1] + r[1] : null
  }
  if (op === '⿱' && parts.length === 2) {
    const t = fcPosCode(parts[0], 'T', op + 0), b = fcPosCode(parts[1], 'B', op + 1)
    return t && b ? t + b : null
  }
  if (op === '⿳' && parts.length === 3) {
    const t = fcPosCode(parts[0], 'T', op + 0), b = fcPosCode(parts[2], 'B', op + 2)
    return t && b ? t + b : null
  }
  const p0 = deriveFourCorner(parts[0], op + 0)
  const p1 = parts[1] ? deriveFourCorner(parts[1], op + 1) : null
  if (!p0 || !p1) return null
  const mask = T.corners?.[frameKey(node)]
  if (mask) {
    const channels = p0 + p1 + (p1[1] === '0' ? p1[0] : p1[1]) + (p1[3] === '0' ? p1[2] : p1[3])
    return [...mask].map(c => /[0-9]/.test(c) ? c : channels[c.charCodeAt(0)-97]).join('')
  }
  const inside = typeof parts[1] === 'string' ? parts[1] : ''
  const outer = T.fcOuter?.[op + firstRaw], inner = T.fcInner?.[op + inside]
  switch (op) {
    case '⿴': return firstRaw && '囗門门⻔鬥'.includes(firstRaw)
      ? (outer ?? p0.slice(0,2)) + (inner ?? fcPosCode(parts[1], 'B', op + 1)) : p0
    case '⿵': return (outer ?? p0.slice(0,2)) + (inner ?? fcPosCode(parts[1], 'B', op + 1))
    case '⿶': return (inner ?? p1.slice(0,2)) + (outer ?? p0.slice(2))
    case '⿷': return outer ?? p0
    case '⿸': {
      const bottom = fcPosCode(parts[1], 'B', op + 1)!
      return (outer ?? p0.slice(0,3)) + (inner ?? (bottom[1] === '0' ? bottom[0] : bottom[1]))
    }
    case '⿹': {
      const rim = outer ?? p0[0] + p0[1] + p0[3]
      return rim[0] + rim[1] + (inner ?? p1[2]) + rim[2]
    }
    case '⿺':
      if (firstRaw && '辶⻌⻍⻎'.includes(firstRaw)) return '3' + (p1[1] === '0' ? p1[0] : p1[1]) + '30'
      if (firstRaw === '廴') return '1' + (p1[1] === '0' ? p1[0] : p1[1]) + '40'
      return (inner ?? p1.slice(0,2)) + (outer ?? p0.slice(2))
    case '⿻': return p0[0] + p0[1] + p1[2] + p1[3]
    default: return null
  }
}

type CjNode = { code: string; split: boolean; tail?: string; sub?: [CjNode, CjNode] }
function deriveCangjie(node: IdsPart, pos = ''): CjNode | null {
  if (typeof node === 'string') {
    const c = normLeaf(node)
    const code = tunedAt('cj5', pos, node) ?? tunedAny('cj5', node) ?? CJ_RADICAL[node] ?? T.cj[node] ?? CJ_RADICAL[c] ?? T.cj[c] ?? T.cjBody?.[node] ?? T.cjHead?.[node] ?? T.cjBody?.[c] ?? T.cjHead?.[c]
    return code ? { code, split: false } : null
  }
  if (!isNode(node)) return null
  const ps = node.parts.map((p, i) => deriveCangjie(p, node.op + i))
  if (ps.some(p => !p)) return null
  const parts = ps as CjNode[]
  if (node.op === '⿻') return { code: ends(parts.map(p => p.code).join(''), 4), split: false }
  if (parts.length === 2) {
    const [a, b] = parts
    const framed = wrapFrame('cj5', node, b.code)
    if (framed) return {code: ends(framed,5), split: false, tail: framed.at(-1)}
    const rawHead = typeof node.parts[0] === 'string' ? node.parts[0] : ''
    const head = (tunedAt('cj5', node.op + 0, rawHead) ? undefined : T.cjHead?.[rawHead]) ?? ends(a.code, 2)
    let body: string
    if (b.split && b.sub) {
      const [b1, b2] = b.sub
      const sh = ends(b1.code, 2)
      const sb = sh.length === 1
        ? (b2.code.length <= 2 ? b2.code : b2.code[0] + (b2.tail ?? b2.code.at(-1)))
        : b2.tail ?? b2.code.at(-1)
      body = sh + sb
    } else {
      body = b.code.length <= 3 ? b.code : b.code[0] + b.code[1] + b.code[b.code.length - 1]
    }
    const rawBody = typeof node.parts[1] === 'string' ? node.parts[1] : ''
    body = (tunedAt('cj5', node.op + 1, rawBody) ? undefined : T.cjBody?.[rawBody]) ?? body
    const tail = ['⿴', '⿵', '⿷'].includes(node.op) && ['囗', '冂', '匚'].includes(normLeaf(rawHead)) ? a.code.at(-1) : b.tail
    return { code: head + body, split: true, tail, sub: [a, b] }
  }
  if (parts.length === 3) {
    const [a, b, c] = parts
    const head = a.code.length <= 2 ? a.code : a.code[0] + a.code[a.code.length - 1]
    const sh = b.code.length <= 2 ? b.code : b.code[0] + b.code[b.code.length - 1]
    const sb = sh.length === 1
      ? (c.code.length <= 2 ? c.code : c.code[0] + c.code[c.code.length - 1])
      : c.code[c.code.length - 1]
    return { code: head + sh + sb, split: true, sub: [a, { code: sh + sb, split: true, sub: [b, c] }] }
  }
  return null
}

type WbNode = { roots: string; lastStroke: string; atomicStrokes?: string }
function wbRootsOf(node: IdsPart, suffix = false, pos = ''): WbNode | null {
  if (typeof node === 'string') {
    const c = normLeaf(node)
    const tuned = tunedAt('wb86', pos, node) ?? tunedAny('wb86', node)
    if (tuned) {
      const [roots, stroke] = tuned.split('/')
      return { roots, lastStroke: stroke }
    }
    const roots = T.wbPos?.[pos + node] ?? T.wbPos?.[pos + c] ?? (suffix ? T.wbRight?.[node] ?? T.wbRight?.[c] : undefined) ?? T.wb[node] ?? T.wb[c]
    if (!roots) return null
    const st = T.st[node] ?? T.st[c] ?? deriveStrokeLetters(expandMissing(node, c => !!T.st[c]))
    const lastStroke = T.wbLast?.[node] ?? T.wbLast?.[c] ?? ('刀九力七匕乃方万瓦'.includes(c) ? 'z'
      : '戈戋我成咸戊戌戎'.includes(c) ? 'p' : st?.at(-1) ?? '')
    return { roots, lastStroke }
  }
  if (!isNode(node)) return null
  // Atomic two-stroke roots fuse before root counting (Wubi mnemonic roots).
  // These are stroke-shape definitions, not whole-character dictionary labels.
  const strokes = node.parts.every(p=>typeof p==='string') ? node.op+node.parts.join('') : ''
  const fused: Record<string,WbNode> = {
    '⿱一一': {roots:'f',lastStroke:'h',atomicStrokes:'hh'},
    '⿱一丿': {roots:'d',lastStroke:'p',atomicStrokes:'hp'},
    '⿻一丨': {roots:'f',lastStroke:'s',atomicStrokes:'hs'},
  }
  if (fused[strokes]) return fused[strokes]
  const firstRaw = typeof node.parts[0] === 'string' ? normLeaf(node.parts[0]) : ''
  const reverse = ((node.op === '⿺' && delayed(firstRaw)) || (node.op === '⿶' && firstRaw === '凵')) && node.parts.length === 2
  const nodes = reverse ? [...node.parts].reverse() : node.parts
  const ps = nodes.map((p,i) => wbRootsOf(p, suffix || i > 0, node.op + (reverse ? nodes.length - 1 - i : i)))
  if (ps.some(p => !p)) return null
  const ordered = ps as WbNode[]
  return {
    roots: wrapFrame('wb86', node, (ps as WbNode[])[reverse ? 0 : 1]?.roots ?? '') ?? ordered.map(p => p.roots).join(''),
    // Enclosures use the enclosed part's final stroke for 識別碼.
    lastStroke: node.op === '⿴' || (node.op === '⿺' && delayed(firstRaw))
      ? ordered[reverse ? 0 : 1].lastStroke : ordered[ordered.length - 1].lastStroke,
  }
}

function deriveWubi(node: IdsPart): string | null {
  if (!isNode(node)) return null
  const res = wbRootsOf(node)
  if (!res || !res.roots.length) return null
  const { roots, lastStroke } = res
  if (roots.length===1) {
    const strokes=res.atomicStrokes ?? deriveStrokeLetters(node)
    if (strokes && strokes.length>=2) {
      const selected=strokes.length===2?strokes:strokes.slice(0,2)+strokes.at(-1)
      return roots+[...selected].map(c=>SHIBIE[c]?.[0] ?? '').join('')
    }
  }
  if (roots.length >= 4) return roots[0] + roots[1] + roots[2] + roots[roots.length - 1]
  const rawHead = typeof node.parts[0] === 'string' ? normLeaf(node.parts[0]) : ''
  const inferred = T.wbStructure?.[node.op + rawHead]
  const structIdx = inferred !== undefined ? Number(inferred) : node.op === '⿸' && rawHead === '𠂇' ? 1 : (node.op === '⿰' || node.op === '⿲') ? 0 : (node.op === '⿱' || node.op === '⿳') ? 1 : 2
  const shibie = SHIBIE[lastStroke]?.[structIdx]
  if (!shibie && roots.length > 1) return null
  if (roots.length === 3) return roots + shibie
  if (roots.length === 2) return roots + shibie
  return roots
}

// Ashide v5 has two/three-key budgets, including the reversed budgets of lower
// enclosures. Rules: Nakayama, https://ashide.otodo.net/setumei/bunkai.html (2021).
function deriveAshide(node: IdsPart, budget = 5, pos: 'L' | 'R' | 'any' = 'any', at = ''): string | null {
  if (typeof node === 'string') {
    const c = normLeaf(node)
    const positional = tunedAt('ashide', at, node) ?? (pos === 'L' ? T.asL[node] ?? T.asL[c] : pos === 'R' ? T.asR[node] ?? T.asR[c] : undefined)
    const base = positional ?? tunedAny('ashide', node) ?? T.as[node] ?? T.as[c]
    return base ? ends(base, budget) : null
  }
  if (!isNode(node)) return null
  const frame = T.frames?.ashide?.[frameKey(node)]
  if (frame) {
    const inner = deriveAshide(node.parts[1], 5, 'any', node.op + 1)
    return inner ? ends(frame.open + ends(inner,frame.take) + frame.close,budget) : null
  }
  let parts = node.parts
  const raw = typeof parts[0] === 'string' ? normLeaf(parts[0]) : ''
  const lower = node.op === '⿶' || (node.op === '⿺' && delayed(raw))
  if (lower) parts = [...parts].reverse()
  // Three-part IDS split after the first part, preserving the body boundary.
  const a = parts[0]
  const slots = (node as { slots?: string[] }).slots ?? parts.map((_, i) => node.op + (lower ? parts.length - 1 - i : i))
  const b: IdsPart = parts.length === 3 ? { ...node, op: node.op === '⿲' ? '⿰' : '⿱', parts: parts.slice(1), slots: slots.slice(1) } as IdsPart : parts[1]
  if (!a || !b) return null
  // Positions name the slot in the source IDS, before reversal or three-part splitting.
  const [atA, atB] = slots
  if (budget === 2) {
    const first = deriveAshide(a, 5, 'L', atA), last = deriveAshide(b, 5, 'R', atB)
    return first && last ? first[0] + last.at(-1) : null
  }
  if (budget === 3) {
    const head = deriveAshide(a, 2, 'L', atA)
    const body = deriveAshide(b, 2, 'R', atB)
    return head && body ? head + (head.length === 1 ? body : body.at(-1)) : null
  }
  const head = deriveAshide(a, lower ? 3 : 2, lower ? 'R' : 'L', atA)
  const body = deriveAshide(b, lower ? 2 : 3, lower ? 'L' : 'R', atB)
  return head && body ? head + body : null
}

function deriveStrokeLetters(node: IdsPart, pos = ''): string | null {
  if (typeof node === 'string') {
    const c = normLeaf(node)
    return tunedAt('stroke', pos, node) ?? T.stPos?.[pos + node] ?? T.stPos?.[pos + c] ?? tunedAny('stroke', node) ?? T.st[node] ?? T.st[c] ?? null
  }
  if (!isNode(node)) return null
  const ps = node.parts.map((p, i) => deriveStrokeLetters(p, node.op + i))
  if (ps.some(p => !p)) return null
  const parts = ps as string[]
  const framed = wrapFrame('stroke',node,parts[1] ?? '')
  if (framed) return framed
  const firstRaw = typeof node.parts[0] === 'string' ? normLeaf(node.parts[0]) : ''
  if (node.op === '⿺' && delayed(firstRaw) && parts.length === 2) {
    return parts[1] + parts[0]
  }
  if (node.op === '⿴' && firstRaw === '囗') return parts[0].slice(0, -1) + parts[1] + parts[0].slice(-1)
  if (node.op === '⿷' && '匚匸'.includes(firstRaw) && firstRaw) return parts[0][0] + parts[1] + parts[0].slice(1)
  if (node.op === '⿶' && firstRaw === '凵') return parts[1] + parts[0]
  return parts.join('')
}

function deriveStrokeDigits(node: IdsPart): string | null {
  const letters = deriveStrokeLetters(node)
  if (!letters) return null
  let digits = ''
  for (const ch of letters) {
    const d = STROKE_TO_DIGIT[ch]
    if (!d) return null
    digits += d
  }
  return digits.length <= SHAPE_METHOD_INFO.stroke.maxLen ? digits : digits.slice(0, SHAPE_METHOD_INFO.stroke.maxLen)
}

// Array30 and Dayi4 retain the first three roots and the final root. Keeping
// four keys at intermediate nodes preserves exactly the information this needs.
function deriveRootCode(node: IdsPart, method: 'array' | 'dayi', pos = ''): string | null {
  const id = method === 'array' ? 'array30' : 'dayi4'
  if (typeof node === 'string') return tunedAt(id, pos, node) ?? T.rootPos?.[method+pos+node] ?? tunedAny(id, node) ?? T[method]?.[node] ?? T[method]?.[normLeaf(node)] ?? null
  if (!isNode(node)) return null
  const parts = node.parts.map((p,i) => deriveRootCode(p, method, node.op+i))
  if (parts.some(p => !p)) return null
  const raw = typeof node.parts[0] === 'string' ? normLeaf(node.parts[0]) : ''
  const framed = wrapFrame(id,node,parts[1]!)
  if (framed) return ends(framed,4)
  if ((node.op === '⿺' && delayed(raw)) || (node.op === '⿶' && raw === '凵')) parts.reverse()
  return ends(parts.join(''), 4)
}

// Zhengma orders enclosures outside first, independently of stroke order.
function zhengmaRoots(node: IdsPart, pos = ''): string[] | null {
  if (typeof node === 'string') {
    const roots = tunedAt('zm', pos, node) ?? tunedAny('zm', node) ?? T.zm?.[node] ?? T.zm?.[normLeaf(node)]
    return roots ? roots.split(' ') : null
  }
  if (!isNode(node)) return null
  const parts = node.parts.map((p, i) => zhengmaRoots(p, node.op + i))
  if (parts.some(p => !p)) return null
  const rule = T.frames?.zm?.[frameKey(node)]
  return compactZhengmaRoots(rule ? [...rule.open.split(' '), ...parts[1]!, ...rule.close.split(' ')].filter(Boolean) : (parts as string[][]).flat())
}

/** Derive shape codes for one IDS string. Returns empty array if the IDS cannot be parsed. */
function deriveShapeCodes(ids: string): DerivedShapeCode[] {
  if (ids.length > 4096) return []
  const cleaned = composeKeepingShapes(ids).replace(/\s+/gu, '')
  if (!cleaned) return []
  const parsed = parse(cleaned)
  if (parsed.problem || !parsed.tree) return []
  let nodes = 0
  function supported(node: IdsPart, depth = 0): boolean {
    if (++nodes > 256 || depth > 32) return false
    if (typeof node === 'string') return !!node
    return isNode(node) && '⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻'.includes(node.op) && node.parts.every(p => supported(p, depth + 1))
  }
  if (!supported(parsed.tree)) return []
  const { tree } = parsed
  return SHAPE_METHODS.flatMap(method => {
    const engine = method === 'stroke' && impliesMainland(tree) ? engineFor('mainland') : self
    const code = engine.encode(method, engine.prepare(tree, method))
    return code ? [{ method, code }] : []
  })
}

const mainlandCues = new Set(T.mainland?.cues)
const impliesMainland = (node: IdsPart): boolean => typeof node === 'string'
  ? mainlandCues.has(node)
  : isNode(node) && node.parts.some(impliesMainland)
type StrokeEngine = Pick<typeof self, 'encode' | 'prepare'>
let otherEngine: StrokeEngine | undefined
const engineFor = (wanted: StrokeStandard): StrokeEngine => wanted === standard ? self : otherEngine ??= createDeriver(T, wanted)

/** Complete code for an already prepared tree. */
function encode(method: ShapeMethod, node: IdsPart): string | null {
  switch (method) {
    case 'cj5': return deriveCangjie(node)?.code ?? null
    case 'wb86': return deriveWubi(node)
    case '4c': return deriveFourCorner(node)
    case 'ashide': return deriveAshide(node)
    case 'stroke': return deriveStrokeDigits(node)
    case 'zm': { const roots = zhengmaRoots(node); return roots && encodeZhengma(roots) }
    case 'array30': return deriveRootCode(node, 'array')
    case 'dayi4': return deriveRootCode(node, 'dayi')
  }
}

/** Bounded, distinct IME hypotheses; the primary prediction is always first. */
function deriveShapeCodeCandidates(ids: string, maxPerMethod = 3): Record<ShapeMethod,string[]> {
  const limit = Number.isFinite(maxPerMethod) ? Math.max(1,Math.min(16,Math.floor(maxPerMethod))) : 3
  const out = Object.fromEntries(SHAPE_METHODS.map(m=>[m,[] as string[]])) as Record<ShapeMethod,string[]>
  const primary = deriveShapeCodes(ids)
  for (const {method,code} of primary) out[method].push(code)
  if (limit===1 || !primary.length) return out
  function add(method:ShapeMethod, code:string | null | undefined) {
    if (code && out[method].length && out[method].length<limit && !out[method].includes(code)) out[method].push(code)
  }
  const parsed=parse(composeKeepingShapes(ids).replace(/\s+/gu,''))
  if (parsed.problem || !isNode(parsed.tree)) return out
  const node=parsed.tree
  // 識別碼 uses one of three structure classes for the same final stroke.
  const wb=wbRootsOf(prepare(node,'wb86'))
  if (wb && wb.roots.length>=2 && wb.roots.length<4) for (const key of SHIBIE[wb.lastStroke] ?? []) add('wb86',wb.roots+key)
  const variants:string[]=[]
  if (node.op==='⿻') {
    variants.push('⿰'+node.parts.map(serializeIds).join(''),'⿰'+[...node.parts].reverse().map(serializeIds).join(''))
  }
  // The other national stroke standard is always a plausible alternative.
  if (T.mainland) for (const engine of [engineFor('taiwan'), engineFor('mainland')]) add('stroke', engine.encode('stroke', engine.prepare(node, 'stroke')))
  // Region-sensitive forms retain their distinctions in the primary API.
  for (const [a,b] of [['戶','户'],['朩','木'],['⺼','月'],['⻌','辶'],['⻍','辶'],['⺾','艹'],['⺿','艹']]) {
    if (ids.includes(a)) variants.push(ids.replaceAll(a,b))
    else if (ids.includes(b)) variants.push(ids.replaceAll(b,a))
  }
  if (variants.length) {
    alternateRegions ??= createDeriver({...T,regional:{}})
    for (const variant of [ids,...variants].slice(0,9)) for (const {method,code} of alternateRegions.deriveShapeCodes(variant)) add(method,code)
  }
  // The unlearned frame ordering and corner channels remain plausible alternatives.
  if (/[⿴⿵⿶⿷⿸⿹⿺]/u.test(ids)) {
    alternateFrames ??= createDeriver({...T,frames:{},corners:{}})
    for (const {method,code} of alternateFrames.deriveShapeCodes(ids)) add(method,code)
    const key=frameKey(node)
    const alternatives:Tables['frames']={}
    for (const method of SHAPE_METHODS) {
      const rule=T.frames?.[method]?.[key]
      if (rule) alternatives[method]={[key]:{...rule,open:rule.close,close:rule.open}}
    }
    if (Object.keys(alternatives).length) for (const {method,code} of createDeriver({...T,frames:alternatives}).deriveShapeCodes(ids)) add(method,code)
  }
  return out
}
let alternateRegions: {deriveShapeCodes: (ids:string)=>DerivedShapeCode[]} | undefined
let alternateFrames: {deriveShapeCodes: (ids:string)=>DerivedShapeCode[]} | undefined

const self = { encode, prepare }
return { deriveShapeCodes, deriveShapeCodeCandidates, encode, prepare,
  componentCode: (method: ShapeMethod, node: IdsPart): string | null => {
    const expanded = prepare(node,method)
    if (method === 'cj5') return deriveCangjie(expanded)?.code ?? null
    if (method === 'wb86') return wbRootsOf(expanded)?.roots ?? null
    if (method === '4c') return deriveFourCorner(expanded)
    if (method === 'ashide') return deriveAshide(expanded)
    if (method === 'stroke') return deriveStrokeLetters(expanded)
    if (method === 'zm') return zhengmaRoots(expanded)?.join(' ') ?? null
    return deriveRootCode(expanded,method === 'array30' ? 'array' : 'dayi')
  }, zhengmaRoots: (node: IdsPart) => zhengmaRoots(prepare(node,'zm')), cangjie: (node: IdsPart) => deriveCangjie(prepare(node,'cj5')), stroke: deriveStrokeLetters, wubiRoots: (node: IdsPart) => wbRootsOf(prepare(node,'wb86')) }
}

const defaultDeriver = createDeriver(unpackTables(shapeTables as PackedTables))
export const deriveShapeCodes = defaultDeriver.deriveShapeCodes
export const deriveShapeCodeCandidates = defaultDeriver.deriveShapeCodeCandidates

/** Derive deduplicated shape codes across all IDS descriptions of a record. */
export function deriveShapeCodesForIds(idsList: readonly string[]): DerivedShapeCode[] {
  const seen = new Set<string>()
  const out: DerivedShapeCode[] = []
  for (const ids of idsList) {
    for (const item of deriveShapeCodes(ids)) {
      const key = `${item.method}\t${item.code}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(item)
    }
  }
  return out
}

export type ResolvedShapeCode = DerivedShapeCode & { manual: boolean }

/** Merge manual `shape_code` overrides with IDS-derived codes: manual entries replace derived ones per method. */
export function resolveShapeCodes(idsList: readonly string[], overrides: readonly DerivedShapeCode[] = []): ResolvedShapeCode[] {
  const overriddenMethods = new Set(overrides.map(item => item.method))
  const seen = new Set<string>()
  const out: ResolvedShapeCode[] = []
  for (const item of overrides) {
    const key = `${item.method}\t${item.code}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ...item, manual: true })
  }
  for (const item of deriveShapeCodesForIds(idsList)) {
    if (overriddenMethods.has(item.method)) continue
    const key = `${item.method}\t${item.code}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ...item, manual: false })
  }
  return out
}

/** Resolve search-index codes: manual overrides replace derived codes per method, while non-overridden methods index up to `maxPerMethod` plausible candidates. */
export function resolveShapeCodeIndex(idsList: readonly string[], overrides: readonly DerivedShapeCode[] = [], maxPerMethod = 2): DerivedShapeCode[] {
  const overriddenMethods = new Set(overrides.map(item => item.method))
  const seen = new Set<string>()
  const out: DerivedShapeCode[] = []
  const push = (method: ShapeMethod, code: string) => {
    const key = `${method}\t${code}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ method, code })
  }
  for (const item of overrides) push(item.method, item.code)
  for (const ids of idsList) {
    const candidates = deriveShapeCodeCandidates(ids, maxPerMethod)
    for (const method of SHAPE_METHODS) {
      if (overriddenMethods.has(method)) continue
      for (const code of candidates[method]) push(method, code)
    }
  }
  return out
}
