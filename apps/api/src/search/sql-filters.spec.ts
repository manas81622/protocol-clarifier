import { buildTrialFilterClauses } from './sql-filters';

describe('buildTrialFilterClauses', () => {
  it('returns empty clauses when no filters are supplied', () => {
    expect(buildTrialFilterClauses(undefined, 3)).toEqual({ clauses: [], params: [] });
  });

  it('builds parameterized SQL predicates for status, phase, age, location, and sex', () => {
    const built = buildTrialFilterClauses(
      {
        status: 'recruiting',
        phase: 'phase2',
        age: 58,
        location: 'Boston',
        sex: 'female',
      },
      3,
      't',
    );
    expect(built.clauses).toEqual([
      't.overall_status = $3',
      '$4 = ANY(t.phases)',
      '(t.min_age_years IS NULL OR t.min_age_years <= $5) AND (t.max_age_years IS NULL OR t.max_age_years >= $5)',
      "t.location_search ILIKE $6 ESCAPE '\\'",
      "(t.sex IS NULL OR t.sex = 'ALL' OR t.sex = $7)",
    ]);
    expect(built.params).toEqual(['RECRUITING', 'PHASE2', 58, '%Boston%', 'FEMALE']);
  });

  it('escapes ILIKE wildcards in the location filter so they match literally', () => {
    const built = buildTrialFilterClauses({ location: '50%_off\\sale' }, 1, 't');
    expect(built.clauses).toEqual(["t.location_search ILIKE $1 ESCAPE '\\'"]);
    expect(built.params).toEqual(['%50\\%\\_off\\\\sale%']);
  });
});
