import type { AppService } from "./app-service";
import type { Db } from "./db";
import { DomainError } from "./domain-error";
import type { TaskCollectionItems } from "../shared/task-read-contracts";

export const MARKDOWN_SECTIONS = ["checklist", "dependencies", "documents", "comments"] as const;
type MarkdownSection = (typeof MARKDOWN_SECTIONS)[number];

const line = (value: string) => value.replace(/\s+/gu, " ").trim().replace(/[\\`*_{}[\]<>|]/g, "\\$&");
const commentBody = (text: string) => {
  const chars = Array.from(text);
  const clipped = chars.length > 2000 ? chars.slice(0, 2000).join("") + "…" : text;
  return clipped.split(/\r?\n/).map(part => `> ${part}`).join("\n");
};

const sections: { [K in MarkdownSection]: { heading: string; render: (item: TaskCollectionItems[K]) => string } } = {
  checklist: { heading: "Чек-лист", render: item => `- [${item.done ? "x" : " "}] ${line(item.title)}` },
  dependencies: { heading: "Зависимости", render: item => `- #${item.taskNumber} ${line(item.title)} (${item.status})` },
  documents: { heading: "Документы", render: item => `- ${line(item.title)} (${line(item.fileName)}, ID ${item.id})` },
  comments: { heading: "Последние комментарии", render: item => `**${line(item.actor)}** (${item.createdAt})\n\n${commentBody(item.body)}` },
};

export async function exportTaskMarkdown(
  service: AppService, countryId: string, taskId: string, taskUrl: (task: { id: string; taskNumber: number }) => string,
  requestedSections: readonly MarkdownSection[], limit: number,
) {
  const task = await service.getTaskCard(countryId, taskId);
  const url = taskUrl(task);
  const fragments = [
    `# #${task.taskNumber} ${line(task.title)}`,
    [
      `- [Открыть в Tasktopia](${url})`,
      `- Статус: ${task.status} (${task.progress}%)`,
      `- Тип: ${task.workItemType}`,
      `- Приоритет: ${task.priority}`,
      `- Оценка: ${task.estimate} SP`,
      `- Исполнитель: ${task.assignee ? line(task.assignee.name) : "Не назначен"}`,
      ...(task.dueAt ? [`- Срок: ${task.dueAt}`] : []),
      `- Обновлено: ${task.updatedAt}`,
    ].join("\n"),
    ...(task.description.trim() ? [`## Описание\n\n${task.description}`] : []),
    ...(task.acceptanceCriteria.trim() ? [`## Критерии приёмки\n\n${task.acceptanceCriteria}`] : []),
  ];

  const paging = await Promise.all([...new Set(requestedSections)].map(async <K extends MarkdownSection>(section: K) => {
    const page = await service.getTaskCollection(countryId, taskId, section, { limit });
    const format = sections[section];
    return { section, heading: format.heading, lines: page.items.map(format.render), nextCursor: page.nextCursor };
  }));
  for (const page of paging) {
    if (page.lines.length > 0) {
      fragments.push(`## ${page.heading}\n\n${page.lines.join(page.section === "comments" ? "\n\n" : "\n")}`);
    }
  }
  return {
    kind: "task.markdown", version: 1, countryId, taskId, taskNumber: task.taskNumber, url,
    fileName: `task-${task.taskNumber}.md`, mimeType: "text/markdown", markdown: fragments.join("\n\n") + "\n",
    sections: paging.map(({ section, lines, nextCursor }) => ({ collection: section, count: lines.length, nextCursor })),
  };
}

function changeCursor(countryId: string, eventId: string): string {
  return Buffer.from(`v1:${countryId}:${eventId}`).toString("base64url");
}

export async function readTaskChanges(db: Db, countryId: string, options: { cursor?: string; startAtLatest?: boolean; limit: number }) {
  if (options.cursor && options.startAtLatest) throw new DomainError("INVALID_INPUT", "Укажите курсор или начало с текущего состояния");
  if (options.startAtLatest) {
    const row = await db.prepare("SELECT COALESCE(MAX(id),0)::text AS event_id FROM events WHERE country_id=?").get(countryId);
    return { kind: "task.changes-page", version: 1, countryId, items: [], hasMore: false, nextCursor: changeCursor(countryId, String(row?.event_id ?? 0)) };
  }

  let after = "0";
  if (options.cursor) {
    const [version, scope, id, extra] = Buffer.from(options.cursor, "base64url").toString("utf8").split(":");
    if (version !== "v1" || scope !== countryId || !id || extra !== undefined
      || !/^\d{1,19}$/.test(id) || BigInt(id) > 9223372036854775807n) {
      throw new DomainError("INVALID_INPUT", "Некорректный курсор изменений задач");
    }
    after = id;
  }
  const rows = await db.prepare(`SELECT id::text AS event_id, type, created_at,
    payload_json->>'taskId' AS task_id, payload_json->>'cityId' AS city_id
    FROM events WHERE country_id=? AND id>?::bigint ORDER BY id LIMIT ?`)
    .all(countryId, after, options.limit + 1);
  // Advance past scanned records even when no task-related events were emitted.
  // Event writers lock the country row before allocating the ID, so IDs within
  // one country become visible in order. Leave the lookahead for the next poll.
  const selected = rows.slice(0, options.limit);
  const items = selected.flatMap(row => {
    const type = String(row.type);
    if (!type.startsWith("task.") && !type.startsWith("city.") && !type.startsWith("district.")
      && !["country.regenerated", "country.profile_updated", "country.lifecycle_updated"].includes(type)) return [];
    return [{
      eventId: String(row.event_id),
      type,
      action: type === "task.deleted" ? "delete" : row.task_id ? "refresh" : "resync",
      taskId: row.task_id == null ? null : String(row.task_id),
      cityId: row.city_id == null ? null : String(row.city_id),
      createdAt: String(row.created_at),
    }];
  });
  return {
    kind: "task.changes-page", version: 1, countryId, hasMore: rows.length > selected.length,
    nextCursor: changeCursor(countryId, String(selected.at(-1)?.event_id ?? after)),
    items,
  };
}
