import { apiRequest, mutateJson } from "@openrin/admin-runtime";
import type { UpdateShowcaseHomeSettingsInput } from "../lib/schemas.ts";
import type {
  PaginatedShowcaseResult,
  ProductPlatformLink,
  ShowcaseFeature,
  ShowcaseHomeSettings,
  ShowcaseProductDTO,
  ShowcaseStatus,
} from "../lib/types.ts";

const BASE = "/api/v1/admin/showcase";

export interface ShowcaseProductPayload {
  slug: string;
  name: string;
  tagline: string;
  iconUrl: string;
  version: string;
  category: string;
  tags: string[];
  platforms: ProductPlatformLink[];
  screenshots: string[];
  features: ShowcaseFeature[];
  bodyMd: string;
  status: ShowcaseStatus;
  includeInFeed: boolean;
  sortOrder: number;
}

export const showcaseApi = {
  list(params: {
    page: number;
    pageSize: number;
    status?: ShowcaseStatus | "";
    q?: string;
  }): Promise<PaginatedShowcaseResult> {
    const qs = new URLSearchParams({
      page: String(params.page),
      pageSize: String(params.pageSize),
    });
    if (params.status) qs.set("status", params.status);
    if (params.q?.trim()) qs.set("q", params.q.trim());
    return apiRequest<PaginatedShowcaseResult>(`${BASE}/products?${qs.toString()}`, {
      method: "GET",
    });
  },

  create(payload: ShowcaseProductPayload): Promise<{ item: ShowcaseProductDTO }> {
    return mutateJson<{ item: ShowcaseProductDTO }>("POST", `${BASE}/products`, payload);
  },

  update(
    id: number,
    payload: Partial<ShowcaseProductPayload>,
  ): Promise<{ item: ShowcaseProductDTO }> {
    return mutateJson<{ item: ShowcaseProductDTO }>("PATCH", `${BASE}/products/${id}`, payload);
  },

  updateStatus(id: number, status: ShowcaseStatus): Promise<{ item: ShowcaseProductDTO }> {
    return mutateJson<{ item: ShowcaseProductDTO }>("PATCH", `${BASE}/products/${id}/status`, {
      status,
    });
  },

  remove(id: number): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`${BASE}/products/${id}`, { method: "DELETE" });
  },

  getSettings(): Promise<{ settings: ShowcaseHomeSettings }> {
    return apiRequest<{ settings: ShowcaseHomeSettings }>(`${BASE}/settings`, { method: "GET" });
  },

  updateSettings(
    patch: UpdateShowcaseHomeSettingsInput,
  ): Promise<{ settings: ShowcaseHomeSettings }> {
    return mutateJson<{ settings: ShowcaseHomeSettings }>("PATCH", `${BASE}/settings`, patch);
  },
};
