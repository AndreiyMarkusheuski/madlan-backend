export type SearchFiltersRequest = {
    city?: string;
  propertyType?: string;
  rooms?: number;
};

export type SearchResponse = {
  dealId: string;
  priceNis: number;
  pricePerSqmNis: number;
  city: string;
  propertyType: string;
  rooms: number;
};