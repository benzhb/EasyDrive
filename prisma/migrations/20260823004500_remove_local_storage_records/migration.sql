-- Remove legacy local-file usage from each user's quota before deleting the
-- metadata. GREATEST protects against an already-inconsistent negative total.
UPDATE "User" AS "user"
SET "storageUsedBytes" = GREATEST(
    0,
    "user"."storageUsedBytes" - COALESCE((
        SELECT SUM("file"."sizeBytes")::INTEGER
        FROM "StoredFile" AS "file"
        WHERE "file"."ownerId" = "user"."id"
          AND "file"."storageProvider" = 'local'
    ), 0)
)
WHERE EXISTS (
    SELECT 1
    FROM "StoredFile" AS "file"
    WHERE "file"."ownerId" = "user"."id"
      AND "file"."storageProvider" = 'local'
);

-- The corresponding local bytes have been removed from uploads/.
DELETE FROM "StoredFile"
WHERE "storageProvider" = 'local';
