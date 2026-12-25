import { CONDITIONS, PROPERTY_TYPES } from './dictionaries.js';
import {
  parseNumber,
  parsePrice,
  parseRooms,
  parseBoolean,
  normalizeCity,
  isInt32,
} from './fields.js';

import { propertySchema, type Property } from '../schemas/property.js';
import type { PropertyCsvRow } from '../schemas/csv.js';
import { clean, optional } from '../utils/text.js';
import { getValidationReasons } from '../utils/validation.js';

export interface NormalizedProperty {
  property: Property | null;
  reasons: string[];
}

function validOptionalInteger(
  raw: string,
  value: number | null,
): boolean {
  return (
    clean(raw) === '' ||
    (value !== null && isInt32(value))
  );
}

export function normalizeProperty(
  row: PropertyCsvRow,
): NormalizedProperty {
  const city = normalizeCity(row.city);
  const propertyType = clean(row.property_type);
  const rooms = parseRooms(row.rooms);
  const priceNis = parsePrice(row.price_nis);
  const area = parseNumber(row.size_sqm);
  const floor = parseNumber(row.floor);
  const totalFloors = parseNumber(row.total_floors);
  const yearBuilt = parseNumber(row.year_built);
  const condition = optional(row.condition);

  const reasons: string[] = [];

  if (!city) reasons.push('city');

  if (!PROPERTY_TYPES.has(propertyType)) {
    reasons.push('property_type');
  }

  if (rooms === null || rooms <= 0) {
    reasons.push('rooms');
  }

  if (
    priceNis === null ||
    !isInt32(priceNis) ||
    priceNis < 0
  ) {
    reasons.push('price_nis');
  }

  if (!validOptionalInteger(row.floor, floor)) {
    reasons.push('floor');
  }

  if (
    !validOptionalInteger(row.total_floors, totalFloors) ||
    (totalFloors !== null && totalFloors < 0)
  ) {
    reasons.push('total_floors');
  }

  if (!validOptionalInteger(row.year_built, yearBuilt)) {
    reasons.push('year_built');
  }

  if (reasons.length) {
    return { property: null, reasons };
  }

  const result = propertySchema.safeParse({
    city,
    propertyType,
    rooms,
    priceNis,
    neighborhood: optional(row.neighborhood),
    street: optional(row.street),
    sizeSqm: area !== null && area > 0 ? area : null,
    floor,
    totalFloors,
    yearBuilt,
    condition:
      condition && CONDITIONS.has(condition)
        ? condition
        : null,
    hasElevator: parseBoolean(row.has_elevator),
    hasParking: parseBoolean(row.has_parking),
    hasBalcony: parseBoolean(row.has_balcony),
    hasSafeRoom: parseBoolean(row.has_safe_room),
  });

  if (!result.success) {
    return {
      property: null,
      reasons: getValidationReasons(result.error),
    };
  }

  return {
    property: result.data,
    reasons: [],
  };
}