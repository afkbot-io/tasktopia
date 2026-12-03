import type { PlanCityDto, PlanCityPageDto, PlanDistrictDto } from "../shared/contracts";
import { api } from "./api";

export async function readPlanCities(countryId: string, signal: AbortSignal): Promise<PlanCityDto[]> {
  const items: PlanCityDto[] = [];
  const seenIds = new Set<string>();
  const seenCursors = new Set<string>();
  const query = new URLSearchParams({ countryId, limit: "50" });
  let cursor: string | null = null;
  do {
    if (cursor) query.set("cursor", cursor);
    const page = await api<PlanCityPageDto>(`/api/plan/cities-page?${query}`, { signal });
    signal.throwIfAborted();
    for (const city of page.items) {
      if (seenIds.has(city.id)) throw new Error("Повторяющаяся страница городов");
      seenIds.add(city.id);
      items.push(city);
    }
    cursor = page.nextCursor;
    if (cursor) {
      if (seenCursors.has(cursor)) throw new Error("Повторяющаяся страница городов");
      seenCursors.add(cursor);
    }
  } while (cursor);
  return items;
}

export function readPlanDistricts(countryId: string, cityId: string, signal: AbortSignal) {
  const query = new URLSearchParams({ countryId });
  return api<PlanDistrictDto[]>(`/api/plan/cities/${encodeURIComponent(cityId)}/districts?${query}`, { signal });
}
