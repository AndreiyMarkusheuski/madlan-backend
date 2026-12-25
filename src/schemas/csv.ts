export const propertyHeaders = [
    'city',
    'neighborhood',
    'street',
    'property_type',
    'rooms',
    'size_sqm',
    'floor',
    'total_floors',
    'year_built',
    'condition',
    'has_elevator',
    'has_parking',
    'has_balcony',
    'has_safe_room',
    'price_nis',
  ] as const;
  
  export const dealHeaders = [
    ...propertyHeaders,
    'deal_id',
    'deal_date',
    'price_per_sqm',
    'source',
  ] as const;
  
  export const listingHeaders = [
    ...dealHeaders,
    'listing_id',
    'description',
  ] as const;
  
  export type PropertyCsvRow = Record<
    (typeof propertyHeaders)[number],
    string
  >;
  
  export type DealCsvRow = Record<
    (typeof dealHeaders)[number],
    string
  >;
  
  export type ListingCsvRow = Record<
    (typeof listingHeaders)[number],
    string
  >;