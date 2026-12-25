import type {
    Prisma,
    PrismaClient,
  } from '@prisma/client';
  
  import { rebuildBenchmarks } from './rebuild-benchmarks.js';
  
  type ImportOperation = (
    transaction: Prisma.TransactionClient,
  ) => Promise<number>;
  
  export async function importWithBenchmarks(
    prisma: PrismaClient,
    insert: ImportOperation,
  ): Promise<number> {
    return prisma.$transaction(
      async (transaction) => {
        const inserted = await insert(transaction);
  
        if (inserted > 0) {
          await rebuildBenchmarks(transaction);
        }
  
        return inserted;
      },
      {
        timeout: 120_000,
      },
    );
  }