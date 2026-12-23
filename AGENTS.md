# ids2xingma

## IDS source policy

- Always use `ids-input`'s compiled corpus (`ids-corpus.json.gz`) as the sole IDS source.
- Never load raw CHISE (`IDS-UCS-*.txt`) or BabelStone (`babelstone-ids.tsv*`) files directly in scripts, tests, or benchmarks.
