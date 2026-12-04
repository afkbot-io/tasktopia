import type { Db } from "../db";
import type { Rect } from "../../shared/contracts";
import { cityTransitStopReservations, readCityTransitStopPlan as parseCityTransitStopPlan, type CityTransitStopPlan } from "../../shared/city-transit-stops";

export async function countryTransitStopReservations(db: Db, countryId: string, purpose: 'PARCEL' | 'ROAD' = 'PARCEL', excludeLayoutId?: string): Promise<Rect[]> {
  return (await readCountryTransitStopPlans(db,countryId,excludeLayoutId)).flatMap(plan => cityTransitStopReservations(plan,purpose));
}
export async function readCountryTransitStopPlans(db: Db, countryId: string, excludeLayoutId?: string): Promise<CityTransitStopPlan[]> {
  const rows = await db.prepare(`SELECT s.layout_id,s.plan_json FROM city_transit_stop_plans_v1 s
    JOIN city_layouts_v1 l ON l.id=s.layout_id WHERE l.country_id=? AND l.status='ACTIVE'
    AND (?::text IS NULL OR s.layout_id<>?) ORDER BY s.layout_id`)
    .all<{ layout_id: string; plan_json: unknown }>(countryId,excludeLayoutId??null,excludeLayoutId??null);
  return rows.map(row => parseCityTransitStopPlan(row.plan_json,row.layout_id));
}
