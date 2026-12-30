import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { describe, expect, it } from 'vitest';

import { nctTable } from '../server/db/schema/nct';
import { roadTaxTable } from '../server/db/schema/road-tax';
import { tyreTable } from '../server/db/schema/tyre';
import { pollutionCertificateTable } from '../server/db/schema/pucc';
import { vehicleTable } from '../server/db/schema/vehicle';
import * as schema from '../server/db/schema';

describe('Road Tax, NCT, and Tyre database foundations', () => {
  it('exports new tables while retaining PUCC compatibility', () => {
    expect(schema.roadTaxTable).toBe(roadTaxTable);
    expect(schema.nctTable).toBe(nctTable);
    expect(schema.tyreTable).toBe(tyreTable);
    expect(schema.pollutionCertificateTable).toBe(pollutionCertificateTable);
  });

  it('adds wheel layout to vehicles with a car default', () => {
    expect(vehicleTable.wheelLayout.default).toBe('car');
    expect(vehicleTable.wheelLayout.notNull).toBe(true);
  });

  it('stores an optional per-vehicle tyre health image', () => {
    expect(vehicleTable.tyreHealthImage.notNull).toBe(false);
  });

  it('defines checks and a partial unique active-position index for tyres', () => {
    const config = getTableConfig(tyreTable);
    const activePositionIndex = config.indexes.find(
      (index) => index.config.name === 'tyres_vehicle_position_active_unique'
    );

    const whereTail = activePositionIndex?.config.where?.queryChunks.at(-1) as
      { value?: string[] } | undefined;

    expect(config.checks.length).toBeGreaterThan(0);
    expect(activePositionIndex?.config.unique).toBe(true);
    expect(whereTail?.value?.join('')).toContain("= 'active'");
  });
});
