import { Injectable } from '@nestjs/common';
import { performance } from 'node:perf_hooks';
import { DatabaseService } from '../database/database.service';
import {
  EligibilityAuditApiResponse,
  HighlightedCriterion,
  MlClientService,
} from '../ml/ml-client.service';
import { ConstraintMode, SearchMode, SearchRequestDto } from './dto/search.dto';
import { reciprocalRankFusion, TrialRecord } from './rrf';
import { buildTrialFilterClauses, TrialSearchFilters } from './sql-filters';

export interface SearchResultTrial {
  nctId: string;
  briefTitle: string;
  officialTitle: string | null;
  snippet: string;
  conditions: string[];
  interventions: string[];
  overallStatus: string;
  phases: string[];
  minAgeYears: number | null;
  maxAgeYears: number | null;
  sex: string | null;
  locations: Array<{ facility: string; city: string; state: string; country: string }>;
  sourceUrl: string;
  score: number;
  lexicalRank: number | null;
  vectorRank: number | null;
  rrfScore: number | null;
  rerankScore: number | null;
  eligibilityHighlights?: {
    inclusionHighlights: HighlightedCriterion[];
    exclusionHighlights: HighlightedCriterion[];
  };
  eligibilityAudit?: Omit<EligibilityAuditApiResponse, 'latencyMs'>;
}

export interface SearchTimingsMs {
  embedMs: number;
  lexicalMs: number;
  vectorMs: number;
  fusionMs: number;
  rerankMs: number;
  auditMs: number;
  highlightMs: number;
  totalMs: number;
}

export interface SearchResponse {
  query: string;
  mode: SearchMode;
  constraintMode: ConstraintMode;
  filters: TrialSearchFilters;
  topK: number;
  candidateK: number;
  rrfK: number;
  results: SearchResultTrial[];
  timingsMs: SearchTimingsMs;
}

interface DbTrialRow {
  nct_id: string;
  brief_title: string;
  official_title: string | null;
  brief_summary: string;
  conditions: string[];
  interventions: string[];
  overall_status: string;
  phases: string[];
  min_age_years: number | null;
  max_age_years: number | null;
  sex: string | null;
  locations: Array<{ facility: string; city: string; state: string; country: string }>;
  inclusion_lines: string[];
  exclusion_lines: string[];
  source_url: string;
  score: number;
}

const CLINICAL_NOISE_WORDS = new Set([
  'patient', 'patients', 'year', 'years', 'old', 'man', 'woman', 'male', 'female',
  'history', 'presents', 'presented', 'presenting', 'reports', 'reported', 'complains',
  'normal', 'revealed', 'reveals', 'showed', 'shows', 'found', 'noted', 'denies',
  'day', 'days', 'week', 'weeks', 'month', 'months', 'ago', 'daily', 'twice', 'times',
  'past', 'recent', 'recently', 'currently', 'started', 'began', 'including', 'associated',
  'without', 'with', 'from', 'that', 'this', 'have', 'been', 'were', 'was', 'are', 'for',
  'the', 'and', 'her', 'his', 'she', 'him', 'who', 'had', 'has', 'not', 'but', 'all',
]);

function buildCleanLexicalTerms(query: string, maxTerms = 10): string {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !CLINICAL_NOISE_WORDS.has(t));

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const t of tokens) {
    if (!seen.has(t)) {
      seen.add(t);
      unique.push(t);
    }
  }
  const selected =
    unique.length <= maxTerms
      ? unique
      : [...unique].sort((a, b) => b.length - a.length).slice(0, maxTerms);

  return selected.join(' ');
}

function roundMs(ms: number): number {
  return Math.round(ms * 1000) / 1000;
}

function makeSnippet(text: string, maxLen = 280): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}...`;
}

export function toPgVectorLiteral(vec: readonly number[]): string {
  return `[${vec.join(',')}]`;
}

function mapRow(r: DbTrialRow): TrialRecord {
  return {
    nctId: r.nct_id,
    briefTitle: r.brief_title,
    officialTitle: r.official_title,
    briefSummary: r.brief_summary,
    conditions: r.conditions ?? [],
    interventions: r.interventions ?? [],
    overallStatus: r.overall_status,
    phases: r.phases ?? [],
    minAgeYears: r.min_age_years,
    maxAgeYears: r.max_age_years,
    sex: r.sex,
    locations: r.locations ?? [],
    inclusionLines: r.inclusion_lines ?? [],
    exclusionLines: r.exclusion_lines ?? [],
    sourceUrl: r.source_url,
    score: Number(r.score),
  };
}

function buildRerankText(t: TrialRecord): string {
  const parts = [
    t.briefTitle,
    t.conditions.length ? `Conditions: ${t.conditions.join(', ')}` : '',
    t.interventions.length ? `Interventions: ${t.interventions.join(', ')}` : '',
    t.briefSummary,
    t.inclusionLines.length
      ? `Inclusion: ${t.inclusionLines.slice(0, 6).join('; ')}`
      : '',
  ].filter(Boolean);
  return parts.join('\n').slice(0, 1800);
}

const AUDIT_STATUS_PRIORITY: Record<string, number> = {
  ELIGIBLE_CANDIDATE: 0,
  NEEDS_REVIEW: 1,
  LIKELY_INELIGIBLE: 2,
};

@Injectable()
export class SearchService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ml: MlClientService,
  ) {}

  private async runLexical(
    query: string,
    filters: TrialSearchFilters | undefined,
    limit: number,
  ): Promise<{ items: TrialRecord[]; ms: number }> {
    const t0 = performance.now();
    const cleanTerms = buildCleanLexicalTerms(query, 10) || query;
    const built = buildTrialFilterClauses(filters, 3, 't');
    const whereParts = ['q.broad_tsq IS NOT NULL AND t.tsv @@ q.broad_tsq', ...built.clauses];
    const sql = `
      WITH q AS (
        SELECT
          websearch_to_tsquery('english', $1) AS strict_tsq,
          NULLIF(replace(plainto_tsquery('english', $1)::text, ' & ', ' | '), '')::tsquery AS broad_tsq
      )
      SELECT
        t.nct_id,
        t.brief_title,
        t.official_title,
        t.brief_summary,
        t.conditions,
        t.interventions,
        t.overall_status,
        t.phases,
        t.min_age_years,
        t.max_age_years,
        t.sex,
        t.locations,
        t.inclusion_lines,
        t.exclusion_lines,
        t.source_url,
        (
          COALESCE(ts_rank(t.tsv, q.strict_tsq, 32), 0) * 2.0 +
          COALESCE(ts_rank(t.tsv, q.broad_tsq, 32), 0)
        )::double precision AS score
      FROM trials t, q
      WHERE ${whereParts.join(' AND ')}
      ORDER BY score DESC, t.nct_id ASC
      LIMIT $2
    `;
    const res = await this.db.query<DbTrialRow>(sql, [cleanTerms, limit, ...built.params]);
    return {
      items: res.rows.map(mapRow),
      ms: roundMs(performance.now() - t0),
    };
  }

  private async runVector(
    query: string,
    filters: TrialSearchFilters | undefined,
    limit: number,
  ): Promise<{ items: TrialRecord[]; embedMs: number; vectorMs: number }> {
    const tEmbed = performance.now();
    const embedResp = await this.ml.embed([query], true);
    const embedMs = roundMs(performance.now() - tEmbed);
    const vecLiteral = toPgVectorLiteral(embedResp.embeddings[0]);

    const tVec = performance.now();
    const built = buildTrialFilterClauses(filters, 3, 't');
    const whereParts = ['t.embedding IS NOT NULL', ...built.clauses];
    const sql = `
      SELECT
        t.nct_id,
        t.brief_title,
        t.official_title,
        t.brief_summary,
        t.conditions,
        t.interventions,
        t.overall_status,
        t.phases,
        t.min_age_years,
        t.max_age_years,
        t.sex,
        t.locations,
        t.inclusion_lines,
        t.exclusion_lines,
        t.source_url,
        (1 - (t.embedding <=> $1::vector))::double precision AS score
      FROM trials t
      WHERE ${whereParts.join(' AND ')}
      ORDER BY t.embedding <=> $1::vector ASC, t.nct_id ASC
      LIMIT $2
    `;
    const res = await this.db.query<DbTrialRow>(sql, [vecLiteral, limit, ...built.params]);
    return {
      items: res.rows.map(mapRow),
      embedMs,
      vectorMs: roundMs(performance.now() - tVec),
    };
  }

  private toResultTrial(
    trial: TrialRecord,
    meta: {
      score: number;
      lexicalRank: number | null;
      vectorRank: number | null;
      rrfScore: number | null;
      rerankScore: number | null;
    },
  ): SearchResultTrial {
    return {
      nctId: trial.nctId,
      briefTitle: trial.briefTitle,
      officialTitle: trial.officialTitle,
      snippet: makeSnippet(trial.briefSummary),
      conditions: trial.conditions,
      interventions: trial.interventions,
      overallStatus: trial.overallStatus,
      phases: trial.phases,
      minAgeYears: trial.minAgeYears,
      maxAgeYears: trial.maxAgeYears,
      sex: trial.sex,
      locations: trial.locations.slice(0, 5),
      sourceUrl: trial.sourceUrl,
      score: meta.score,
      lexicalRank: meta.lexicalRank,
      vectorRank: meta.vectorRank,
      rrfScore: meta.rrfScore,
      rerankScore: meta.rerankScore,
    };
  }

  async search(dto: SearchRequestDto): Promise<SearchResponse> {
    const totalStart = performance.now();
    const topK = dto.topK ?? 10;
    const candidateK = Math.max(dto.candidateK ?? 25, topK);
    const rrfK = dto.rrfK ?? 60;
    const constraintMode: ConstraintMode = dto.constraintMode ?? 'audit_only';

    const filters: TrialSearchFilters = { ...(dto.filters ?? {}) };
    if (constraintMode === 'filter' && dto.patientProfile) {
      if (filters.age === undefined && dto.patientProfile.age !== undefined) {
        filters.age = dto.patientProfile.age;
      }
      if (!filters.sex && dto.patientProfile.sex && dto.patientProfile.sex !== 'ALL') {
        filters.sex = dto.patientProfile.sex;
      }
    }

    const timings: SearchTimingsMs = {
      embedMs: 0,
      lexicalMs: 0,
      vectorMs: 0,
      fusionMs: 0,
      rerankMs: 0,
      auditMs: 0,
      highlightMs: 0,
      totalMs: 0,
    };

    // Fetch extra candidates when constraint filtering/boosting is active
    const fetchK =
      dto.patientProfile && constraintMode !== 'audit_only'
        ? Math.min(candidateK, Math.max(topK * 2, topK))
        : topK;

    let selected: Array<{ trial: TrialRecord; out: SearchResultTrial }> = [];

    if (dto.mode === 'lexical') {
      const lex = await this.runLexical(dto.query, filters, fetchK);
      timings.lexicalMs = lex.ms;
      selected = lex.items.map((trial, idx) => ({
        trial,
        out: this.toResultTrial(trial, {
          score: trial.score,
          lexicalRank: idx + 1,
          vectorRank: null,
          rrfScore: null,
          rerankScore: null,
        }),
      }));
    } else if (dto.mode === 'vector') {
      const vec = await this.runVector(dto.query, filters, fetchK);
      timings.embedMs = vec.embedMs;
      timings.vectorMs = vec.vectorMs;
      selected = vec.items.map((trial, idx) => ({
        trial,
        out: this.toResultTrial(trial, {
          score: trial.score,
          lexicalRank: null,
          vectorRank: idx + 1,
          rrfScore: null,
          rerankScore: null,
        }),
      }));
    } else {
      const [lex, vec] = await Promise.all([
        this.runLexical(dto.query, filters, candidateK),
        this.runVector(dto.query, filters, candidateK),
      ]);
      timings.lexicalMs = lex.ms;
      timings.embedMs = vec.embedMs;
      timings.vectorMs = vec.vectorMs;

      const tFuse = performance.now();
      const fused = reciprocalRankFusion(lex.items, vec.items, rrfK);
      timings.fusionMs = roundMs(performance.now() - tFuse);

      if (dto.mode === 'hybrid') {
        selected = fused.slice(0, fetchK).map((f) => ({
          trial: f.trial,
          out: this.toResultTrial(f.trial, {
            score: f.rrfScore,
            lexicalRank: f.lexicalRank,
            vectorRank: f.vectorRank,
            rrfScore: f.rrfScore,
            rerankScore: null,
          }),
        }));
      } else {
        const pool = fused.slice(0, candidateK);
        if (pool.length > 0) {
          const byId = new Map(pool.map((f) => [f.trial.nctId, f]));
          const tRerank = performance.now();
          const reranked = await this.ml.rerank(
            dto.query,
            pool.map((f) => ({
              id: f.trial.nctId,
              text: buildRerankText(f.trial),
            })),
            fetchK,
          );
          timings.rerankMs = roundMs(performance.now() - tRerank);

          for (const r of reranked.results) {
            const f = byId.get(r.id);
            if (!f) continue;
            selected.push({
              trial: f.trial,
              out: this.toResultTrial(f.trial, {
                score: r.score,
                lexicalRank: f.lexicalRank,
                vectorRank: f.vectorRank,
                rrfScore: f.rrfScore,
                rerankScore: r.score,
              }),
            });
          }
        }
      }
    }

    // Three-State Eligibility Auditor (PASS / FAIL / UNKNOWN) + Constraint-Aware Re-ranking/Filtering
    if (dto.patientProfile && selected.length > 0) {
      const tAudit = performance.now();
      await Promise.all(
        selected.map(async ({ trial, out }) => {
          const audit = await this.ml.auditEligibility({
            patientProfile: dto.patientProfile,
            inclusionLines: trial.inclusionLines,
            exclusionLines: trial.exclusionLines,
            trialMinAge: trial.minAgeYears,
            trialMaxAge: trial.maxAgeYears,
            trialSex: trial.sex,
            maxItemsPerSection: 8,
          });
          out.eligibilityAudit = {
            summary: audit.summary,
            inclusionVerdicts: audit.inclusionVerdicts,
            exclusionVerdicts: audit.exclusionVerdicts,
          };
        }),
      );
      timings.auditMs = roundMs(performance.now() - tAudit);

      if (constraintMode === 'filter') {
        selected = selected.filter(
          (s) => s.out.eligibilityAudit?.summary.overallStatus !== 'LIKELY_INELIGIBLE',
        );
      } else if (constraintMode === 'boost') {
        selected.sort((a, b) => {
          const sa = a.out.eligibilityAudit?.summary;
          const sb = b.out.eligibilityAudit?.summary;
          const pa = AUDIT_STATUS_PRIORITY[sa?.overallStatus ?? 'NEEDS_REVIEW'] ?? 1;
          const pb = AUDIT_STATUS_PRIORITY[sb?.overallStatus ?? 'NEEDS_REVIEW'] ?? 1;
          if (pa !== pb) return pa - pb;
          const netA = (sa?.passCount ?? 0) - (sa?.failCount ?? 0) * 2;
          const netB = (sb?.passCount ?? 0) - (sb?.failCount ?? 0) * 2;
          if (netA !== netB) return netB - netA;
          return b.out.score - a.out.score;
        });
      }
    }

    selected = selected.slice(0, topK);

    if (dto.includeEligibilityHighlights && selected.length > 0) {
      const tHl = performance.now();
      await Promise.all(
        selected.map(async ({ trial, out }) => {
          if (!trial.inclusionLines.length && !trial.exclusionLines.length) {
            out.eligibilityHighlights = {
              inclusionHighlights: [],
              exclusionHighlights: [],
            };
            return;
          }
          const hl = await this.ml.highlightEligibility({
            query: dto.query,
            patientProfile: dto.patientProfile ?? {
              age: filters.age,
              sex: filters.sex,
            },
            inclusionLines: trial.inclusionLines,
            exclusionLines: trial.exclusionLines,
            maxHighlights: 3,
          });
          out.eligibilityHighlights = {
            inclusionHighlights: hl.inclusionHighlights,
            exclusionHighlights: hl.exclusionHighlights,
          };
        }),
      );
      timings.highlightMs = roundMs(performance.now() - tHl);
    }

    timings.totalMs = roundMs(performance.now() - totalStart);
    return {
      query: dto.query,
      mode: dto.mode,
      constraintMode,
      filters,
      topK,
      candidateK,
      rrfK,
      results: selected.map((s) => s.out),
      timingsMs: timings,
    };
  }
}
