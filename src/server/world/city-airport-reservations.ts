import type { Db } from "../db";
import type { Rect } from "../../shared/contracts";
import { airportSiteReservations, type AirportSitePlan } from "../../shared/airport-site";

/** Persisted pads outlive a demolished terminal as protected historical land. */
export async function countryAirportReservations(db:Db,countryId:string,purpose:"PARCEL"|"ROAD"="PARCEL",excludeTaskId?:string):Promise<Rect[]>{
  const rows=await db.prepare(`SELECT a.geometry_json FROM city_airport_sites_v1 a JOIN city_layouts_v1 l ON l.id=a.layout_id
    WHERE l.country_id=? AND l.status='ACTIVE' AND (?::text IS NULL OR a.task_id<>?)`).all<{geometry_json:AirportSitePlan|null}>(countryId,excludeTaskId??null,excludeTaskId??null);
  return rows.flatMap(row=>airportSiteReservations(row.geometry_json,purpose));
}
