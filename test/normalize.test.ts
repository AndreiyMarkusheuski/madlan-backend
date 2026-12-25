import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { normalizeDeals } from '../src/helpers/normalize-deals.js';
import {
  dealHeaders as headers,
  type DealCsvRow as CsvRow,
} from '../src/schemas/csv.js';

const header = headers.join(',');
const row = (id: string, changes: Partial<CsvRow> = {}) => {
  const fields: CsvRow = {
    deal_id: id,
    city: 'תל אביב',
    neighborhood: ' מרכז  העיר ',
    street: 'הרצל',
    property_type: 'דירה',
    rooms: '3.5 חדרים',
    size_sqm: '100',
    floor: '0',
    total_floors: '8',
    year_built: '2030',
    condition: 'שמור',
    has_elevator: 'כן',
    has_parking: '',
    has_balcony: 'no',
    has_safe_room: 'unknown',
    deal_date: 'Jul 2025',
    price_nis: '₪1,800,000',
    price_per_sqm: '18000',
    source: 'מתווך',
    ...changes,
  };
  return headers.map((key) => `"${fields[key].replaceAll('"', '""')}"`).join(',');
};
const csv = (...rows: string[]) => Buffer.from('\ufeff' + [header, ...rows].join('\n'));

test('normalizes values and preserves unknowns, zero and month precision', () => {
  const { deals, report } = normalizeDeals(
    csv(
      row('A'),
      row('B', { city: 'ב״ש', deal_date: '2024-02-29', price_nis: '0', price_per_sqm: '10' }),
      row('C', { city: 'Tel Aviv-Yafo', deal_date: '31.12.2023', price_nis: '18000', price_per_sqm: '180' }),
    ),
  );
  assert.equal(report.rawRows, 3);
  assert.equal(report.uniqueIds, 3);
  assert.equal(deals[0].city, 'תל אביב-יפו');
  assert.equal(deals[1].city, 'באר שבע');
  assert.equal(deals[0].neighborhood, 'מרכז העיר');
  assert.equal(deals[0].rooms, 3.5);
  assert.equal(deals[0].floor, 0);
  assert.equal(deals[0].yearBuilt, 2030);
  assert.equal(deals[0].hasParking, null);
  assert.equal(deals[0].hasSafeRoom, null);
  assert.equal(deals[0].hasElevator, true);
  assert.equal(deals[0].hasBalcony, false);
  assert.equal(deals[0].dealDate.toISOString(), '2025-07-01T00:00:00.000Z');
  assert.equal(deals[0].datePrecision, 'MONTH');
  assert.equal(deals[1].priceNis, 0);
  assert.equal(deals[2].priceNis, 18000);
  assert.equal(report.pricePerSqmDiscrepancies, 1);
});

test('merges equivalent rows and excludes every conflicting identifier', () => {
  const { deals, report } = normalizeDeals(
    csv(
      row('A'),
      row('A'),
      row('B'),
      row('B', { price_nis: '2000000' }),
      row('C', { deal_date: '2023-02-29' }),
    ),
  );
  assert.deepEqual(
    deals.map((d) => d.dealId),
    ['A'],
  );
  assert.equal(report.rawRows, 5);
  assert.equal(report.uniqueIds, 3);
  assert.equal(report.conflictingIds, 1);
  assert.equal(report.invalidRows, 1);
});

test('reports invalid fields and unknown booleans without discarding missing areas', () => {
  const { deals, report } = normalizeDeals(
    csv(
      row('A', { size_sqm: '', has_parking: 'unknown' }),
      row('B', { price_nis: '1,23' }),
      row('C', { floor: 'invalid' }),
      row('', {}),
    ),
  );
  assert.deepEqual(
    deals.map((d) => d.dealId),
    ['A'],
  );
  assert.equal(deals[0].sizeSqm, null);
  assert.deepEqual(report.errors, [
    { row: 3, reasons: ['price_nis'] },
    { row: 4, reasons: ['floor'] },
    { row: 5, reasons: ['deal_id'] },
  ]);
});

test('reports unsupported dates and negative prices', () => {
  const { deals, report } = normalizeDeals(
    csv(
      row('A', { deal_date: '2024-01' }),
      row('B', { price_nis: '-1' }),
      row('C', { condition: 'unknown', source: 'unknown', deal_date: '24/12/2024' }),
    ),
  );
  assert.deepEqual(report.errors, [
    { row: 2, reasons: ['deal_date'] },
    { row: 3, reasons: ['price_nis'] },
  ]);
  assert.equal(deals[0].condition, null);
  assert.equal(deals[0].source, null);
});

test('row validation is pure and quality counts overlap on invalid rows', () => {
  const invalid = {
    deal_id: '',
    city: '',
    neighborhood: '',
    street: '',
    property_type: 'unknown',
    rooms: '0',
    size_sqm: '',
    floor: 'x',
    total_floors: '',
    year_built: '',
    condition: 'unknown',
    has_elevator: 'maybe',
    has_parking: '',
    has_balcony: '',
    has_safe_room: '',
    deal_date: 'bad',
    price_nis: '-1',
    price_per_sqm: '',
    source: 'unknown',
  };
  const { report } = normalizeDeals(csv(row('', invalid)));
  assert.equal(report.invalidRows, 1);
});

test('identical invalid groups and conflicting groups are excluded without duplicate counts', () => {
  const invalid = row('A', { rooms: '0' });
  const { deals, report } = normalizeDeals(csv(invalid, invalid, row('B'), row('B', { rooms: '0' })));
  assert.deepEqual(deals, []);
  assert.equal(report.uniqueIds, 2);
  assert.equal(report.invalidRows, 3);
  assert.equal(report.conflictingIds, 1);
  assert.equal(report.excludedRows, 4);
  assert.equal(report.duplicateRows, 0);
});

test('reports invalid rows and every conflict without exposing values', () => {
  const { deals, report } = normalizeDeals(
    csv(row('A'), row('A'), row('B'), row('B', { rooms: '0' }), row('', { city: '', floor: 'bad' })),
  );
  assert.deepEqual(
    deals.map((deal) => deal.dealId),
    ['A'],
  );
  assert.deepEqual(report, {
    rawRows: 5,
    uniqueIds: 2,
    duplicateRows: 1,
    conflictingIds: 1,
    invalidRows: 2,
    excludedRows: 3,
    pricePerSqmDiscrepancies: 0,
    errors: [
      { row: 4, reasons: ['conflictingDealId'] },
      { row: 5, reasons: ['rooms', 'conflictingDealId'] },
      { row: 6, reasons: ['deal_id', 'city', 'floor'] },
    ],
  });
});
