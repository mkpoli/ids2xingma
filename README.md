# ids2xingma

Derive Chinese character shape codes (形碼) from Ideographic Description Sequences (IDS) or Han characters across five input methods:

- **Cangjie 5** (`cj5`, 倉頡五代)
- **Wubi 86** (`wb86`, 五筆 86)
- **Four-Corner** (`4c`, 四角號碼)
- **Ashide** (`ashide`, 葦手入力)
- **Five-Stroke** (`stroke`, 五筆畫)

## Accuracy

### Strict 20% held-out CHISE IDS benchmark (19,634 characters, held-out labels excluded from tables)

| Method | Exact |
| --- | ---: |
| Ashide (`ashide`) | 87.00% |
| Four-Corner (`4c`) | 85.21% |
| Cangjie 5 (`cj5`) | 82.97% |
| Wubi 86 (`wb86`) | 82.24% |
| Five-Stroke (`stroke`) | 72.44% |

### Unicode 18.0 full tables (Extensions A–J included)

| Table | With IDS | Derived | Exact over derived | 3-key prefix |
| --- | ---: | ---: | ---: | ---: |
| Cangjie U18 (102,859) | 98,052 | 94,943 | **85.68%** | 89.27% |
| Wubi U18 (101,869) | 97,376 | 96,311 | **80.04%** | 85.00% |

## Usage

```sh
bun install
bun run cli "⿰氵⿰木木"
bun run cli "⿺辶首" --json
bun test
```

```ts
import { deriveShapeCodes, resolveShapeCodes } from 'ids2xingma'

deriveShapeCodes('⿰氵青')
// [
//   { method: 'cj5', code: 'eqmb' },
//   { method: 'wb86', code: 'igeg' },
//   { method: '4c', code: '3512' },
//   { method: 'ashide', code: '...' },
//   { method: 'stroke', code: '...' },
// ]
```
