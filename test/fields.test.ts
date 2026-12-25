import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  isInt32,
  normalizeCity,
  parseBoolean,
  parseDealDate,
  parseNumber,
  parsePrice,
  parseRooms,
} from '../src/helpers/fields.js';
import { CONDITIONS, PROPERTY_TYPES, SOURCES } from '../src/helpers/dictionaries.js';

test('field dictionaries retain known categories and city aliases', () => {
  assert.equal(normalizeCity(' TEL AVIV-YAFO '), 'תל אביב-יפו');
  assert.equal(normalizeCity('ב״ש'), 'באר שבע');
  assert.equal(normalizeCity('מודיעין מכבים רעות'), 'מודיעין-מכבים-רעות');
  assert.equal(normalizeCity('בית-שמש'), 'בית שמש');
  assert.equal(normalizeCity('Jerusalem'), 'ירושלים');
  assert.equal(normalizeCity('יישוב אחר'), 'יישוב אחר');
  assert.equal(PROPERTY_TYPES.has('דירה'), true);
  assert.equal(CONDITIONS.has('משופץ'), true);
  assert.equal(SOURCES.has('מתווך'), true);
});

test('field parsers retain numeric and boolean rules', () => {
  assert.equal(parsePrice('₪ 1,234.50'), 1234.5);
  assert.equal(parsePrice('12,34'), null);
  assert.equal(parseRooms('3.5 חדרים'), 3.5);
  assert.equal(parseNumber('1,000'), null);
  assert.equal(parseBoolean(' YES '), true);
  assert.equal(parseBoolean('לא'), false);
  assert.equal(parseBoolean('unknown'), null);
  assert.equal(isInt32(2147483647), true);
  assert.equal(isInt32(2147483648), false);
});

test('dates are strictly formatted, valid UTC dates with precision', () => {
  for (const input of ['2024-02-29', '29/02/2024', '29.02.2024']) {
    assert.deepEqual(parseDealDate(input), {
      dealDate: new Date('2024-02-29T00:00:00.000Z'),
      datePrecision: 'DAY',
    });
  }
  assert.deepEqual(parseDealDate('fEb 2024'), {
    dealDate: new Date('2024-02-01T00:00:00.000Z'),
    datePrecision: 'MONTH',
  });
  for (const input of ['2023-02-29', '2024-2-29', '29/02.2024', 'Feb 0099', 'February 2024', '01/01/0000']) {
    assert.equal(parseDealDate(input), null, input);
  }
});
