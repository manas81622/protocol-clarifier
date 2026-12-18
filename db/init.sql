-- Protocol Clarifier: Plain-English Clinical Trial Finder
-- PostgreSQL 16/17 + pgvector schema

CREATE EXTENSION IF NOT EXISTS vector;

-- Immutable wrapper around array_to_string so generated tsvector columns can index TEXT[] fields
CREATE OR REPLACE FUNCTION immutable_array_to_text(arr TEXT[])
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT coalesce(array_to_string(arr, ' '), '')
$$;

CREATE TABLE IF NOT EXISTS trials (
  nct_id TEXT PRIMARY KEY,
  brief_title TEXT NOT NULL,
  official_title TEXT,
  brief_summary TEXT NOT NULL,
  conditions TEXT[] NOT NULL DEFAULT '{}',
  interventions TEXT[] NOT NULL DEFAULT '{}',
  overall_status TEXT NOT NULL,
  phases TEXT[] NOT NULL DEFAULT '{}',
  min_age_years INT,
  max_age_years INT,
  sex TEXT,
  locations JSONB NOT NULL DEFAULT '[]'::jsonb,
  location_search TEXT NOT NULL DEFAULT '',
  eligibility_criteria TEXT NOT NULL DEFAULT '',
  inclusion_lines TEXT[] NOT NULL DEFAULT '{}',
  exclusion_lines TEXT[] NOT NULL DEFAULT '{}',
  source_url TEXT NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (
    setweight(
      to_tsvector(
        'english',
        coalesce(brief_title, '') || ' ' ||
        immutable_array_to_text(conditions) || ' ' ||
        immutable_array_to_text(interventions)
      ),
      'A'
    ) ||
    setweight(to_tsvector('english', coalesce(brief_summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(eligibility_criteria, '')), 'C')
  ) STORED,
  embedding vector(384),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Full-text inverted index
CREATE INDEX IF NOT EXISTS idx_trials_tsv
  ON trials USING GIN (tsv);

-- Dense semantic HNSW cosine index
CREATE INDEX IF NOT EXISTS idx_trials_embedding_hnsw
  ON trials USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Structured clinical filter indexes
CREATE INDEX IF NOT EXISTS idx_trials_status
  ON trials (overall_status);

CREATE INDEX IF NOT EXISTS idx_trials_min_age
  ON trials (min_age_years);

CREATE INDEX IF NOT EXISTS idx_trials_max_age
  ON trials (max_age_years);

CREATE INDEX IF NOT EXISTS idx_trials_phases
  ON trials USING GIN (phases);
