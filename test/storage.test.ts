import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { insertDeals } from '../src/infrastructure/deals.js';
import { normalize } from '../src/import/normalize.js';
import { dealCsv } from './deal-fixture.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

test('inserts deals and skips duplicate IDs', { skip: !databaseUrl }, async () => {
  assert.equal(
    new URL(databaseUrl!).pathname,
    '/madlan_test',
    'integration tests require the isolated madlan_test database',
  );
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  const dealId = `storage-test-${randomUUID()}`;
  const deal = { ...normalize(dealCsv).deals[0], dealId };
  try {
    assert.equal(await insertDeals(db, [deal, deal]), 1);
    assert.equal(await insertDeals(db, [{ ...deal, priceNis: 12345 }]), 0);
    const saved = await db.deal.findUniqueOrThrow({ where: { dealId } });
    assert.equal(saved.priceNis, 0);
    assert.equal(saved.yearBuilt, 2100);
    assert.equal(saved.hasElevator, null);
    assert.equal(saved.hasParking, false);
    assert.equal(saved.datePrecision, 'MONTH');
  } finally {
    await db.deal.deleteMany({ where: { dealId } });
    await db.$disconnect();
  }
});
