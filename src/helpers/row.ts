import { headers, type CsvRow } from './csv.js';
import { CONDITIONS, PROPERTY_TYPES, SOURCES } from './dictionaries.js';
import {
  parseNumber,
  parsePrice,
  parseRooms,
  parseBoolean,
  normalizeCity,
  parseDealDate,
  isInt32,
} from './fields.js';
import { clean, optional } from './text.js';
import { dealSchema, type Deal } from '../schemas/deal.js';

const PRICE_PER_SQM_TOLERANCE_NIS = 1;

function validOptionalInteger(raw: string, value: number | null) {
  return clean(raw) === '' || (value !== null && isInt32(value));
}

export type NormalizedRow = {
  id: string;
  signature: string;
  deal: Deal | null;
  reasons: string[];
  pricePerSqmDiscrepancy: boolean;
};

export function normalizeRow(row: CsvRow): NormalizedRow {
  const id = clean(row.deal_id);
  const city = normalizeCity(row.city);
  const propertyType = clean(row.property_type);
  const rooms = parseRooms(row.rooms);
  const price = parsePrice(row.price_nis);
  const dealDate = parseDealDate(row.deal_date);
  const area = parseNumber(row.size_sqm);
  const floor = parseNumber(row.floor);
  const totalFloors = parseNumber(row.total_floors);
  const yearBuilt = parseNumber(row.year_built);
  const reasons: string[] = [];
  if (!id) reasons.push('deal_id');
  if (!city) reasons.push('city');
  if (!PROPERTY_TYPES.has(propertyType)) reasons.push('property_type');
  if (rooms === null || rooms <= 0) reasons.push('rooms');
  if (price === null || !isInt32(price) || price < 0) reasons.push('price_nis');
  if (dealDate === null) reasons.push('deal_date');
  if (!validOptionalInteger(row.floor, floor)) reasons.push('floor');
  if (!validOptionalInteger(row.total_floors, totalFloors) || (totalFloors !== null && totalFloors < 0))
    reasons.push('total_floors');
  if (!validOptionalInteger(row.year_built, yearBuilt)) reasons.push('year_built');
  const supplied = parseNumber(row.price_per_sqm);
  const pricePerSqmDiscrepancy =
    price !== null &&
    area !== null &&
    area > 0 &&
    supplied !== null &&
    Math.abs(supplied - price / area) > PRICE_PER_SQM_TOLERANCE_NIS;
  const condition = optional(row.condition);
  const source = optional(row.source);
  let deal: Deal | null = null;
  if (!reasons.length && rooms !== null && price !== null && dealDate !== null) {
    const candidate = {
      dealId: id,
      city,
      neighborhood: optional(row.neighborhood),
      street: optional(row.street),
      propertyType,
      rooms,
      sizeSqm: area !== null && area > 0 ? area : null,
      floor,
      totalFloors,
      yearBuilt,
      condition: condition && CONDITIONS.has(condition) ? condition : null,
      hasElevator: parseBoolean(row.has_elevator),
      hasParking: parseBoolean(row.has_parking),
      hasBalcony: parseBoolean(row.has_balcony),
      hasSafeRoom: parseBoolean(row.has_safe_room),
      ...dealDate,
      priceNis: price,
      source: source && SOURCES.has(source) ? source : null,
    };
    const result = dealSchema.safeParse(candidate);
    if (result.success) deal = result.data;
    else for (const issue of result.error.issues) {
      const field = String(issue.path[0]).replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
      if (!reasons.includes(field)) reasons.push(field);
    }
  }
  return {
    id,
    signature: JSON.stringify(headers.map((header) => clean(row[header]))),
    deal,
    reasons,
    pricePerSqmDiscrepancy,
  };
}
