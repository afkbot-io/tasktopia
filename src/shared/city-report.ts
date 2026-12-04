import type { TaskStatus } from "./contracts";
export type ReportTask = {
  id: string;
  taskNumber: number;
  title: string;
  status: TaskStatus;
  progress: number;
  sprintOutcome?: "OPEN" | "CARRIED" | "COMPLETED";
  cityName: string;
  districtName: string;
  assignee: string | null;
  dueAt: string | null;
  defects: number;
  dependencies: number;
};
export const BOARD_LANES = ["PLANNING", "STARTED", "IN_PROGRESS", "TESTING", "COMPLETED", "CARRIED"] as const;
export const BOARD_PAGE_SIZE = 8;
export const REPORT_PAGE_SIZE = 50;
export const ATTENTION_REASONS = ["overdue", "blocked", "unassigned", "defects", "testing"] as const;
export type AttentionReason = typeof ATTENTION_REASONS[number];
export const attentionReasonLabel: Record<AttentionReason, string> = {
  overdue: "Просрочено", blocked: "Заблокировано", unassigned: "Без исполнителя", defects: "С дефектами", testing: "На приёмке",
};
export type BoardLane = typeof BOARD_LANES[number];
export const boardLaneLabel: Record<BoardLane, string> = {
  PLANNING: "Запланировано", STARTED: "Начато", IN_PROGRESS: "В работе",
  TESTING: "На приёмке", COMPLETED: "Готово", CARRIED: "Продолжено",
};
export const taskBoardLane = (task: ReportTask): BoardLane => task.sprintOutcome === "CARRIED" ? "CARRIED" : task.status;

export type CityReport = {
  lanes?: Partial<Record<BoardLane, number>>;
  attentionBreakdown?: Record<AttentionReason, number>;
  workload?: Array<{ userId: string | null; name: string | null; working: number; testing: number; openSp: number; attention: number }>;
  items: ReportTask[];
  total: number;
  nextOffset: number | null;
  counts: {
    working: number;
    planned: number;
    completed: number;
    testing: number;
    attention: number;
    completedPeriod: number;
    carried?: number;
  };
};
export function taskAttention(task: ReportTask, now = Date.now()): string[] {
  const reasons: string[] = [];
  if(task.sprintOutcome==='CARRIED')return reasons;
  if (task.status === "COMPLETED")
    return task.defects ? [`Нужен ремонт · ${task.defects}`] : reasons;
  if (task.dueAt && Date.parse(task.dueAt) < now) reasons.push("Срок прошёл");
  if (!task.assignee && task.status !== "PLANNING")
    reasons.push("Нет исполнителя");
  if (task.defects) reasons.push(`Нужен ремонт · ${task.defects}`);
  if (task.dependencies)
    reasons.push(`Ожидает другие задачи · ${task.dependencies}`);
  if (task.status === "TESTING") reasons.push("На приёмке");
  return reasons;
}
