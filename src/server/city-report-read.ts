import type { Db } from "./db";
import type { BoardLane, CityReport } from "../shared/city-report";
export async function readCityReport(
  db: Db,
  userId: string,
  countryId: string,
  cityId: string | null,
  districtId: string | null,
  attention: boolean,
  offset: number,
  days: number,
  options: { mode?: "board" | "dashboard"; lane?: BoardLane } = {},
): Promise<CityReport | undefined> {
  const result = await db
    .prepare(
      `WITH scope AS (
    SELECT ?::text AS district_id FROM country_members WHERE country_id=? AND user_id=?
  ), tasks AS MATERIALIZED (
    SELECT t.id, t.task_number, t.title, COALESCE(p.status,t.status) AS status, COALESCE(p.progress,t.progress) AS progress,
      COALESCE(p.outcome,CASE WHEN t.status='COMPLETED' THEN 'COMPLETED' ELSE 'OPEN' END) AS sprint_outcome,
      t.due_at, COALESCE(p.open_sp,t.estimate) AS estimate, u.id AS assignee_id, c.name AS city_name, d.name AS district_name, u.name AS assignee,
      (SELECT COUNT(*)::int FROM task_defects_v18 f WHERE f.task_id=t.id AND f.status<>'FIXED') AS defects,
      (SELECT COUNT(*)::int FROM task_dependencies_v1 x JOIN tasks_v3 p ON p.id=x.depends_on_task_id WHERE x.task_id=t.id AND p.status<>'COMPLETED') AS dependencies
    FROM tasks_v3 t JOIN cities_v3 c ON c.id=t.city_id JOIN scope s ON true
    LEFT JOIN task_sprint_participation_v1 p ON p.task_id=t.id AND p.district_id=s.district_id
    JOIN districts_v3 d ON d.id=COALESCE(s.district_id,t.work_district_id) LEFT JOIN users u ON u.id=t.assignee_user_id
    WHERE c.country_id=? AND (?::text IS NULL OR c.id=?)
      AND (NOT ?::boolean OR c.status='ACTIVE' OR EXISTS(SELECT 1 FROM countries country WHERE country.id=c.country_id AND country.status<>'ACTIVE'))
      AND (s.district_id IS NULL OR p.task_id IS NOT NULL)
  ), completions AS MATERIALIZED (
    SELECT DISTINCT e.payload_json->>'taskId' AS task_id FROM events e
    WHERE e.country_id=? AND e.type='task.status_changed' AND e.payload_json->>'status'='COMPLETED'
      AND e.created_at>=CURRENT_TIMESTAMP - (?::int * INTERVAL '1 day')
  ), classified AS (
    SELECT *, CASE WHEN sprint_outcome='CARRIED' THEN 'CARRIED' ELSE status END AS lane, (sprint_outcome<>'CARRIED' AND (defects>0 OR (status<>'COMPLETED' AND (due_at<CURRENT_TIMESTAMP OR (assignee IS NULL AND status<>'PLANNING') OR dependencies>0 OR status='TESTING')))) AS attention,
      CASE status WHEN 'PLANNING' THEN 1 WHEN 'COMPLETED' THEN 2 ELSE 0 END AS sort_group FROM tasks
  ), filters AS (SELECT ?::boolean AS attention_only, ?::text AS mode, ?::text AS lane, ?::int AS offset_rows),
  filtered AS (
    SELECT classified.* FROM classified CROSS JOIN filters
    WHERE (NOT filters.attention_only OR attention)
      AND (filters.lane IS NULL OR classified.lane=filters.lane)
  ), page AS (
    SELECT * FROM (
      SELECT filtered.*, ROW_NUMBER() OVER (PARTITION BY filtered.lane ORDER BY task_number,id) AS position
      FROM filtered CROSS JOIN filters WHERE filters.mode='board' AND filters.lane IS NULL
    ) initial_board WHERE position<=8
    UNION ALL
    SELECT scoped.*, 0::bigint AS position FROM (
      SELECT filtered.* FROM filtered CROSS JOIN filters WHERE filters.mode<>'board' OR filters.lane IS NOT NULL
      ORDER BY sort_group,task_number,id LIMIT 50 OFFSET (SELECT offset_rows FROM filters)
    ) scoped
  ), members AS (
    SELECT assignee_id, MIN(assignee) AS name,
      COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status IN ('STARTED','IN_PROGRESS','TESTING'))::int AS working,
      COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status='TESTING')::int AS testing,
      COALESCE(SUM(estimate) FILTER(WHERE sprint_outcome='OPEN'),0)::int AS open_sp,
      COUNT(*) FILTER(WHERE attention)::int AS attention
    FROM classified WHERE (SELECT mode='dashboard' FROM filters)
    GROUP BY assignee_id ORDER BY working DESC,open_sp DESC,assignee_id LIMIT 100
  ) SELECT
    (SELECT jsonb_object_agg(lane,total) FROM (SELECT lane,COUNT(*)::int AS total FROM classified GROUP BY lane) totals) AS lanes,
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('userId',assignee_id,'name',name,'working',working,'testing',testing,'openSp',open_sp,'attention',attention)
      ORDER BY working DESC,open_sp DESC,assignee_id),'[]'::jsonb) FROM members) AS workload,
    (SELECT COUNT(*)::int FROM filtered) AS total,
    jsonb_build_object('working',COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status IN ('STARTED','IN_PROGRESS','TESTING')),
      'planned',COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status='PLANNING'),'completed',COUNT(*) FILTER(WHERE sprint_outcome='COMPLETED'),
      'carried',COUNT(*) FILTER(WHERE sprint_outcome='CARRIED'),
      'testing',COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status='TESTING'),'attention',COUNT(*) FILTER(WHERE attention),
      'completedPeriod',COUNT(*) FILTER(WHERE sprint_outcome='COMPLETED' AND classified.id IN (SELECT task_id FROM completions))) AS counts,
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'taskNumber',task_number,'title',title,'status',status,'progress',progress,'sprintOutcome',sprint_outcome,'cityName',city_name,'districtName',district_name,'assignee',assignee,'dueAt',due_at,'defects',defects,'dependencies',dependencies) ORDER BY sort_group,task_number,id),'[]'::jsonb) FROM page) AS items,
    EXISTS(SELECT 1 FROM scope) AS allowed FROM classified`,
    )
    .get<CityReport & { allowed: boolean }>(
      districtId,
      countryId,
      userId,
      countryId,
      cityId,
      cityId,
      Boolean(options.mode && !cityId && !districtId),
      countryId,
      days,
      attention,
      options.mode ?? "legacy",
      options.lane ?? null,
      offset,
    );
  if (!result?.allowed) return undefined;
  return {
    items: result.items,
    ...(options.mode === "board" ? { lanes: result.lanes ?? {} } : {}),
    ...(options.mode === "dashboard" ? { workload: result.workload ?? [] } : {}),
    counts: result.counts,
    total: result.total,
    nextOffset:
      (options.mode !== "board" || options.lane) && offset + result.items.length < result.total
        ? offset + result.items.length
        : null,
  };
}
