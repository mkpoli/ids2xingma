# ids2xingma

Derive Chinese character shape codes (形碼) from Ideographic Description Sequences (IDS) across eight input methods. Predictions are inferred from component shapes and structure; manual overrides can supply attested codes.

## Accuracy

Strict 20% held-out CHISE IDS benchmark: **19,634 test characters**, with the original 78,452-character training split. Training excludes 83 same-CHISE-IDS aliases and 241 additional aliases found in supplemental descriptions. Every labelled test character counts, including missing predictions; exact matches accept any source alternative, and stroke sequences use the API’s 32-digit limit.

| Method | Labelled | Top-1 | Missing | Top-3 recall | Candidates/char |
| --- | ---: | ---: | ---: | ---: | ---: |
| `array30` | 17,704 | 92.22% | 209 | 92.22% | 1.01 |
| `cj5` | 19,614 | 89.80% | 147 | 89.88% | 1.06 |
| `dayi4` | 2,487 | 92.68% | 86 | 92.68% | 0.97 |
| `ashide` | 4,022 | 91.25% | 28 | 91.25% | 1.05 |
| `wb86` | 19,478 | 87.45% | 106 | 87.79% | 1.49 |
| `4c` | 6,835 | 90.36% | 64 | 90.46% | 1.05 |
| `zm` | 15,312 | 86.93% | 173 | 86.93% | 0.99 |
| `stroke` | 19,564 | 76.20% | 217 | 77.56% | 1.08 |

[Before/after results](reports/failure-clusters.md) and [source checksums](reports/clusters-after.json) record the 2026-12-23 evaluation. Candidate averages include abstentions as zero; methods with fewer than three plausible alternatives return fewer candidates. The table budget is 1,600,000 uncompressed bytes.

## Usage

```sh
bun install
bun run cli "⿰氵青" --json
bun run cli "⿺辶首"
bun test
bun run check
```

```ts
import { deriveShapeCodes, deriveShapeCodeCandidates, resolveShapeCodes } from 'ids2xingma'

deriveShapeCodes('⿰木木')
// cj5:dd, wb86:ssy, 4c:4499, ashide:ホホ,
// stroke:12341234, zm:ffvv, array30:vv, dayi4:ii

deriveShapeCodeCandidates('⿰木木', 3).wb86
// ['ssy', 'ssu', 'ssi']

resolveShapeCodes(['⿰氵青'], [{ method: 'ashide', code: 'シキヘタ' }])
```

Queries accept method prefixes such as `zm:VCQ`, `ar:cru`, `dy:xfj`, and `stroke:hspnz`. Complete supported IDS are accepted; bare components return whichever methods have a component code. Wubi requires a structured IDS.

## Rebuilding and verification

The builder reads cached dictionaries from `HAN_INPUT_CACHE` (default: the sibling `han-input/cache` directory), plus the U18 files from `SHAPE_U18_DIR` (default: `/mnt/l/Downloads`). Optional `babelstone-ids.tsv.gz` and `ids-corpus.json.gz` files come from `SHAPE_IDS_DIR` (default: the sibling `ids-input/data` directory under the user’s projects root); they supply bounded leaf decompositions without changing the CHISE split. Missing supplemental files disable that fallback and are reflected in the source checksums.

```sh
bun scripts/build-tables.ts --holdout
bun scripts/benchmark.ts --output reports/clusters-after.json
bun scripts/check-isolation.ts
bun test
bun run check
bun scripts/build-tables.ts --production
bun test
bun run check
bun scripts/check-isolation.ts
```

The default build is `--holdout`; `--production` uses all available training labels. Benchmarking rejects production tables; use `bun scripts/build-tables.ts --holdout --output /tmp/shape-holdout.json` followed by `bun scripts/benchmark.ts --tables /tmp/shape-holdout.json` to evaluate while retaining the production artifact. The isolation check verifies a clean production rebuild when applicable, then requires identical strict-holdout tables after poisoning every excluded label and phrase stem.

For development, `SHAPE_VALIDATION=1` selects a separate 20% validation subset from the primary training pool while continuing to exclude the primary test set:

```sh
SHAPE_VALIDATION=1 bun scripts/build-tables.ts --output /tmp/shape-validation.json
SHAPE_VALIDATION=1 bun scripts/benchmark.ts --tables /tmp/shape-validation.json
```

## Component rules

Zhengma preserves boundaries between one-, two-, and three-letter roots, combining two roots within the four-letter budget, retaining the first root's full code for three roots, and using the penultimate and last roots for longer sequences. Two one-letter roots receive `vv` padding; frame-specific rules split enclosing roots around their contents where training compounds support that ordering.[^rules]

`deriveShapeCodeCandidates(ids, maxPerMethod = 3)` returns every method with a distinct, ordered array; empty arrays represent abstentions. Index zero equals the primary code from `deriveShapeCodes`, and the limit is clamped to 1–16 (non-finite values use 3). Alternatives cover discriminator structure, overlap ordering, regional forms, and frame/corner rules without changing the single-code API.

Frame rules require at least four training examples, two more exact matches than the baseline, and 75% exact agreement. Regional substitutions require four examples, a three-match gain, and 80% agreement; simplified and traditional roots retain their scheme-specific distinctions. Recursive fallback preserves known positional roots and bounds depth, cycles, and expansion work.

Phrase stems supply candidate root forms; complete training-compound codes refine their boundaries. Wubi learns separate left/top root forms and discriminator strokes; Five-Stroke retains positional stroke sequences and enclosure ordering.

## Sources

The cached files' SHA-256 checksums are recorded in the benchmark report; upstream branches may change. U18 files are locally supplied supplements with uncertain upstream attribution, and disagreements between dictionary versions and IDS shapes remain in the benchmark.

| Data or rule | Attribution and source |
| --- | --- |
| Supplemental IDS | Andrew West, [BabelStone IDS](https://www.babelstone.co.uk/CJK/IDS.TXT), 2025-06-27; cached shared corpus compiled 2026-11-04, retaining source provenance; unresolved/private-use descriptions are excluded |
| IDS decompositions | CHISE project, [IDS dataset](https://gitlab.chise.org/CHISE/ids), cached snapshot accessed 2026-12-23 |
| Cangjie 5 | Rime contributors, [rime-cangjie](https://github.com/rime/rime-cangjie), cached base and extended dictionaries |
| Wubi 86 | Rime contributors, [rime-wubi](https://github.com/rime/rime-wubi), cached Wubi86 dictionary |
| Four-Corner | Chinese Open Desktop contributors, [4corner.cin](https://github.com/chinese-opendesktop/cin-tables/blob/master/4corner.cin), cached snapshot |
| Ashide v5 | Nakayama, [decomposition rules](https://ashide.otodo.net/setumei/bunkai.html), 2021; cached `ashide050.txt` |
| Five-Stroke | Rime contributors, [rime-stroke](https://github.com/rime/rime-stroke), cached stroke dictionary |
| Zhengma dictionary | GONG Chen's Rime conversion of Yu Yuwei's table, [lotem/rime-zhengma](https://github.com/lotem/rime-zhengma), dictionary version 1.0; source header credits ZhongYi and contributing table authors |
| Zhengma primary roots | loyalpartner, [Zhengma Sky root-chart transcription](https://gist.github.com/loyalpartner/e5bbe8e9762d6990b98e), 2015-08-29; unofficial transcription, some shapes use private-use characters |
| Array30 | Terry Tsang / Jiehong Ma and Rime contributors, [rime-array](https://github.com/rime/rime-array), dictionary version 2.0; gontera, [v2023-1.0 release](https://github.com/gontera/array30/releases/tag/v2023-1.0), selector conventions |
| Dayi 4 | Chia-Hsien, [RimeDayi](https://github.com/chiahsien/RimeDayi), cached Dayi4 dictionary |

[^rules]: 朱宇浩, [常见形码输入方案编码规则](https://zhuyuhao.com/yu/zht/docs/coding.html), 2023-06-07, Zhengma and Wubi sections; Wikibooks contributors, [郑码输入法/取码](https://zh.wikibooks.org/wiki/郑码输入法/取码), accessed 2026-12-23, enclosure ordering. These are secondary descriptions checked against training-dictionary codes.
