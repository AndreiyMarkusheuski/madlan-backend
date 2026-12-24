BEGIN;
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM "Dataset") > 1 THEN
    RAISE EXCEPTION 'Cannot collapse multiple datasets into one Deal table';
  END IF;
END $$;
ALTER TABLE "Deal" DROP COLUMN "datasetId";
DROP TABLE "ActiveDataset";
DROP TABLE "Dataset";
CREATE UNIQUE INDEX "Deal_dealId_key" ON "Deal"("dealId");
CREATE INDEX "Deal_city_propertyType_rooms_idx" ON "Deal"("city", "propertyType", "rooms");
GRANT SELECT, INSERT ON "Deal" TO madlan_app;
GRANT USAGE ON SEQUENCE "Deal_id_seq" TO madlan_app;
COMMIT;
