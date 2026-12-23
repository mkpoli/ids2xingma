import type { Tables } from './derive'

/** Tables keyed by component, stored as one tab-separated row per component. */
const COLUMNS = ['componentIds', 'cj', 'wb', 'fc', 'as', 'st', 'zm', 'array', 'dayi'] as const
type Column = (typeof COLUMNS)[number]
export type PackedTables = Omit<Tables, Column> & { components: string }

export function packTables(tables: Tables): PackedTables {
  const { cj, wb, fc, as, st, zm, array, dayi, componentIds, ...rest } = tables
  const columns = [componentIds, cj, wb, fc, as, st, zm ?? {}, array ?? {}, dayi ?? {}]
  const names = [...new Set(columns.flatMap(column => Object.keys(column)))].sort()
  return { ...rest, components: names.map(name => [name, ...columns.map(column => column[name] ?? '')].join('\t').trimEnd()).join('\n') }
}

export function unpackTables({ components, ...rest }: PackedTables): Tables {
  const columns = Object.fromEntries(COLUMNS.map(column => [column, {}])) as Record<Column, Record<string, string>>
  for (const row of components.split('\n')) {
    const [name, ...values] = row.split('\t')
    values.forEach((value, i) => { if (value) columns[COLUMNS[i]][name] = value })
  }
  return { ...rest, ...columns }
}
