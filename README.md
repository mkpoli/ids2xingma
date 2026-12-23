# ids2xingma

Derive Chinese character shape codes (形碼) from Ideographic Description Sequences (IDS). Give it `⿰氵青` and it returns the codes for 清 in eight input methods. It also works for characters that have no Unicode code point.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/composition-dark.png">
  <img src="docs/images/composition-light.png" width="920" alt="The character 清 described as ⿰氵青, with its code in each of eight input methods. Shading marks the keys contributed by 氵.">
</picture>

The shaded keys come from 氵 and the blue keys from 青. The grey Wubi key identifies the final stroke and layout.

## Methods

| Method | ID | Query prefixes | Keys | Longest code | `⿰氵青` |
| --- | --- | --- | --- | ---: | --- |
| Cangjie 5 (倉頡五代) | `cj5` | `cj:` `cangjie:` `倉頡:` | a–z | 5 | `eqmb` |
| Wubi 86 (五笔86) | `wb86` | `wb:` `wubi:` `五笔:` | a–y | 4 | `igeg` |
| Zhengma (郑码) | `zm` | `zm:` `zhengma:` `郑码:` | a–z | 4 | `vcq` |
| Array 30 (行列30) | `array30` | `ar:` `array:` `行列:` | a–z ; , . / | 4 | `cru` |
| Dayi 4 (大易四碼) | `dayi4` | `dy:` `dayi:` `大易:` | a–z 0–9 ; , . / | 4 | `xfj` |
| Four-Corner (四角號碼) | `4c` | `4c:` `fc:` `四角:` | 0–9 | 4 | `3512` |
| Ashide v5 (葦手) | `ashide` | `as:` `ashide:` `葦手:` | ア–ン | 5 | `シキヘタ` |
| Five-Stroke (五筆畫) | `stroke` | `st:` `stroke:` `筆畫:` | 1–5 or h s p n z | 32 | `44411213511` |

Derived codes are predictions. Where an attested code is known, pass it as an override.

## Usage

```sh
bun add github:mkpoli/ids2xingma
```

```ts
import { deriveShapeCodes, deriveShapeCodeCandidates, parseShapeQuery, resolveShapeCodes } from 'ids2xingma'

deriveShapeCodes('⿰氵青')
// [{ method: 'cj5', code: 'eqmb' }, { method: 'wb86', code: 'igeg' }, …]

deriveShapeCodeCandidates('⿰木木', 3).wb86
// ['ssy', 'ssu', 'ssi']

parseShapeQuery('zm:VCQ')
// { method: 'zm', code: 'vcq' }

// An override replaces the derived code for its method.
resolveShapeCodes(['⿰氵青'], [{ method: 'ashide', code: 'シキヘタ' }])
```

`ids2xingma/methods` exports the method list and query parsing without the code tables, for use in browsers.

From a checkout:

```sh
bun install
bun run cli "⿰氵青"
bun run cli "⿺辶首" --json
```

The input must be a complete IDS. A single character such as `木` returns no codes, as do `⿼`, `⿽`, `⿾` and `⿿`.

## Accuracy

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/accuracy-dark.png">
  <img src="docs/images/accuracy-light.png" width="920" alt="Held-out accuracy by method. Seven methods score between 90.3% and 96.2%; Five-Stroke scores 76.3%, or 89.5% within the first three candidates.">
</picture>

Strict 20% held-out `ids-input` corpus benchmark: **20,398 test characters**, with **81,387 training characters** from `ids-corpus.json.gz`. Training excludes 203 same-IDS aliases and 351 additional aliases across alternative corpus descriptions. Every labelled test character counts, including missing predictions; exact matches accept any source alternative, and stroke sequences use the API’s 32-digit limit.

| Method | Labelled | Top-1 | Missing | Top-3 recall | Candidates/char |
| --- | ---: | ---: | ---: | ---: | ---: |
| `dayi4` | 2,578 | 96.20% | 12 | 96.20% | 1.06 |
| `array30` | 18,497 | 94.23% | 2 | 94.25% | 1.05 |
| `ashide` | 4,176 | 92.82% | 9 | 92.82% | 1.01 |
| `4c` | 7,026 | 91.93% | 5 | 91.99% | 1.06 |
| `zm` | 16,010 | 91.04% | 5 | 91.07% | 1.07 |
| `cj5` | 20,392 | 90.58% | 9 | 90.66% | 1.07 |
| `wb86` | 20,295 | 90.30% | 3 | 90.61% | 1.51 |
| `stroke` | 20,384 | 76.34% | 9 | 89.54% | 1.58 |

Stroke labels mix two national standards: the source follows Taiwan forms through Extension C and mainland forms from Extension D onwards. An IDS rarely settles which applies, so the second candidate carries the other standard.

Candidate averages include abstentions as zero; methods with fewer than three plausible alternatives return fewer candidates. The table budget is 1,600,000 uncompressed bytes.

## Rebuilding and verification

The builder reads cached dictionaries from `HAN_INPUT_CACHE` (default: the sibling `han-input/cache` directory), plus the U18 files from `SHAPE_U18_DIR` (default: `/mnt/l/Downloads`). IDS decompositions come solely from `ids-input`’s compiled `ids-corpus.json.gz` in `SHAPE_IDS_DIR` (default: the sibling `ids-input/data` directory, falling back to `node_modules/ids-input/data`); raw CHISE and BabelStone files are never read directly.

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
CHROME=<chrome> bun scripts/render-figures.ts
```

The last command redraws the images above from the deriver and the accuracy table. The default build is `--holdout`; `--production` uses all available training labels. Benchmarking rejects production tables; use `bun scripts/build-tables.ts --holdout --output /tmp/shape-holdout.json` followed by `bun scripts/benchmark.ts --tables /tmp/shape-holdout.json` to evaluate while retaining the production artifact. The isolation check verifies a clean production rebuild when applicable, then requires identical strict-holdout tables after poisoning every excluded label and phrase stem.

For development, `SHAPE_VALIDATION=1` selects a separate 20% validation subset from the primary training pool while continuing to exclude the primary test set:

```sh
SHAPE_VALIDATION=1 bun scripts/build-tables.ts --output /tmp/shape-validation.json
SHAPE_VALIDATION=1 bun scripts/benchmark.ts --tables /tmp/shape-validation.json
```

## Component rules

Zhengma preserves boundaries between one-, two-, and three-letter roots, combining two roots within the four-letter budget, retaining the first root's full code for three roots, and using the penultimate and last roots for longer sequences. Two one-letter roots receive `vv` padding; frame-specific rules split enclosing roots around their contents where training compounds support that ordering.[^rules]

`deriveShapeCodeCandidates(ids, maxPerMethod = 3)` returns every method with a distinct, ordered array; empty arrays represent abstentions. Index zero equals the primary code from `deriveShapeCodes`, and the limit is clamped to 1–16 (non-finite values use 3). Alternatives cover discriminator structure, overlap ordering, regional forms, and frame/corner rules without changing the single-code API.

Frame rules require at least four training examples, two more exact matches than the baseline, and 75% exact agreement. Regional substitutions require four examples, a three-match gain, and 80% agreement; simplified and traditional roots retain their scheme-specific distinctions. Recursive fallback preserves known positional roots and bounds depth, cycles, and expansion work. Main-block characters with a corpus decomposition are covered even when no encoded character contains them. Rarer components are listed in `scripts/data/rare-components.txt`; add one there and rebuild to support it.

After these rules, each component value is tuned against complete training codes. A replacement, general or specific to one position, is accepted only when it raises exact matches across the training compounds containing that component.

Phrase stems supply candidate root forms; complete training-compound codes refine their boundaries. Wubi learns separate left/top root forms and discriminator strokes; Five-Stroke retains positional stroke sequences and enclosure ordering.

## Sources

The cached files' SHA-256 checksums are recorded in the benchmark report; upstream branches may change. U18 files are locally supplied supplements with uncertain upstream attribution, and disagreements between dictionary versions and IDS shapes remain in the benchmark.

| Data or rule | Attribution and source |
| --- | --- |
| IDS corpus | `ids-input` compiled corpus (`data/ids-corpus.json.gz`), retaining source provenance; unresolved/private-use descriptions are excluded |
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
