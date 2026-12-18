import { Injectable, NotFoundException } from '@nestjs/common';
import { performance } from 'node:perf_hooks';
import { DatabaseService } from '../database/database.service';
import { MlClientService } from '../ml/ml-client.service';
import { toPgVectorLiteral } from '../search/search.service';
import { TrialInputDto } from './dto/ingest-trials.dto';

export interface IngestTrialsResponse {
  ingested: number;
  embedMs: number;
  dbMs: number;
  totalMs: number;
}

function buildEmbeddingText(t: TrialInputDto): string {
  const parts = [
    t.briefTitle,
    t.conditions?.length ? `Conditions: ${t.conditions.join(', ')}` : '',
    t.interventions?.length ? `Interventions: ${t.interventions.join(', ')}` : '',
    t.briefSummary,
    t.inclusionLines?.length
      ? `Inclusion criteria: ${t.inclusionLines.slice(0, 6).join('; ')}`
      : '',
  ].filter(Boolean);
  return parts.join('\n').slice(0, 2000);
}

@Injectable()
export class TrialsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ml: MlClientService,
  ) {}

  async ingestBatch(trials: TrialInputDto[]): Promise<IngestTrialsResponse> {
    const tTotal = performance.now();
    const texts = trials.map(buildEmbeddingText);

    const tEmbed = performance.now();
    const embedResp = await this.ml.embed(texts, false);
    const embedMs = Math.round((performance.now() - tEmbed) * 1000) / 1000;

    const tDb = performance.now();
    await this.db.withTransaction(async (client) => {
      for (let i = 0; i < trials.length; i++) {
        const t = trials[i];
        const vec = toPgVectorLiteral(embedResp.embeddings[i]);
        await client.query(
          `
          INSERT INTO trials (
            nct_id, brief_title, official_title, brief_summary,
            conditions, interventions, overall_status, phases,
            min_age_years, max_age_years, sex, locations, location_search,
            eligibility_criteria, inclusion_lines, exclusion_lines,
            source_url, embedding, updated_at
          )
          VALUES (
            $1, $2, $3, $4,
            $5, $6, $7, $8,
            $9, $10, $11, $12::jsonb, $13,
            $14, $15, $16,
            $17, $18::vector, now()
          )
          ON CONFLICT (nct_id) DO UPDATE SET
            brief_title = EXCLUDED.brief_title,
            official_title = EXCLUDED.official_title,
            brief_summary = EXCLUDED.brief_summary,
            conditions = EXCLUDED.conditions,
            interventions = EXCLUDED.interventions,
            overall_status = EXCLUDED.overall_status,
            phases = EXCLUDED.phases,
            min_age_years = EXCLUDED.min_age_years,
            max_age_years = EXCLUDED.max_age_years,
            sex = EXCLUDED.sex,
            locations = EXCLUDED.locations,
            location_search = EXCLUDED.location_search,
            eligibility_criteria = EXCLUDED.eligibility_criteria,
            inclusion_lines = EXCLUDED.inclusion_lines,
            exclusion_lines = EXCLUDED.exclusion_lines,
            source_url = EXCLUDED.source_url,
            embedding = EXCLUDED.embedding,
            updated_at = now()
          `,
          [
            t.nctId,
            t.briefTitle,
            t.officialTitle ?? null,
            t.briefSummary,
            t.conditions ?? [],
            t.interventions ?? [],
            t.overallStatus,
            t.phases ?? [],
            t.minAgeYears ?? null,
            t.maxAgeYears ?? null,
            t.sex ?? 'ALL',
            JSON.stringify(t.locations ?? []),
            t.locationSearch ?? '',
            t.eligibilityCriteria ?? '',
            t.inclusionLines ?? [],
            t.exclusionLines ?? [],
            t.sourceUrl,
            vec,
          ],
        );
      }
    });

    const dbMs = Math.round((performance.now() - tDb) * 1000) / 1000;
    const totalMs = Math.round((performance.now() - tTotal) * 1000) / 1000;
    return { ingested: trials.length, embedMs, dbMs, totalMs };
  }

  async findByNctId(nctId: string) {
    const res = await this.db.query(
      `
      SELECT
        nct_id, brief_title, official_title, brief_summary,
        conditions, interventions, overall_status, phases,
        min_age_years, max_age_years, sex, locations,
        eligibility_criteria, inclusion_lines, exclusion_lines,
        source_url, updated_at
      FROM trials
      WHERE nct_id = $1
      `,
      [nctId.toUpperCase()],
    );
    if (res.rows.length === 0) {
      throw new NotFoundException(`Trial ${nctId} not found`);
    }
    const r = res.rows[0];
    return {
      nctId: r.nct_id,
      briefTitle: r.brief_title,
      officialTitle: r.official_title,
      briefSummary: r.brief_summary,
      conditions: r.conditions,
      interventions: r.interventions,
      overallStatus: r.overall_status,
      phases: r.phases,
      minAgeYears: r.min_age_years,
      maxAgeYears: r.max_age_years,
      sex: r.sex,
      locations: r.locations,
      eligibilityCriteria: r.eligibility_criteria,
      inclusionLines: r.inclusion_lines,
      exclusionLines: r.exclusion_lines,
      sourceUrl: r.source_url,
      updatedAt: r.updated_at,
    };
  }
}
