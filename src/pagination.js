const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const MAX_OFFSET = 10_000;

function positiveInteger(value, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export function parsePagination(url, { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}) {
  const limit = Math.min(maxLimit, Math.max(1, positiveInteger(url?.searchParams?.get("limit"), defaultLimit)));
  const offset = Math.min(MAX_OFFSET, positiveInteger(url?.searchParams?.get("offset"), 0));
  return { limit, offset };
}

export function pageResult(rows, page) {
  const hasMore = rows.length > page.limit;
  return {
    rows: hasMore ? rows.slice(0, page.limit) : rows,
    pagination: { limit: page.limit, offset: page.offset, has_more: hasMore }
  };
}

export const paginationLimits = Object.freeze({ default_limit: DEFAULT_LIMIT, max_limit: MAX_LIMIT, max_offset: MAX_OFFSET });
