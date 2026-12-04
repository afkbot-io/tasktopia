import { isExactCursorTimestamp } from "./task-collection-read";
import type { Db, Row } from "./db";
import { DomainError } from "./domain-error";
import type { Estimate, TaskPriority, TaskStatus, WorkItemType } from "../shared/contracts";

export type TaskListFilters = {
  q?: string; cityId?: string; districtId?: string; status?: TaskStatus; workItemType?: WorkItemType;
  priority?: TaskPriority; assigneeUserId?: string; currentDistrictId?: string;
  assignment?: "assigned" | "unassigned";
  updatedAfter?: string; updatedBefore?: string; dueAfter?: string; dueBefore?: string;
  cursor?: string; limit?: number;
};
type ListCursor = { version: 1; countryId: string; filters: string; key: string; id: string };
const filterIdentity = (options: TaskListFilters): string => JSON.stringify({ q: options.q?.trim() || null,
  cityId: options.cityId ?? null, districtId: options.districtId ?? null, status: options.status ?? null,
  workItemType: options.workItemType ?? null, priority: options.priority ?? null, assigneeUserId: options.assigneeUserId ?? null,
  currentDistrictId: options.currentDistrictId, assignment: options.assignment, updatedAfter: options.updatedAfter,
  updatedBefore: options.updatedBefore, dueAfter: options.dueAfter, dueBefore: options.dueBefore });

export async function readTaskListPageRows(db: Db, countryId: string, options: TaskListFilters = {}): Promise<{ rows: Row[]; nextCursor: string | null }> {
  const limit = options.limit ?? 50;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new DomainError("INVALID_INPUT", "Размер страницы должен быть от 1 до 100");
  const filters = filterIdentity(options);
  let cursor: ListCursor | undefined;
  if (options.cursor) {
    try {
      if (options.cursor.length > 8192) throw new Error("cursor too long");
      cursor = JSON.parse(Buffer.from(options.cursor, "base64url").toString("utf8")) as ListCursor;
      if (cursor.version !== 1 || cursor.countryId !== countryId || cursor.filters !== filters
        || typeof cursor.id !== "string" || !/^[\da-f-]{36}$/i.test(cursor.id)
        || !isExactCursorTimestamp(cursor.key)) throw new Error("cursor context mismatch");
    } catch { throw new DomainError("INVALID_INPUT", "Некорректный cursor списка задач"); }
  }
  const where = ["city.country_id=?"]; const parameters: unknown[] = [countryId];
  for (const [field, column] of [["cityId", "t.city_id"], ["status", "t.status"],
    ["workItemType", "t.work_item_type"], ["priority", "t.priority"], ["assigneeUserId", "t.assignee_user_id"]] as const) {
    if (options[field] != null) { where.push(`${column}=?`); parameters.push(options[field]); }
  }
  if (options.assignment === "unassigned" && options.assigneeUserId) {
    throw new DomainError("INVALID_INPUT", "Выберите исполнителя или задачи без исполнителя");
  }
  if (options.assignment) where.push(options.assignment === "assigned" ? "t.assignee_user_id IS NOT NULL" : "t.assignee_user_id IS NULL");
  if (options.currentDistrictId) {
    where.push("COALESCE(t.work_district_id,t.district_id)=?");
    parameters.push(options.currentDistrictId);
  }
  for (const [value, condition] of [
    [options.updatedAfter, "t.updated_at > ?::timestamptz"],
    [options.updatedBefore, "t.updated_at < ?::timestamptz"],
    [options.dueAfter, "t.due_at > ?::timestamptz"],
    [options.dueBefore, "t.due_at < ?::timestamptz"],
  ] as const) {
    if (value) { where.push(condition); parameters.push(value); }
  }
  if(options.districtId) {
    where.push("(t.work_district_id=? OR EXISTS(SELECT 1 FROM task_sprint_phases_v1 p WHERE p.task_id=t.id AND p.district_id=?))");
    parameters.push(options.districtId,options.districtId);
  }
  const q = options.q?.trim();
  if (q) {
    if (/^#?\d{1,10}$/.test(q)) {
      const number = Number(q.replace(/^#/, ""));
      // PostgreSQL task_number is int4. A larger search is an absent number,
      // rather than a parameter conversion failure exposed as HTTP500.
      if (number > 2_147_483_647) return { rows: [], nextCursor: null };
      where.push("t.task_number=?"); parameters.push(number);
    }
    else { where.push("t.title ILIKE ? ESCAPE '\\'"); parameters.push(`%${q.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`); }
  }
  if (cursor) { where.push("(t.updated_at,t.id)<(?::text::timestamptz,?::text)"); parameters.push(cursor.key, cursor.id); }
  parameters.push(limit + 1);
  const fetched = await db.prepare(`SELECT t.id,t.task_number,t.title,t.work_item_type,t.estimate,t.priority,t.status,t.progress,t.city_id,t.district_id,t.work_district_id,
    ${options.districtId?"phase.outcome AS sprint_outcome,COALESCE(phase.exit_progress,t.progress) AS sprint_progress,":""}
    t.updated_at,t.updated_at::text AS cursor_key,t.due_at,t.assignee_user_id,city.name AS city_name,city.center_x AS city_center_x,city.center_y AS city_center_y,
    city.bounds_json AS city_bounds_json,district.name AS district_name
    FROM tasks_v3 t JOIN cities_v3 city ON city.id=t.city_id JOIN districts_v3 district ON district.id=t.district_id
    ${options.districtId?"LEFT JOIN task_sprint_phases_v1 phase ON phase.task_id=t.id AND phase.district_id=?":""}
    WHERE ${where.join(" AND ")} ORDER BY t.updated_at DESC,t.id DESC LIMIT ?`).all<Row>(...(options.districtId?[options.districtId,...parameters]:parameters));
  const rows = fetched.slice(0, limit); const last = rows.at(-1);
  const nextCursor = fetched.length > limit && last ? Buffer.from(JSON.stringify({ version: 1, countryId, filters,
    key: String(last.cursor_key), id: String(last.id) } satisfies ListCursor)).toString("base64url") : null;
  return { rows, nextCursor };
}


/** MCP indexing uses the same filters and cursor without resolving map geometry. */
export async function readTaskIndexPage(db: Db, countryId: string, options: TaskListFilters) {
  const page = await readTaskListPageRows(db, countryId, options);
  return {
    kind: "task.index-page", version: 1, countryId, nextCursor: page.nextCursor,
    items: page.rows.map(row => ({
      id: String(row.id), taskNumber: Number(row.task_number), title: String(row.title),
      workItemType: String(row.work_item_type) as WorkItemType, status: String(row.status) as TaskStatus,
      progress: Number(row.progress), priority: String(row.priority) as TaskPriority, estimate: Number(row.estimate) as Estimate,
      cityId: String(row.city_id), cityName: String(row.city_name), districtId: String(row.district_id),
      districtName: String(row.district_name), currentDistrictId: String(row.work_district_id ?? row.district_id),
      assigneeUserId: row.assignee_user_id == null ? null : String(row.assignee_user_id),
      updatedAt: String(row.updated_at), dueAt: row.due_at == null ? null : String(row.due_at),
      ...(row.sprint_outcome ? { sprintOutcome: row.sprint_outcome, sprintProgress: Number(row.sprint_progress) } : {}),
    })),
  };
}
