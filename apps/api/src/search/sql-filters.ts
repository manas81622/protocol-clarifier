export interface TrialSearchFilters {
  status?: string;
  phase?: string;
  age?: number;
  minAge?: number;
  maxAge?: number;
  location?: string;
  sex?: string;
}

export interface BuiltSqlFilters {
  clauses: string[];
  params: unknown[];
}

/**
 * Escapes LIKE/ILIKE wildcards so user input is matched literally.
 * Backslash must be escaped first, otherwise the escapes added below get re-escaped.
 * Use together with ESCAPE '\\' in the SQL clause.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

/**
 * Builds parameterized SQL WHERE predicates for the trials table (alias 't').
 * Starting index is 1-based (e.g. if $1 and $2 are already bound, pass startIndex = 3).
 */
export function buildTrialFilterClauses(
  filters: TrialSearchFilters | undefined,
  startIndex: number,
  alias = 't',
): BuiltSqlFilters {
  if (!filters) {
    return { clauses: [], params: [] };
  }

  const clauses: string[] = [];
  const params: unknown[] = [];
  let idx = startIndex;

  if (filters.status && filters.status.trim()) {
    clauses.push(`${alias}.overall_status = $${idx++}`);
    params.push(filters.status.trim().toUpperCase());
  }

  if (filters.phase && filters.phase.trim()) {
    clauses.push(`$${idx++} = ANY(${alias}.phases)`);
    params.push(filters.phase.trim().toUpperCase());
  }

  // Exact patient age must fall inside [min_age_years, max_age_years] (NULL = unbounded)
  if (filters.age !== undefined && Number.isFinite(filters.age)) {
    const p = idx++;
    clauses.push(
      `(${alias}.min_age_years IS NULL OR ${alias}.min_age_years <= $${p}) AND (${alias}.max_age_years IS NULL OR ${alias}.max_age_years >= $${p})`,
    );
    params.push(filters.age);
  }

  if (filters.minAge !== undefined && Number.isFinite(filters.minAge)) {
    clauses.push(
      `(${alias}.max_age_years IS NULL OR ${alias}.max_age_years >= $${idx++})`,
    );
    params.push(filters.minAge);
  }

  if (filters.maxAge !== undefined && Number.isFinite(filters.maxAge)) {
    clauses.push(
      `(${alias}.min_age_years IS NULL OR ${alias}.min_age_years <= $${idx++})`,
    );
    params.push(filters.maxAge);
  }

  if (filters.location && filters.location.trim()) {
    clauses.push(`${alias}.location_search ILIKE $${idx++} ESCAPE '\\'`);
    params.push(`%${escapeLikePattern(filters.location.trim())}%`);
  }

  if (filters.sex && filters.sex.trim() && filters.sex.trim().toUpperCase() !== 'ALL') {
    clauses.push(`(${alias}.sex IS NULL OR ${alias}.sex = 'ALL' OR ${alias}.sex = $${idx++})`);
    params.push(filters.sex.trim().toUpperCase());
  }

  return { clauses, params };
}
