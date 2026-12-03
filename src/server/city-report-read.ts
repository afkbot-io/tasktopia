import type { Db } from "./db";
import { BOARD_PAGE_SIZE, REPORT_PAGE_SIZE, type AttentionReason, type BoardLane, type CityReport } from "../shared/city-report";
import { DomainError } from "./domain-error";
export async function readCityReport(
  db: Db,
  userId: string,
  countryId: string,
  cityId: string | null,
  districtId: string | null,
  attention: boolean,
  offset: number,
  days: number,
  options: { mode?: "board" | "dashboard"; lane?: BoardLane; reason?: AttentionReason; limit?: number } = {},
): Promise<CityReport | undefined> {
  const result = await db
    .prepare(
    `WITH requested AS (
    SELECT ?::text AS country_id, ?::text AS city_id, ?::text AS district_id
  ), scope AS (
    SELECT requested.*, (city_id IS NULL OR EXISTS (
      SELECT 1 FROM cities_v3 c WHERE c.country_id=requested.country_id AND c.id=requested.city_id
    )) AND (district_id IS NULL OR EXISTS (
      SELECT 1 FROM districts_v3 d JOIN cities_v3 c ON c.id=d.city_id
      WHERE c.country_id=requested.country_id AND d.id=requested.district_id
        AND (requested.city_id IS NULL OR c.id=requested.city_id)
    )) AS valid FROM requested JOIN country_members m USING (country_id) WHERE m.user_id=?
  ), task_scope AS MATERIALIZED (
    SELECT t.id, t.task_number, t.title, COALESCE(p.status,t.status) AS status, COALESCE(p.progress,t.progress) AS progress,
      COALESCE(p.outcome,CASE WHEN t.status='COMPLETED' THEN 'COMPLETED' ELSE 'OPEN' END) AS sprint_outcome,
      t.due_at, COALESCE(p.open_sp,t.estimate) AS estimate, u.id AS assignee_id, c.name AS city_name, d.name AS district_name, u.name AS assignee
    FROM tasks_v3 t JOIN cities_v3 c ON c.id=t.city_id JOIN scope s ON c.country_id=s.country_id AND s.valid
    LEFT JOIN task_sprint_participation_v1 p ON p.task_id=t.id AND p.district_id=s.district_id
    JOIN districts_v3 d ON d.id=COALESCE(s.district_id,t.work_district_id) LEFT JOIN users u ON u.id=t.assignee_user_id
    WHERE (s.city_id IS NULL OR c.id=s.city_id)
      AND (NOT ?::boolean OR c.status='ACTIVE' OR EXISTS(SELECT 1 FROM countries country WHERE country.id=c.country_id AND country.status<>'ACTIVE'))
      AND (s.district_id IS NULL OR p.task_id IS NOT NULL)
  ), open_defects AS (
    SELECT f.task_id, COUNT(*)::int AS total FROM task_defects_v18 f
    JOIN task_scope t ON t.id=f.task_id WHERE f.status<>'FIXED' GROUP BY f.task_id
  ), open_dependencies AS (
    SELECT link.task_id, COUNT(*)::int AS total FROM task_dependencies_v1 link
    JOIN task_scope t ON t.id=link.task_id JOIN tasks_v3 dependency ON dependency.id=link.depends_on_task_id
    WHERE dependency.status<>'COMPLETED' GROUP BY link.task_id
  ), tasks AS (
    SELECT t.*, COALESCE(f.total,0) AS defects, COALESCE(d.total,0) AS dependencies
    FROM task_scope t LEFT JOIN open_defects f ON f.task_id=t.id LEFT JOIN open_dependencies d ON d.task_id=t.id
  ), completions AS MATERIALIZED (
    SELECT DISTINCT e.payload_json->>'taskId' AS task_id FROM events e
    WHERE e.country_id=(SELECT country_id FROM scope) AND e.type='task.status_changed' AND e.payload_json->>'status'='COMPLETED'
      AND e.created_at>=CURRENT_TIMESTAMP - (?::int * INTERVAL '1 day')
  ), flags AS (
    SELECT *, CASE WHEN sprint_outcome='CARRIED' THEN 'CARRIED' ELSE status END AS lane,
      sprint_outcome='OPEN' AND COALESCE(due_at<CURRENT_TIMESTAMP,false) AS overdue,
      sprint_outcome='OPEN' AND dependencies>0 AS blocked,
      sprint_outcome='OPEN' AND assignee_id IS NULL AND status<>'PLANNING' AS unassigned,
      sprint_outcome<>'CARRIED' AND defects>0 AS has_defects,
      sprint_outcome='OPEN' AND status='TESTING' AS testing,
      CASE status WHEN 'PLANNING' THEN 1 WHEN 'COMPLETED' THEN 2 ELSE 0 END AS sort_group FROM tasks
  ), classified AS (
    SELECT *, (overdue OR blocked OR unassigned OR has_defects OR testing) AS attention FROM flags
  ), filters AS (SELECT ?::boolean AS attention_only, ?::text AS mode, ?::text AS lane, ?::text AS reason, ?::int AS offset_rows, ?::int AS page_size),
  filtered AS (
    SELECT classified.* FROM classified CROSS JOIN filters
    WHERE (NOT filters.attention_only OR attention)
      AND (filters.lane IS NULL OR classified.lane=filters.lane)
      AND CASE filters.reason WHEN 'overdue' THEN overdue WHEN 'blocked' THEN blocked
        WHEN 'unassigned' THEN unassigned WHEN 'defects' THEN has_defects WHEN 'testing' THEN testing ELSE true END
  ), page AS (
    SELECT * FROM (
      SELECT filtered.*, ROW_NUMBER() OVER (PARTITION BY filtered.lane ORDER BY task_number,id) AS position
      FROM filtered CROSS JOIN filters WHERE filters.mode='board' AND filters.lane IS NULL
    ) initial_board WHERE position<=${BOARD_PAGE_SIZE}
    UNION ALL
    SELECT scoped.*, 0::bigint AS position FROM (
      SELECT filtered.* FROM filtered CROSS JOIN filters WHERE filters.mode<>'board' OR filters.lane IS NOT NULL
      ORDER BY sort_group,task_number,id LIMIT (SELECT page_size FROM filters) OFFSET (SELECT offset_rows FROM filters)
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
    jsonb_build_object('overdue',COUNT(*) FILTER(WHERE overdue),'blocked',COUNT(*) FILTER(WHERE blocked),
      'unassigned',COUNT(*) FILTER(WHERE unassigned),'defects',COUNT(*) FILTER(WHERE has_defects),
      'testing',COUNT(*) FILTER(WHERE testing)) AS "attentionBreakdown",
    jsonb_build_object('working',COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status IN ('STARTED','IN_PROGRESS','TESTING')),
      'planned',COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status='PLANNING'),'completed',COUNT(*) FILTER(WHERE sprint_outcome='COMPLETED'),
      'carried',COUNT(*) FILTER(WHERE sprint_outcome='CARRIED'),
      'testing',COUNT(*) FILTER(WHERE sprint_outcome='OPEN' AND status='TESTING'),'attention',COUNT(*) FILTER(WHERE attention),
      'completedPeriod',COUNT(*) FILTER(WHERE sprint_outcome='COMPLETED' AND classified.id IN (SELECT task_id FROM completions))) AS counts,
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'taskNumber',task_number,'title',title,'status',status,'progress',progress,'sprintOutcome',sprint_outcome,'cityName',city_name,'districtName',district_name,'assignee',assignee,'dueAt',due_at,'defects',defects,'dependencies',dependencies) ORDER BY sort_group,task_number,id),'[]'::jsonb) FROM page) AS items,
    EXISTS(SELECT 1 FROM scope) AS allowed, EXISTS(SELECT 1 FROM scope WHERE valid) AS valid FROM classified`,
    )
    .get<CityReport & { allowed: boolean; valid: boolean }>(
      countryId,
      cityId,
      districtId,
      userId,
      Boolean(options.mode && !cityId && !districtId),
      days,
      attention,
      options.mode ?? "legacy",
      options.lane ?? null,
      options.reason ?? null,
      offset,
      options.limit ?? REPORT_PAGE_SIZE,
    );
  if (!result?.allowed) return undefined;
  if (!result.valid) throw new DomainError("INVALID_INPUT", "Город или спринт не принадлежит выбранной области");
  return {
    items: result.items,
    ...(options.mode === "board" ? { lanes: result.lanes ?? {} } : {}),
    ...(options.mode === "dashboard" ? { workload: result.workload ?? [], attentionBreakdown: result.attentionBreakdown } : {}),
    counts: result.counts,
    total: result.total,
    nextOffset:
      (options.mode !== "board" || options.lane) && offset + result.items.length < result.total
        ? offset + result.items.length
        : null,
  };
}
