import { BadRequestException, Injectable } from '@nestjs/common';
import type { LocationValue } from '@rvc/contracts';
import { DatabaseService } from '../../database/database.service';

interface LocationRow {
  country_code: string;
  region_code: string | null;
  city_name: string | null;
  source: 'device' | 'manual';
  updated_at: Date;
}

/**
 * One-time location, stored as country/region/city. No coordinates are kept and
 * no continuous tracking occurs: the client resolves a place and sends it once.
 */
@Injectable()
export class LocationService {
  constructor(private readonly db: DatabaseService) {}

  async get(userId: string): Promise<LocationValue | null> {
    const { rows } = await this.db.query<LocationRow>('SELECT * FROM user_location WHERE user_id = $1', [userId]);
    return rows[0] ? this.toValue(rows[0]) : null;
  }

  async set(
    userId: string,
    input: { countryCode: string; regionCode?: string | null; cityName?: string | null; source: 'device' | 'manual' },
  ): Promise<LocationValue> {
    const countryCode = input.countryCode.toUpperCase();
    if (!/^[A-Z]{2}$/.test(countryCode)) throw new BadRequestException('Invalid country code');
    const { rows } = await this.db.query<LocationRow>(
      `INSERT INTO user_location (user_id, country_code, region_code, city_name, source, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (user_id) DO UPDATE SET country_code = EXCLUDED.country_code, region_code = EXCLUDED.region_code,
         city_name = EXCLUDED.city_name, source = EXCLUDED.source, updated_at = now()
       RETURNING *`,
      [userId, countryCode, input.regionCode ?? null, input.cityName ?? null, input.source],
    );
    return this.toValue(rows[0]);
  }

  private toValue(row: LocationRow): LocationValue {
    return {
      countryCode: row.country_code,
      regionCode: row.region_code,
      cityName: row.city_name,
      source: row.source,
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
