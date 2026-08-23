export const parsePositiveInteger = (value: unknown): number | null => {
  const normalized = Array.isArray(value) ? value[0] : value;

  if (typeof normalized !== "string" || !/^\d+$/.test(normalized)) {
    return null;
  }

  const number = Number(normalized);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
};

export const directoryPath = (
  username: string,
  folderId: number | null,
): string => {
  const dashboardPath = `/${encodeURIComponent(username)}`;
  return folderId === null
    ? dashboardPath
    : `${dashboardPath}/folders/${folderId}`;
};

export const directoryRedirect = (
  username: string,
  folderId: number | null,
  query?: { notice?: string; error?: string },
): string => {
  const path = directoryPath(username, folderId);
  const search = new URLSearchParams();

  if (query?.notice) search.set("notice", query.notice);
  if (query?.error) search.set("error", query.error);

  const queryString = search.toString();
  return queryString ? `${path}?${queryString}` : path;
};
