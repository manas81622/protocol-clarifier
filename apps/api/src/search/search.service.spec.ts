import { DatabaseService } from '../database/database.service';
import { MlClientService } from '../ml/ml-client.service';
import { SearchService } from './search.service';

function makeDbRow(nctId: string, score: number) {
  return {
    nct_id: nctId,
    brief_title: `Trial ${nctId}`,
    official_title: null,
    brief_summary: 'EGFR NSCLC trial after platinum chemotherapy',
    conditions: ['Non-Small Cell Lung Cancer'],
    interventions: ['Osimertinib'],
    overall_status: 'RECRUITING',
    phases: ['PHASE2'],
    min_age_years: 18,
    max_age_years: 75,
    sex: 'ALL',
    locations: [{ facility: 'Dana-Farber', city: 'Boston', state: 'MA', country: 'United States' }],
    inclusion_lines: ['ECOG <= 1', 'eGFR >= 60 mL/min'],
    exclusion_lines: ['Active brain metastases'],
    source_url: `https://clinicaltrials.gov/study/${nctId}`,
    score,
  };
}

describe('SearchService (Constraint-Aware + Three-State Auditor)', () => {
  const mockDb = { query: jest.fn() } as unknown as DatabaseService;
  const mockMl = {
    embed: jest.fn(),
    rerank: jest.fn(),
    highlightEligibility: jest.fn(),
    auditEligibility: jest.fn(),
  } as unknown as MlClientService;

  let service: SearchService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new SearchService(mockDb, mockMl);
  });

  it('runs hybrid_rerank with constraintMode=boost promoting ELIGIBLE_CANDIDATE over LIKELY_INELIGIBLE', async () => {
    (mockMl.embed as jest.Mock).mockResolvedValueOnce({
      model: 'bge',
      dimensions: 3,
      embeddings: [[0.1, 0.2, 0.3]],
      latency_ms: 1.5,
    });
    (mockDb.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [makeDbRow('NCT1', 0.8), makeDbRow('NCT2', 0.5)] })
      .mockResolvedValueOnce({ rows: [makeDbRow('NCT1', 0.9), makeDbRow('NCT2', 0.8)] });
    (mockMl.rerank as jest.Mock).mockResolvedValueOnce({
      model: 'ms-marco',
      results: [
        { id: 'NCT1', score: 9.1 },
        { id: 'NCT2', score: 7.4 },
      ],
      latency_ms: 6.0,
    });
    (mockMl.auditEligibility as jest.Mock)
      .mockResolvedValueOnce({
        summary: { passCount: 1, failCount: 1, unknownCount: 1, overallStatus: 'LIKELY_INELIGIBLE' },
        inclusionVerdicts: [],
        exclusionVerdicts: [],
        latencyMs: 0.4,
      })
      .mockResolvedValueOnce({
        summary: { passCount: 2, failCount: 0, unknownCount: 1, overallStatus: 'ELIGIBLE_CANDIDATE' },
        inclusionVerdicts: [],
        exclusionVerdicts: [],
        latencyMs: 0.4,
      });

    const resp = await service.search({
      query: 'lung cancer EGFR',
      mode: 'hybrid_rerank',
      constraintMode: 'boost',
      patientProfile: { age: 58, ecog: 1, egfr: 45 },
      topK: 2,
      candidateK: 10,
    });

    // NCT2 (ELIGIBLE_CANDIDATE) promoted above NCT1 (LIKELY_INELIGIBLE)
    expect(resp.results.map((r) => r.nctId)).toEqual(['NCT2', 'NCT1']);
    expect(resp.results[0].eligibilityAudit?.summary.overallStatus).toBe('ELIGIBLE_CANDIDATE');
    expect(resp.results[1].eligibilityAudit?.summary.overallStatus).toBe('LIKELY_INELIGIBLE');
    expect(resp.timingsMs.auditMs).toBeGreaterThanOrEqual(0);
  });

  it('drops LIKELY_INELIGIBLE trials when constraintMode=filter', async () => {
    (mockDb.query as jest.Mock).mockResolvedValueOnce({
      rows: [makeDbRow('NCT1', 0.9), makeDbRow('NCT2', 0.7)],
    });
    (mockMl.auditEligibility as jest.Mock)
      .mockResolvedValueOnce({
        summary: { passCount: 1, failCount: 1, unknownCount: 0, overallStatus: 'LIKELY_INELIGIBLE' },
        inclusionVerdicts: [],
        exclusionVerdicts: [],
        latencyMs: 0.3,
      })
      .mockResolvedValueOnce({
        summary: { passCount: 2, failCount: 0, unknownCount: 1, overallStatus: 'ELIGIBLE_CANDIDATE' },
        inclusionVerdicts: [],
        exclusionVerdicts: [],
        latencyMs: 0.3,
      });

    const resp = await service.search({
      query: 'lung cancer',
      mode: 'lexical',
      constraintMode: 'filter',
      patientProfile: { age: 58, egfr: 45 },
      topK: 5,
    });

    expect(resp.results.map((r) => r.nctId)).toEqual(['NCT2']);
  });
});
