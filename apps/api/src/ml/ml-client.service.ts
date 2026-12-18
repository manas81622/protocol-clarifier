import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export interface EmbedApiResponse {
  model: string;
  dimensions: number;
  embeddings: number[][];
  latency_ms: number;
}

export interface RerankApiResponse {
  model: string;
  results: Array<{ id: string; score: number }>;
  latency_ms: number;
}

export interface HighlightedCriterion {
  line: string;
  status: 'likely_match' | 'potential_disqualifier';
  score: number;
  matchedTerms: string[];
}

export interface EligibilityHighlightApiResponse {
  inclusionHighlights: HighlightedCriterion[];
  exclusionHighlights: HighlightedCriterion[];
  latencyMs: number;
}

export interface PatientProfileInput {
  age?: number;
  sex?: string;
  ecog?: number;
  hba1c?: number;
  egfr?: number;
  anc?: number;
  platelets?: number;
  hemoglobin?: number;
  lvef?: number;
  conditions?: string[];
  biomarkers?: string[];
  priorTherapies?: string[];
}

export interface AuditCriterionVerdict {
  line: string;
  section: 'inclusion' | 'exclusion';
  verdict: 'PASS' | 'FAIL' | 'UNKNOWN';
  parsedRule: string;
  patientValue: string | null;
  reason: string;
}

export interface AuditSummary {
  passCount: number;
  failCount: number;
  unknownCount: number;
  overallStatus: 'ELIGIBLE_CANDIDATE' | 'LIKELY_INELIGIBLE' | 'NEEDS_REVIEW';
}

export interface EligibilityAuditApiResponse {
  summary: AuditSummary;
  inclusionVerdicts: AuditCriterionVerdict[];
  exclusionVerdicts: AuditCriterionVerdict[];
  latencyMs: number;
}

export interface MlHealthResponse {
  status: string;
  embedding_model: string;
  reranker_model: string;
  embedding_dim: number;
  device: string;
  models_loaded: boolean;
}

@Injectable()
export class MlClientService {
  private readonly logger = new Logger(MlClientService.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor() {
    this.baseUrl = (
      process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001'
    ).replace(/\/+$/, '');
    this.timeoutMs = Number(process.env.ML_TIMEOUT_MS || 60_000);
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers || {}),
        },
      });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        this.logger.error(
          `ML service ${path} responded ${response.status}: ${text.slice(0, 2000)}`,
        );
        throw new ServiceUnavailableException('ML service temporarily unavailable');
      }
      return (await response.json()) as T;
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.error(
        `Failed to reach ML service ${path} at ${this.baseUrl}: ${(err as Error).message}`,
      );
      throw new ServiceUnavailableException('ML service temporarily unavailable');
    } finally {
      clearTimeout(timer);
    }
  }

  async health(): Promise<MlHealthResponse> {
    return this.request<MlHealthResponse>('/health', { method: 'GET' });
  }

  async embed(texts: string[], isQuery = false): Promise<EmbedApiResponse> {
    return this.request<EmbedApiResponse>('/embed', {
      method: 'POST',
      body: JSON.stringify({ texts, is_query: isQuery }),
    });
  }

  async rerank(
    query: string,
    candidates: Array<{ id: string; text: string }>,
    topK?: number,
  ): Promise<RerankApiResponse> {
    return this.request<RerankApiResponse>('/rerank', {
      method: 'POST',
      body: JSON.stringify({
        query,
        candidates,
        ...(topK !== undefined ? { top_k: topK } : {}),
      }),
    });
  }

  async highlightEligibility(input: {
    query: string;
    patientProfile?: PatientProfileInput;
    inclusionLines: string[];
    exclusionLines: string[];
    maxHighlights?: number;
  }): Promise<EligibilityHighlightApiResponse> {
    return this.request<EligibilityHighlightApiResponse>(
      '/eligibility/highlight',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  }

  async auditEligibility(input: {
    patientProfile?: PatientProfileInput;
    inclusionLines: string[];
    exclusionLines: string[];
    trialMinAge?: number | null;
    trialMaxAge?: number | null;
    trialSex?: string | null;
    maxItemsPerSection?: number;
  }): Promise<EligibilityAuditApiResponse> {
    return this.request<EligibilityAuditApiResponse>('/eligibility/audit', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
}
