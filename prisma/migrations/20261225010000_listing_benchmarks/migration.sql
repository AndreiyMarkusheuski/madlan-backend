ALTER TABLE "Listing"
ADD COLUMN "comparisonScore" DOUBLE PRECISION,
ADD COLUMN "medianPricePerSqmNis" DOUBLE PRECISION,
ADD COLUMN "comparableDealsCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "comparisonFromDate" DATE,
ADD COLUMN "comparisonToDate" DATE,
ADD COLUMN "comparableDealIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "comparisonUnavailableReason" TEXT;

GRANT UPDATE (
    "comparisonScore",
    "medianPricePerSqmNis",
    "comparableDealsCount",
    "comparisonFromDate",
    "comparisonToDate",
    "comparableDealIds",
    "comparisonUnavailableReason"
)
ON "Listing"
TO madlan_app;