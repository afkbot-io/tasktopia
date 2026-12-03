export const PROJECT_STATUSES = ["ACTIVE", "ARCHIVED", "COMPLETED", "CLOSED"] as const;
export type ProjectStatus = typeof PROJECT_STATUSES[number];
export type ProjectLifecycle = {
  status?: ProjectStatus;
  lifecycleComment?: string;
  lifecycleChangedAt?: string;
};

export const projectStatusLabel: Record<ProjectStatus, string> = {
  ACTIVE: "В работе",
  ARCHIVED: "В архиве",
  COMPLETED: "Завершён",
  CLOSED: "Закрыт",
};
