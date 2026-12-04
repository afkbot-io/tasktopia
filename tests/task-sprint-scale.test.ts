import { expect, it } from "vitest";
import { createTestDb } from "../src/server/db";
import { registerUser } from "../src/server/auth";
import { AppService } from "../src/server/app-service";
import { synchronizeCityBlocks } from "../src/server/world/active-block-layout";
import { readTaskListPageRows } from "../src/server/task-list-read";

const scale = process.env.TEST_SCALE === "true";
const pageSize = 50;
const cases = scale
  ? [{ count: 200, projectScene: true }, { count: 10_000, projectScene: false }]
  : [{ count: pageSize + 1, projectScene: true }];

it.each(cases)("keeps sprint participation reads bounded with $count canonical tasks", async ({ count, projectScene }) => {
  const db = await createTestDb();
  const service = new AppService(db);
  try {
    const { user } = await registerUser(db, { email: "sprint-scale@example.test", name: "Scale", password: "password123" });
    const country = user.countryId;
    await db.prepare("UPDATE countries SET seed=424242 WHERE id=?").run(country);
    const city = await service.createCity(country, { name: "Sprint read scale", idempotencyKey: "city" });
    const first = await service.createDistrict(country, { cityId: city.id, name: "Home", activate: true, idempotencyKey: "first" });
    const next = await service.createDistrict(country, { cityId: city.id, name: "Next", idempotencyKey: "next" });
    const task = await service.createTask(country, { cityId: city.id, districtId: first.id, title: "Canonical task", estimate: 3, idempotencyKey: "task" });
    await service.updateTaskStatus(country, { taskId: task.id, status: "STARTED", idempotencyKey: "start" }, "compact");
    await service.updateTaskStatus(country, { taskId: task.id, status: "IN_PROGRESS", progress: 40, idempotencyKey: "work" }, "compact");
    await db.prepare(`INSERT INTO tasks_v3 SELECT (jsonb_populate_record(NULL::tasks_v3,to_jsonb(t)||jsonb_build_object(
      'id',gen_random_uuid()::text,'task_number',0,'title','Read fixture '||n))).*
      FROM tasks_v3 t CROSS JOIN generate_series(1,?::int) n WHERE t.id=?`).run(count - 1, task.id);

    if (projectScene) {
      await synchronizeCityBlocks(db, country, city.id);
      await service.continueTask(country, { taskId: task.id, fromDistrictId: first.id, targetDistrictId: next.id, idempotencyKey: "continue" }, "compact");
      const started = performance.now();
      const scene = await new AppService(db).getCityScene(country, city.id);
      const tasks = scene.chunks.flatMap(chunk => chunk.tasks);
      expect(new Set(tasks.map(row => row.id)).size).toBe(count);
      const continuations = scene.chunks.flatMap(chunk => chunk.worldFeatures.filter(feature => feature.continuation));
      expect(new Set(continuations.map(feature => feature.id)).size).toBe(1);
      expect(tasks.some(row => "sprintPhases" in row)).toBe(false);
      if (scale) console.info("SPRINT_SCENE_SCALE", JSON.stringify({ tasks: count, coldSceneMs: Math.round(performance.now() - started), chunks: scene.chunks.length }));
    } else {
      // Populate participation rows directly to isolate read scale from map generation.
      await db.prepare(`INSERT INTO task_sprint_phases_v1(id,task_id,district_id,sequence,outcome,entry_status,entry_progress,
        entry_estimate,exit_status,exit_progress,exit_estimate,entered_at,exited_at)
        SELECT gen_random_uuid()::text,id,?,1,'CARRIED','PLANNING',0,estimate,status,progress,estimate,created_at,now()
        FROM tasks_v3 WHERE city_id=?`).run(first.id, city.id);
      await db.prepare("UPDATE tasks_v3 SET work_district_id=? WHERE city_id=?").run(next.id, city.id);
      await db.prepare(`INSERT INTO task_sprint_phases_v1(id,task_id,district_id,sequence,outcome,entry_status,entry_progress,entry_estimate,entered_at)
        SELECT gen_random_uuid()::text,id,?,2,'OPEN',status,progress,estimate,now() FROM tasks_v3 WHERE city_id=?`).run(next.id, city.id);
    }

    const started = performance.now();
    const queries = db.runtimeMetrics!().started;
    const history = await service.listTaskSprints(country, task.id, { limit: 1 });
    expect(db.runtimeMetrics!().started - queries).toBe(1);
    expect(history.items).toHaveLength(1);
    expect(history.nextCursor).toBeTruthy();
    expect(Buffer.byteLength(JSON.stringify(history))).toBeLessThan(3_000);

    const page = await readTaskListPageRows(db, country, { districtId: first.id, limit: pageSize });
    expect(page.rows).toHaveLength(pageSize);
    expect(page.nextCursor).toBeTruthy();
    expect(new Set(page.rows.map(row => row.id)).size).toBe(pageSize);

    const carried = projectScene ? 1 : count;
    const workloads = await service.getDistrictWorkloads(country, [first.id, next.id]);
    expect(workloads.get(first.id)?.carriedOutCount).toBe(carried);
    expect(workloads.get(next.id)?.openSp).toBe(carried * 3);
    expect(db.runtimeMetrics!().started - queries).toBe(3);
    expect((await db.prepare("SELECT COUNT(*)::int AS count FROM tasks_v3 WHERE city_id=?").get(city.id))?.count).toBe(count);
    if (scale) console.info("SPRINT_READ_SCALE", JSON.stringify({ tasks: count, phases: carried * 2, queries: 3, elapsedMs: Math.round(performance.now() - started) }));
  } finally {
    await db.close();
  }
}, 60_000);
