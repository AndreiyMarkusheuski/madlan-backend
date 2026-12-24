import type { PrismaClient } from '@prisma/client';
import type { Deal } from '../domain/deals.js';

export async function insertDeals(db: PrismaClient, deals: Deal[]): Promise<number> {
  const result = await db.deal.createMany({ data: deals, skipDuplicates: true });
  return result.count;
}
