ALTER TABLE "Listing"
ADD COLUMN "comparisonLevel" TEXT NOT NULL DEFAULT 'unavailable',
ADD COLUMN "comparisonRoomsTolerance" DOUBLE PRECISION;

UPDATE "Listing"
SET
    "comparisonLevel" = 'neighborhood',
    "comparisonRoomsTolerance" = 0.5
WHERE "comparisonScore" IS NOT NULL;

GRANT UPDATE (
    "comparisonLevel",
    "comparisonRoomsTolerance"
)
ON "Listing"
TO madlan_app;