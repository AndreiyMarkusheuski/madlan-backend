CREATE TYPE "DatePrecision" AS ENUM ('MONTH', 'DAY');

CREATE TABLE "Dataset" (
  "id" TEXT NOT NULL,
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rowCount" INTEGER NOT NULL,
  "qualityReport" JSONB NOT NULL,
  CONSTRAINT "Dataset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ActiveDataset" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "datasetId" TEXT NOT NULL,
  CONSTRAINT "ActiveDataset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ActiveDataset_singleton" CHECK ("id" = 1),
  CONSTRAINT "ActiveDataset_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ActiveDataset_datasetId_key" ON "ActiveDataset"("datasetId");

CREATE TABLE "Deal" (
  "id" SERIAL NOT NULL,
  "datasetId" TEXT NOT NULL,
  "dealId" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "neighborhood" TEXT,
  "street" TEXT,
  "propertyType" TEXT NOT NULL,
  "rooms" DOUBLE PRECISION NOT NULL,
  "sizeSqm" DOUBLE PRECISION,
  "floor" INTEGER,
  "totalFloors" INTEGER,
  "yearBuilt" INTEGER,
  "condition" TEXT,
  "hasElevator" BOOLEAN,
  "hasParking" BOOLEAN,
  "hasBalcony" BOOLEAN,
  "hasSafeRoom" BOOLEAN,
  "dealDate" DATE NOT NULL,
  "datePrecision" "DatePrecision" NOT NULL,
  "priceNis" INTEGER NOT NULL,
  "source" TEXT,
  CONSTRAINT "Deal_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Deal_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Deal_datasetId_dealId_key" ON "Deal"("datasetId", "dealId");
CREATE INDEX "Deal_datasetId_city_propertyType_rooms_idx" ON "Deal"("datasetId", "city", "propertyType", "rooms");
GRANT SELECT ON "Dataset", "Deal", "ActiveDataset" TO madlan_app;
