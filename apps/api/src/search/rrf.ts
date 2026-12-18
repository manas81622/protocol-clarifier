export interface TrialRecord {
  nctId: string;
  briefTitle: string;
  officialTitle: string | null;
  briefSummary: string;
  conditions: string[];
  interventions: string[];
  overallStatus: string;
  phases: string[];
  minAgeYears: number | null;
  maxAgeYears: number | null;
  sex: string | null;
  locations: Array<{ facility: string; city: string; state: string; country: string }>;
  inclusionLines: string[];
  exclusionLines: string[];
  sourceUrl: string;
  score: number;
}

export interface FusedTrial {
  trial: TrialRecord;
  lexicalRank: number | null;
  vectorRank: number | null;
  lexicalScore: number | null;
  vectorScore: number | null;
  rrfScore: number;
}

export function reciprocalRankFusion(
  lexicalResults: readonly TrialRecord[],
  vectorResults: readonly TrialRecord[],
  k = 60,
): FusedTrial[] {
  if (!Number.isFinite(k) || k <= 0) {
    throw new Error('RRF constant k must be a positive finite number');
  }

  const byId = new Map<string, FusedTrial>();

  lexicalResults.forEach((trial, idx) => {
    const rank = idx + 1;
    const contribution = 1 / (k + rank);
    const existing = byId.get(trial.nctId);
    if (existing) {
      if (existing.lexicalRank === null) {
        existing.lexicalRank = rank;
        existing.lexicalScore = trial.score;
        existing.rrfScore += contribution;
      }
    } else {
      byId.set(trial.nctId, {
        trial,
        lexicalRank: rank,
        vectorRank: null,
        lexicalScore: trial.score,
        vectorScore: null,
        rrfScore: contribution,
      });
    }
  });

  vectorResults.forEach((trial, idx) => {
    const rank = idx + 1;
    const contribution = 1 / (k + rank);
    const existing = byId.get(trial.nctId);
    if (existing) {
      if (existing.vectorRank === null) {
        existing.vectorRank = rank;
        existing.vectorScore = trial.score;
        existing.rrfScore += contribution;
      }
    } else {
      byId.set(trial.nctId, {
        trial,
        lexicalRank: null,
        vectorRank: rank,
        lexicalScore: null,
        vectorScore: trial.score,
        rrfScore: contribution,
      });
    }
  });

  return Array.from(byId.values()).sort((a, b) => {
    const diff = b.rrfScore - a.rrfScore;
    if (Math.abs(diff) > 1e-12) return diff;
    const bestA = Math.min(
      a.lexicalRank ?? Number.MAX_SAFE_INTEGER,
      a.vectorRank ?? Number.MAX_SAFE_INTEGER,
    );
    const bestB = Math.min(
      b.lexicalRank ?? Number.MAX_SAFE_INTEGER,
      b.vectorRank ?? Number.MAX_SAFE_INTEGER,
    );
    if (bestA !== bestB) return bestA - bestB;
    return a.trial.nctId.localeCompare(b.trial.nctId);
  });
}
