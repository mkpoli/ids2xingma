// Label-free fallback decompositions from ids-input's ids-corpus.json.gz.
// Raw CHISE and BabelStone files are never read directly.
import { idsMap, idsAlternatives, heldOutLabels } from './shape-sources'

export function readComponentSources(): Map<string, string[]> {
  return idsAlternatives
}

/** Exclude same-description aliases across primary and alternative corpus descriptions. */
export function componentHoldoutAliases(alternatives: Map<string, string[]>) {
  const descriptions = new Set<string>()
  for (const ch of heldOutLabels) {
    const ids = idsMap.get(ch)
    if (ids) descriptions.add(ids)
    for (const seq of alternatives.get(ch) ?? []) descriptions.add(seq)
  }
  const excluded = new Set(heldOutLabels)
  for (const [ch, seq] of idsMap) if (descriptions.has(seq)) excluded.add(ch)
  for (const [ch, seqs] of alternatives) if (seqs.some(seq => descriptions.has(seq))) excluded.add(ch)
  return excluded
}
