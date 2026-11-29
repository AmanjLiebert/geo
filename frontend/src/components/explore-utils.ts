export const EXPLORE_PAGE_SIZE = 6;
export interface ExploreQueryState {
  q: string;
  type: string;
  page: number;
  scope?: "direct";
  image?: number;
}

export type ExploreSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function positiveInteger(value: string, fallback: number) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseExploreQuery(params: ExploreSearchParams): ExploreQueryState {
  const imageValue = first(params.image);
  const parsedImage = imageValue === "" ? undefined : Number.parseInt(imageValue, 10);

  return {
    q: first(params.q).trim().slice(0, 120),
    type: first(params.type).trim().slice(0, 160),
    page: positiveInteger(first(params.page), 1),
    ...(first(params.scope) === "direct" && { scope: "direct" }),
    image: parsedImage !== undefined && Number.isFinite(parsedImage) && parsedImage >= 0 ? parsedImage : undefined,
  };
}

export function serializeExploreQuery(state: ExploreQueryState) {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.type) params.set("type", state.type);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.scope) params.set("scope", state.scope);
  if (state.image !== undefined) params.set("image", String(state.image));
  return params.toString();
}

export function buildExploreHref(
  pathname: string,
  state: ExploreQueryState,
  patch: Partial<ExploreQueryState> = {},
) {
  const query = serializeExploreQuery({ ...state, ...patch });
  return `${pathname}${query ? `?${query}` : ""}`;
}

export function clampPage(page: number, itemCount: number, pageSize = EXPLORE_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(itemCount / pageSize));
  return Math.min(Math.max(1, page), totalPages);
}
