import { z } from "zod";
import { PROJECT_COMMENT_MAX, PROJECT_NAME_MAX, PROJECT_NAME_MIN, PROJECT_STATUSES, type ProjectLifecycle, type ProjectStatus } from "../shared/project-lifecycle";
import type { Row } from "./db";

export const projectIdempotencyKey = z.string().min(4).max(160);
export const projectName = z.string().trim().min(PROJECT_NAME_MIN).max(PROJECT_NAME_MAX);
export const countryCreation = {
  name: projectName,
  landscape: z.enum(["CLASSIC", "COASTAL"]).default("CLASSIC"),
  idempotencyKey: projectIdempotencyKey,
};

export const projectLifecycle = {
  status: z.enum(PROJECT_STATUSES),
  comment: z.string().trim().max(PROJECT_COMMENT_MAX).optional(),
  idempotencyKey: projectIdempotencyKey,
};

export type LifecycleInput = z.infer<z.ZodObject<typeof projectLifecycle>>;

export function projectLifecycleDto(row: Row): ProjectLifecycle {
  return {
    ...(row.status && row.status !== "ACTIVE" ? { status: row.status as ProjectStatus } : {}),
    ...(row.lifecycle_comment ? { lifecycleComment: String(row.lifecycle_comment) } : {}),
    ...(row.lifecycle_changed_at ? { lifecycleChangedAt: String(row.lifecycle_changed_at) } : {}),
  };
}

export const cityCreation = {
  name: projectName,
  description: z.string().max(8000).optional(),
  goal: z.string().max(4000).optional(),
  acceptanceCriteria: z.string().max(8000).optional(),
  deadline: z.string().datetime().optional(),
  morphology: z.enum(["BALANCED", "DENSE_CORE", "GARDEN_CITY", "POLYCENTRIC"]).optional(),
  idempotencyKey: projectIdempotencyKey,
};

export function countryTerrainProfile(landscape: "CLASSIC" | "COASTAL") {
  return landscape === "COASTAL" ? {version: 1, kind: "EAST_COAST", coastX: 128} as const : undefined;
}

export const sprintCreation = {
  name: projectName,
  deadline: z.string().datetime().optional(),
  activate: z.boolean().optional(),
  idempotencyKey: projectIdempotencyKey,
};
