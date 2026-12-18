import { reciprocalRankFusion, TrialRecord } from './rrf';

function makeTrial(nctId: string, score = 1): TrialRecord {
  return {
    nctId,
    briefTitle: `Study ${nctId}`,
    officialTitle: null,
    briefSummary: 'Summary',
    conditions: ['NSCLC'],
    interventions: ['Osimertinib'],
    overallStatus: 'RECRUITING',
    phases: ['PHASE2'],
    minAgeYears: 18,
    maxAgeYears: 80,
    sex: 'ALL',
    locations: [],
    inclusionLines: [],
    exclusionLines: [],
    sourceUrl: `https://clinicaltrials.gov/study/${nctId}`,
    score,
  };
}

describe('reciprocalRankFusion', () => {
  it('boosts trials appearing in both lexical and vector lists', () => {
    const lex = [makeTrial('NCT1', 0.9), makeTrial('NCT2', 0.8)];
    const vec = [makeTrial('NCT2', 0.95), makeTrial('NCT3', 0.9), makeTrial('NCT1', 0.7)];
    const fused = reciprocalRankFusion(lex, vec, 60);
    expect(fused[0].trial.nctId).toBe('NCT2');
    expect(fused[1].trial.nctId).toBe('NCT1');
    expect(fused[0].rrfScore).toBeCloseTo(1 / 62 + 1 / 61, 10);
  });

  it('handles disjoint and empty lists cleanly', () => {
    expect(reciprocalRankFusion([], [], 60)).toEqual([]);
    const fused = reciprocalRankFusion([makeTrial('NCT1')], [makeTrial('NCT2')], 60);
    expect(fused.map((f) => f.trial.nctId)).toEqual(['NCT1', 'NCT2']);
    expect(fused[0].vectorRank).toBeNull();
    expect(fused[1].lexicalRank).toBeNull();
  });
});
