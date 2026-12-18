import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { MlClientService } from '../ml/ml-client.service';

@Controller()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly ml: MlClientService,
  ) {}

  @Get('health')
  async health() {
    let dbOk = false;
    try {
      await this.db.query('SELECT 1');
      dbOk = true;
    } catch (err) {
      this.logger.error(`Database health check failed: ${(err as Error).message}`);
      dbOk = false;
    }

    let mlStatus: Record<string, unknown> = { status: 'unreachable' };
    try {
      mlStatus = (await this.ml.health()) as unknown as Record<string, unknown>;
    } catch (err) {
      this.logger.warn(`ML service health check failed: ${(err as Error).message}`);
      mlStatus = { status: 'unreachable' };
    }

    return {
      status: dbOk && mlStatus.status === 'ok' ? 'ok' : 'degraded',
      database: dbOk ? 'ok' : 'error',
      mlService: mlStatus,
    };
  }

  @Get('stats')
  async stats() {
    try {
      return await this.collectStats();
    } catch (err) {
      this.logger.error(`Database stats query failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException('Database health check failed');
    }
  }

  private async collectStats() {
    const [counts, statusBreakdown, indexes, size] = await Promise.all([
      this.db.query<{ total: string; embedded: string }>(
        'SELECT COUNT(*)::text AS total, COUNT(embedding)::text AS embedded FROM trials',
      ),
      this.db.query<{ overall_status: string; count: string }>(
        'SELECT overall_status, COUNT(*)::text AS count FROM trials GROUP BY overall_status ORDER BY COUNT(*) DESC',
      ),
      this.db.query<{ indexname: string; indexdef: string }>(
        "SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'trials' ORDER BY indexname",
      ),
      this.db.query<{ total_size: string }>(
        "SELECT pg_size_pretty(pg_total_relation_size('trials')) AS total_size",
      ),
    ]);

    return {
      trialCount: Number(counts.rows[0]?.total ?? 0),
      embeddedCount: Number(counts.rows[0]?.embedded ?? 0),
      tableSize: size.rows[0]?.total_size ?? '0 bytes',
      statusBreakdown: statusBreakdown.rows.map((r) => ({
        status: r.overall_status,
        count: Number(r.count),
      })),
      indexes: indexes.rows,
    };
  }
}
