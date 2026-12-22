# ids2xingma

Derive Chinese character shape codes (形碼) from Ideographic Description Sequences (IDS) across eight input methods. Predictions are inferred from component shapes and structure; manual overrides can supply attested codes.

## Accuracy

Strict 20% held-out CHISE IDS benchmark: **19,634 test characters**, 78,452 training characters, and 83 additional same-IDS aliases excluded from training. Every labelled test character counts, including missing predictions; an exact match accepts any listed source alternative, with Five-Stroke sequences capped at the API's 32 digits.

| Method | Labelled test characters | Exact | Accuracy |
| --- | ---: | ---: | ---: |
| Array30 (`array30`, 行列三〇) | 17,704 | 16,054 | **90.68%** |
| Cangjie 5 (`cj5`, 倉頡五代) | 19,614 | 17,440 | **88.92%** |
| Dayi 4 (`dayi4`, 大易四碼) | 2,487 | 2,202 | **88.54%** |
| Ashide (`ashide`, 葦手入力) | 4,022 | 3,493 | **86.85%** |
| Wubi 86 (`wb86`, 五筆86) | 19,478 | 16,909 | **86.81%** |
| Four-Corner (`4c`, 四角號碼) | 6,835 | 5,930 | **86.76%** |
| Zhengma (`zm`, 鄭碼) | 15,312 | 13,238 | **86.46%** |
| Five-Stroke (`stroke`, 五筆畫) | 19,564 | 14,821 | **75.76%** |

The Cangjie and Wubi sources include the Unicode 18 extensions. [Machine-readable results and source checksums](reports/final.json) record the 2026-12-23 run; the compact component tables occupy **1,238,737 bytes** of the 1,500,000-byte limit.

## Usage

```sh
bun install
bun run cli "⿰氵青" --json
bun run cli "⿺辶首"
bun test
bun run check
```

```ts
import { deriveShapeCodes, resolveShapeCodes } from 'ids2xingma'

deriveShapeCodes('⿰木木')
// cj5:dd, wb86:ssy, 4c:4499, ashide:ホホ,
// stroke:12341234, zm:ffvv, array30:vv, dayi4:ii

resolveShapeCodes(['⿰氵青'], [{ method: 'ashide', code: 'シキヘタ' }])
```

Queries accept method prefixes such as `zm:VCQ`, `ar:cru`, `dy:xfj`, and `stroke:hspnz`. Input to derivation must be a complete supported IDS; bare characters require a decomposition first.

## Rebuilding and verification

The builder reads cached dictionaries from `HAN_INPUT_CACHE` (default: the sibling `han-input/cache` directory), plus `cangjie_u18_102859.txt` and `wubi_u18_101870.txt` from `SHAPE_U18_DIR` (default: `/mnt/l/Downloads`). It excludes labels and phrase stems belonging to test characters or their same-IDS aliases before learning component tables; the isolation check replaces every excluded label with poison and requires an identical rebuild.

```sh
bun scripts/build-tables.ts
bun test
bun run check
bun scripts/check-isolation.ts
bun scripts/benchmark.ts --output reports/final.json
```

For development, `SHAPE_VALIDATION=1` selects a separate 20% validation subset from the primary training pool while continuing to exclude the primary test set:

```sh
SHAPE_VALIDATION=1 bun scripts/build-tables.ts --output /tmp/shape-validation.json
SHAPE_VALIDATION=1 bun scripts/benchmark.ts --tables /tmp/shape-validation.json
```

## Component rules

Zhengma preserves boundaries between one-, two-, and three-letter roots, combining two roots within the four-letter budget, retaining the first root's full code for three roots, and using the penultimate and last roots for longer sequences. Two one-letter roots receive `vv` padding; enclosing components precede their contents.[^rules]

Phrase stems supply candidate root forms; complete training-compound codes refine their boundaries. Wubi learns separate left/top root forms and discriminator strokes; Five-Stroke retains positional stroke sequences and enclosure ordering.

## Sources

The cached files' SHA-256 checksums are recorded in the benchmark report; upstream branches may change. U18 files are locally supplied supplements with uncertain upstream attribution, and disagreements between dictionary versions and IDS shapes remain in the benchmark.

| Data or rule | Attribution and source |
| --- | --- |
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
