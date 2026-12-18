import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) {
      throw new Error(
        'DATABASE_URL is not set. Copy .env.example to .env and configure the database connection.',
      );
    }
    this.pool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      // Abort any single statement that runs longer than 15 s so a pathological query
      // cannot hold a pooled connection indefinitely.
      statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS || 15_000),
    });
    // Without a listener, an error on an idle pooled client (e.g. the database restarting)
    // is emitted as an unhandled 'error' event and crashes the Node process.
    this.pool.on('error', (err) => {
      this.logger.error(`Idle PostgreSQL client error: ${err.message}`);
    });
  }

  private readonly logger = new Logger(DatabaseService.name);

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
