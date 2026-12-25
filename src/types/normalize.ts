import type { Deal } from '../schemas/deal.js';

export interface NormalizedEntity<T> {
  id: string;
  signature: string;
  entity: T | null;
  reasons: string[];
}

export interface RowError {
  row: number;
  reasons: string[];
}

export interface UniqueSelection<T> {
  entities: T[];
  conflicts: Set<number>;
  uniqueIds: number;
  duplicateRows: number;
  conflictingIds: number;
}

export interface NormalizationReport {
  rawRows: number;
  uniqueIds: number;
  duplicateRows: number;
  conflictingIds: number;
  invalidRows: number;
  excludedRows: number;
  errors: RowError[];
}

export interface DealNormalizationReport extends NormalizationReport {
  pricePerSqmDiscrepancies: number;
}

export interface NormalizedDataset {
  deals: Deal[];
  report: DealNormalizationReport;
}