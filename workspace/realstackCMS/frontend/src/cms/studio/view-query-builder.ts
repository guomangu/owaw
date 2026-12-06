export const FILTER_OPS = ['$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$contains', '$null'] as const;
export type FilterOp = (typeof FILTER_OPS)[number];

/** Libellés vulgarisés des opérateurs (docs/14 §5) : jamais de `$eq` affiché à l'utilisateur. */
export const FILTER_OP_LABELS: Record<FilterOp, string> = {
  $eq: 'est égal à',
  $ne: 'est différent de',
  $gt: 'est supérieur à',
  $gte: 'est supérieur ou égal à',
  $lt: 'est inférieur à',
  $lte: 'est inférieur ou égal à',
  $in: 'fait partie de',
  $contains: 'contient',
  $null: 'est vide',
};

export const SORT_DIRECTIONS = ['croissant', 'décroissant'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

/** Champ + direction → syntaxe de tri backend canonique (`champ:desc` / `champ:asc`). */
export function sortToString(field: string, direction: SortDirection): string {
  const f = field.trim();
  if (!f) return '';
  return `${f}:${direction === 'décroissant' ? 'desc' : 'asc'}`;
}

export interface FilterRow {
  field: string;
  op: FilterOp;
  value: string;
}

function coerceValue(raw: string): unknown {
  const t = raw.trim();
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (t !== '' && !Number.isNaN(Number(t))) return Number(t);
  return t;
}

/** Lignes du constructeur -> filtre AST backend ({ field: { $op: value } }), champs vides ignorés. */
export function rowsToFilters(rows: FilterRow[]): Record<string, unknown> {
  const filters: Record<string, unknown> = {};
  for (const row of rows) {
    if (!row.field.trim()) continue;
    filters[row.field.trim()] = { [row.op]: coerceValue(row.value) };
  }
  return filters;
}

/** queryConfig d'une vue sauvegardée (view-executor) : entité + filtres + tri + limite bornée. */
export function rowsToViewConfig(entityUid: string, rows: FilterRow[], sort: string, limit: number): Record<string, unknown> {
  return {
    entityUid,
    filters: rowsToFilters(rows),
    ...(sort.trim() ? { sort: sort.trim() } : {}),
    limit: Math.min(Math.max(1, Math.round(limit) || 20), 200),
  };
}

export interface ViewBuilderState {
  rows: FilterRow[];
  sort: string;
  sortDir: SortDirection;
  limit: number;
}

/** Inverse de rowsToViewConfig : recharge une vue enregistrée dans le constructeur (édition). */
export function viewConfigToState(config: Record<string, unknown> | null | undefined): ViewBuilderState {
  const filters = (config?.filters ?? {}) as Record<string, Record<string, unknown>>;
  const rows: FilterRow[] = Object.entries(filters).map(([field, cond]) => {
    const [op, value] = Object.entries(cond ?? {})[0] ?? ['$eq', ''];
    return { field, op: (FILTER_OPS.includes(op as FilterOp) ? op : '$eq') as FilterOp, value: value === null || value === undefined ? '' : String(value) };
  });
  const sortRaw = typeof config?.sort === 'string' ? config.sort.trim() : '';
  let sort = sortRaw;
  let sortDir: SortDirection = 'croissant';
  if (sortRaw.startsWith('-')) {
    sort = sortRaw.slice(1);
    sortDir = 'décroissant';
  } else if (sortRaw.endsWith(':desc')) {
    sort = sortRaw.slice(0, -':desc'.length);
    sortDir = 'décroissant';
  } else if (sortRaw.endsWith(':asc')) {
    sort = sortRaw.slice(0, -':asc'.length);
  }
  return {
    rows: rows.length ? rows : [{ field: '', op: '$eq', value: '' }],
    sort,
    sortDir,
    limit: Number(config?.limit) || 20,
  };
}
