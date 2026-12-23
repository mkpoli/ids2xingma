import { isNode, parse, type Part } from 'ids-input'
import { createDeriver, serializeIds, type StrokeStandard, type Tables } from '../../src/derive'
import { SHAPE_METHODS, type ShapeMethod } from '../../src/methods'

type Example = { ids: string; ch: string }
type Labels = Record<ShapeMethod, Map<string, string[]>>
type Case = { tree: Part; truth: string[] }
// Chosen on the validation split. Rare components cost little when wrong, so one net gain suffices.
const PASSES = 2, SHORTLIST = 15, SAMPLE = 40, MAX_CASES = 400, CUE_RATIO = 0.7

const MARK = '\u0001'
const slices = (code: string, max: number) => {
  const out: string[] = []
  for (let i = 0; i < code.length; i++) for (let n = 1; n <= max && i + n <= code.length; n++) out.push(code.slice(i, i + n))
  return out
}
function segmentations(code: string): string[] {
  if (code.length <= 1) return [code]
  return [code, ...[1, 2, 3].flatMap(n => n < code.length ? segmentations(code.slice(n)).map(rest => `${code.slice(0, n)} ${rest}`) : [])]
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1])))
    row = next
  }
  return row[b.length]
}

/** Occurrences of leaves and small subtrees, with the position each fills in its parent. */
function occurrences(node: Part, pos: string, out: Map<string, Set<string>>) {
  const name = serializeIds(node)
  if (pos && [...name].length <= 5) {
    const seen = out.get(name) ?? new Set<string>()
    seen.add(pos); out.set(name, seen)
  }
  if (isNode(node)) node.parts.forEach((p: Part, i: number) => occurrences(p, node.op + i, out))
}

/**
 * Coordinate ascent over component values. Each candidate replaces one component's
 * value and is scored by complete codes over every training compound containing it.
 */
export function tuneTables(t: Tables, examples: Example[], labels: Labels) {
  t.tuned ??= {}
  for (const method of SHAPE_METHODS) {
    if (method !== 'stroke') { t.tuned[method] = tuneMethod(t, examples, labels, method); continue }
    // rime-stroke follows Taiwan forms through Extension C and mainland forms afterwards.
    const mainland = (e: Example) => e.ch.codePointAt(0)! >= 0x2B740
    t.tuned.stroke = tuneMethod(t, examples.filter(e => !mainland(e)), labels, method)
    t.mainland = { stroke: {}, cues: '' }
    t.mainland.stroke = tuneMethod(t, examples.filter(mainland), labels, method, 'mainland')
    t.mainland.cues = mainlandCues(t, examples, labels.stroke)
  }
}

/** Components whose compounds follow the mainland standard whenever the standards disagree. */
function mainlandCues(t: Tables, examples: Example[], labels: Map<string, string[]>) {
  const engines = [createDeriver(t), createDeriver(t, 'mainland')], votes = new Map<string, [number, number]>()
  for (const { ch, ids } of examples) {
    const truth = labels.get(ch)?.map(code => code.replace(/[hspnz]/g, c => String('hspnz'.indexOf(c) + 1))), p = parse(ids)
    if (!truth || p.problem || !isNode(p.tree)) continue
    const [taiwan, mainland] = engines.map(e => truth.includes(e.encode('stroke', e.prepare(p.tree, 'stroke')) ?? ''))
    if (taiwan === mainland) continue
    for (const c of new Set<string>(ids)) if (!/[\u2FF0-\u2FFF]/.test(c)) {
      const v = votes.get(c) ?? [0, 0]; v[mainland ? 1 : 0]++; votes.set(c, v)
    }
  }
  return [...votes].filter(([, [a, b]]) => b >= 2 && b / (a + b) >= CUE_RATIO).map(([c]) => c).sort().join('')
}

function tuneMethod(t: Tables, examples: Example[], labels: Labels, method: ShapeMethod, standard: StrokeStandard = 'taiwan') {
  const trees = examples.flatMap(({ ch, ids }) => {
    const p = parse(ids)
    return !p.problem && isNode(p.tree) ? [{ ch, tree: p.tree as Part }] : []
  })
  {
    const table: Record<string, string> = standard === 'mainland' ? t.mainland!.stroke : t.tuned![method] ??= {}
    const engine = createDeriver(t, standard)
    const digits = (code: string) => method === 'stroke' ? code.replace(/[hspnz]/g, c => String('hspnz'.indexOf(c) + 1)) : code
    const letters = (code: string) => method === 'stroke' ? code.replace(/[1-5]/g, c => 'hspnz'[Number(c) - 1]) : code
    const cases: Case[] = trees.flatMap(({ ch, tree }) => {
      const truth = labels[method].get(ch)
      return truth?.length ? [{ tree, truth: truth.map(digits) }] : []
    })
    const derive = (c: Case) => engine.encode(method, engine.prepare(c.tree, method))
    const right = (c: Case) => { const code = derive(c); return code !== null && c.truth.includes(code) }

    for (let pass = 0; pass < PASSES; pass++) {
      const groups = new Map<string, { pos: string; name: string; cases: Case[] }>()
      for (const c of cases) {
        const found = new Map<string, Set<string>>()
        occurrences(c.tree, '', found)
        occurrences(engine.prepare(c.tree, method), '', found)
        for (const [name, positions] of found) for (const pos of ['', ...positions]) {
          const group = groups.get(pos + name) ?? { pos, name, cases: [] }
          group.cases.push(c); groups.set(pos + name, group)
        }
      }
      // General values settle before positional exceptions; frequent components first.
      const ordered = [...groups]
        .sort((a, b) => Number(!!a[1].pos) - Number(!!b[1].pos) || b[1].cases.length - a[1].cases.length || (a[0] < b[0] ? -1 : 1))
      for (const [key, group] of ordered) {
        const step = Math.max(1, Math.ceil(group.cases.length / MAX_CASES))
        const rows = group.cases.filter((_, i) => i % step === 0)
        const before = rows.map(right), wrong = rows.filter((_, i) => !before[i])
        if (!wrong.length) continue
        const previous = table[key]
        const tryValue = (value: string, over: Case[]) => {
          table[key] = value
          let n = 0
          for (const c of over) if (right(c)) n++
          if (previous === undefined) delete table[key]; else table[key] = previous
          return n
        }
        const votes = new Map<string, number>()
        const sampleStep = Math.max(1, Math.ceil(wrong.length / SAMPLE))
        const named = parse(group.name).tree, component: Part = isNode(named) ? named : group.name
        const current = engine.componentCode(method, component)
        for (const c of wrong.filter((_, i) => i % sampleStep === 0)) {
          for (const value of candidates(c, current)) {
            if (value !== previous && tryValue(value, [c])) votes.set(value, (votes.get(value) ?? 0) + 1)
          }
        }
        const baseline = before.filter(Boolean).length
        // Equally supported values: prefer the one closest to the inferred value.
        const distance = (value: string) => current ? editDistance(value, current) : 0
        let best = baseline, chosen: string | undefined
        for (const [value] of [...votes].sort((a, b) => b[1] - a[1] || distance(a[0]) - distance(b[0]) || a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1)).slice(0, SHORTLIST)) {
          const score = tryValue(value, rows)
          if (score > best) { best = score; chosen = value }
        }
        // A sampled winner must also gain over the whole group.
        if (chosen !== undefined && (step === 1 || tryValue(chosen, group.cases) > group.cases.filter(right).length)) table[key] = chosen

        function candidates(c: Case, current: string | null): Set<string> {
          const out = new Set<string>()
          if (method === 'stroke') {
            // A marker locates the component inside the composed sequence.
            table[key] = MARK
            const marked = engine.stroke(engine.prepare(c.tree, method))
            if (previous === undefined) delete table[key]; else table[key] = previous
            const at = marked?.split(MARK)
            if (at?.length !== 2) return out
            const [head, tail] = at.map(digits)
            for (const code of c.truth) if (code.length < 32 && code.length > head.length + tail.length && code.startsWith(head) && code.endsWith(tail)) out.add(letters(code.slice(head.length, code.length - tail.length)))
            return out
          }
          for (const code of c.truth) {
            if (method === '4c') {
              out.add(code)
              if (current) for (let i = 0; i < 4; i++) out.add(current.slice(0, i) + code[i] + current.slice(i + 1))
            } else if (method === 'zm') {
              for (const slice of slices(code, 4)) for (const s of segmentations(slice)) if (!/[a-z]{4}/.test(s)) out.add(s)
            } else if (method === 'wb86') {
              const [roots, stroke] = [current ?? '', engine.wubiRoots(component)?.lastStroke ?? '']
              if (roots) for (const s of 'hspnz') out.add(`${roots}/${s}`)
              for (const slice of slices(code, 4)) for (const s of stroke ? [stroke] : 'hspnz') out.add(`${slice}/${s}`)
            } else for (const slice of slices(code, 5)) out.add(slice)
          }
          return out
        }
      }
    }
    return Object.fromEntries(Object.entries(table).sort(([a], [b]) => a < b ? -1 : 1))
  }
}
