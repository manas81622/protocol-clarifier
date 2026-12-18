import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Protects administrative write endpoints (POST /trials/ingest).
 *
 * - If ADMIN_API_TOKEN is set, the request must send a matching `x-admin-token`
 *   header. Comparison is done on SHA-256 digests with crypto.timingSafeEqual so
 *   the check takes constant time regardless of where the strings differ.
 * - If ADMIN_API_TOKEN is unset, the endpoint is disabled (503) unless
 *   ENABLE_INGEST=true is set explicitly for local development.
 */
@Injectable()
export class AdminTokenGuard implements CanActivate {
  private readonly logger = new Logger(AdminTokenGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.ADMIN_API_TOKEN?.trim();

    if (!expected) {
      if (process.env.ENABLE_INGEST === 'true') {
        return true;
      }
      this.logger.warn(
        'Rejected ingest request: ADMIN_API_TOKEN is not configured and ENABLE_INGEST is not "true".',
      );
      throw new ServiceUnavailableException('Ingest endpoint is disabled');
    }

    const req = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string | string[] | undefined> }>();
    const header = req.headers['x-admin-token'];
    const provided = Array.isArray(header) ? header[0] : header;

    if (typeof provided !== 'string' || !AdminTokenGuard.safeEquals(provided, expected)) {
      throw new ForbiddenException('Invalid or missing admin token');
    }
    return true;
  }

  private static safeEquals(a: string, b: string): boolean {
    // Hashing first makes both buffers the same length (timingSafeEqual throws otherwise)
    // and avoids leaking the configured token's length.
    const ha = createHash('sha256').update(a, 'utf8').digest();
    const hb = createHash('sha256').update(b, 'utf8').digest();
    return timingSafeEqual(ha, hb);
  }
}
