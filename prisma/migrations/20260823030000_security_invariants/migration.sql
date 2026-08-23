-- Repair any historical quota drift before enforcing the invariant.
UPDATE "User" AS "user"
SET "storageUsedBytes" = LEAST(2147483647::BIGINT, COALESCE((
    SELECT SUM("file"."sizeBytes")
    FROM "StoredFile" AS "file"
    WHERE "file"."ownerId" = "user"."id"
), 0))::INTEGER;

-- Keep corrupted counters and invalid file sizes from entering the database.
ALTER TABLE "User"
ADD CONSTRAINT "User_storageUsedBytes_nonnegative"
CHECK ("storageUsedBytes" >= 0),
ADD CONSTRAINT "User_storageLimitBytes_nonnegative"
CHECK ("storageLimitBytes" >= 0),
ADD CONSTRAINT "User_storageUsedBytes_within_integer_range"
CHECK ("storageUsedBytes" <= 2147483647);

ALTER TABLE "StoredFile"
ADD CONSTRAINT "StoredFile_sizeBytes_nonnegative"
CHECK ("sizeBytes" >= 0);

-- Deletions are recorded transactionally and retried until Supabase confirms
-- that the corresponding object has been removed.
CREATE TABLE "StorageDeletion" (
    "id" SERIAL NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "storageKey" TEXT NOT NULL,
    "storageProvider" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StorageDeletion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StorageDeletion_ownerId_positive" CHECK ("ownerId" > 0),
    CONSTRAINT "StorageDeletion_sizeBytes_nonnegative" CHECK ("sizeBytes" >= 0),
    CONSTRAINT "StorageDeletion_attempts_nonnegative" CHECK ("attempts" >= 0)
);

CREATE UNIQUE INDEX "StorageDeletion_storageKey_key"
ON "StorageDeletion"("storageKey");

CREATE INDEX "StorageDeletion_ownerId_idx"
ON "StorageDeletion"("ownerId");

CREATE INDEX "StorageDeletion_nextAttemptAt_idx"
ON "StorageDeletion"("nextAttemptAt");
