CREATE TYPE "DatePrecision" AS ENUM ('MONTH', 'DAY');

-- CreateTable
CREATE TABLE "Deal" (
    "id" SERIAL NOT NULL,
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

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Listing" (
    "id" SERIAL NOT NULL,
    "listingId" TEXT NOT NULL,
    "sourceDealId" TEXT NOT NULL,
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
    "priceNis" INTEGER NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Deal_dealId_key"
    ON "Deal"("dealId");

CREATE INDEX "Deal_city_propertyType_rooms_idx"
    ON "Deal"("city", "propertyType", "rooms");

CREATE UNIQUE INDEX "Listing_listingId_key"
    ON "Listing"("listingId");

CREATE INDEX "Listing_city_propertyType_rooms_idx"
    ON "Listing"("city", "propertyType", "rooms");

-- Application permissions
GRANT SELECT, INSERT
    ON "Deal", "Listing"
    TO madlan_app;

GRANT USAGE
    ON SEQUENCE "Deal_id_seq", "Listing_id_seq"
    TO madlan_app;