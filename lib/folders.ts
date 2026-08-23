import { Prisma } from "../generated/prisma/client.ts";
import { MAX_FOLDER_DEPTH } from "./limits.ts";

type QueryClient = Pick<Prisma.TransactionClient, "$queryRaw">;

export interface FolderTrailRecord {
  id: number;
  name: string;
  parentId: number | null;
  depth: number;
}

export const getOwnedFolderTrail = async (
  client: QueryClient,
  folderId: number,
  ownerId: number,
): Promise<FolderTrailRecord[] | null> => {
  const trail = await client.$queryRaw<FolderTrailRecord[]>(Prisma.sql`
    WITH RECURSIVE "ancestors" AS (
      SELECT
        "folder"."id",
        "folder"."name",
        "folder"."parentId",
        1 AS "depth",
        ARRAY["folder"."id"] AS "path"
      FROM "Folder" AS "folder"
      WHERE "folder"."id" = ${folderId}
        AND "folder"."ownerId" = ${ownerId}

      UNION ALL

      SELECT
        "parent"."id",
        "parent"."name",
        "parent"."parentId",
        "ancestors"."depth" + 1,
        "ancestors"."path" || "parent"."id"
      FROM "Folder" AS "parent"
      INNER JOIN "ancestors"
        ON "parent"."id" = "ancestors"."parentId"
      WHERE "parent"."ownerId" = ${ownerId}
        AND "ancestors"."depth" <= ${MAX_FOLDER_DEPTH}
        AND NOT "parent"."id" = ANY("ancestors"."path")
    )
    SELECT "id", "name", "parentId", "depth"
    FROM "ancestors"
    ORDER BY "depth" DESC
  `);

  if (trail.length === 0) return null;
  return trail;
};

export const getOwnedDescendantFolderIds = async (
  client: QueryClient,
  folderId: number,
  ownerId: number,
): Promise<number[]> => {
  const descendants = await client.$queryRaw<Array<{ id: number }>>(Prisma.sql`
    WITH RECURSIVE "descendants" AS (
      SELECT "folder"."id"
      FROM "Folder" AS "folder"
      WHERE "folder"."id" = ${folderId}
        AND "folder"."ownerId" = ${ownerId}

      UNION

      SELECT "child"."id"
      FROM "Folder" AS "child"
      INNER JOIN "descendants"
        ON "child"."parentId" = "descendants"."id"
      WHERE "child"."ownerId" = ${ownerId}
    )
    SELECT "id" FROM "descendants"
  `);

  return descendants.map(({ id }) => id);
};

export const folderDepthIsAllowed = (trail: FolderTrailRecord[]): boolean =>
  trail.length <= MAX_FOLDER_DEPTH && trail[0]?.parentId === null;

export const canCreateChildFolder = (trail: FolderTrailRecord[]): boolean =>
  folderDepthIsAllowed(trail) && trail.length < MAX_FOLDER_DEPTH;
