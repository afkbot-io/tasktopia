import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openMapCity } from "./map-navigation";
test("documents remain read-only, preserve context across task preview and fit a phone", { tag: "@compat" }, async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.request.post("/api/auth/login", {
    data: { email: "demo@tasktopia.local", password: "tasktopia-demo" },
  });
  let reads = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/city-report?")) reads++;
  });
  await page.goto("/");
  await openMapCity(page);
  expect(reads).toBe(0);
  const tabs = page.getByRole("navigation", { name: "Рабочее пространство" });
  await tabs.getByRole("button", { name: "Доска строительства" }).click();
  const board = page.getByRole("region", { name: "Доска строительства" });
  const task = board.locator(".workspace-task").first();
  await expect(task).toBeVisible();
  await expect(board.getByRole("button", { name: /Взять в работу|Назначить|Создать задачу/ })).toHaveCount(0);
  const city = await board.getByRole("combobox", { name: "Город" }).inputValue();
  await task.click();
  await expect(page.locator("#task-title")).toBeVisible();
  await expect(board).toHaveAttribute("inert", "");
  await page.keyboard.press("Escape");
  await expect(board).toBeVisible();
  await expect(board.getByRole("combobox", { name: "Город" })).toHaveValue(city);
  await tabs.getByRole("button", { name: "Сводка" }).click();
  const summary = page.getByRole("region", { name: "Сводка" });
  await expect(summary.getByRole("heading", { name: "Нагрузка команды" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await summary.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).include(".project-workspace").withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("summary-mobile.png") });
  await tabs.getByRole("button", { name: "Карта", exact: true }).click();
  await expect(summary).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("document failure retries without stale rows and empty attention is explicit", async ({
  page,
}) => {
  await page.request.post("/api/auth/login", {
    data: { email: "demo@tasktopia.local", password: "tasktopia-demo" },
  });
  await page.goto("/");
  await page.route("**/api/city-report?*", (r) =>
    r.fulfill({ status: 503, json: { message: "unavailable" } }),
  );
  await page.getByRole("button", { name: "Сводка", exact: true }).click();
  const dialog = page.getByRole("region", { name: "Сводка" });
  await expect(dialog.getByRole("alert")).toBeVisible();
  await page.route("**/api/city-report?*", (r) =>
    r.fulfill({
      json: {
        items: [],
        total: 0,
        nextOffset: null,
        counts: {
          working: 0,
          planned: 0,
          completed: 0,
          testing: 0,
          attention: 0,
          completedPeriod: 0,
        },
      },
    }),
  );
  await dialog.getByRole("button", { name: "Повторить" }).click();
  await expect(dialog.getByText("В выбранном разделе таких задач нет.")).toBeVisible();
});

test("world inspection has no work mutation controls or requests", async ({ page }) => {
  await page.request.post("/api/auth/login", { data: { email: "demo@tasktopia.local", password: "tasktopia-demo" } });
  const writes: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== "GET" && /^\/api\/(tasks|cities|districts|archive|countries)(\/|$)/.test(path)) writes.push(`${request.method()} ${path}`);
  });
  await page.goto("/");
  await page.locator(".country-title-button").click();
  const switcher = page.getByRole("dialog", { name: "Выбор страны" });
  await expect(switcher.getByRole("button", { name: "Новая страна" })).toBeVisible();
  await switcher.getByRole("button", { name: "Паспорт страны" }).click();
  const passport = page.locator(".country-government-dialog");
  await expect(passport.getByRole("heading", { name: "Правительство" })).toBeVisible();
  await expect(passport.locator(".country-facts input, .country-facts textarea, .country-facts select")).toHaveCount(0);
  await expect(passport.getByRole("button", { name: "Пригласить участника" })).toBeVisible();
  await expect(passport.getByRole("button", { name: /Сохранить|Удалить|Назначить|Исключить|Перегенерировать/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.locator(".country-title-button").click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Города", exact: true }).click();
  await expect(page.locator(".city-directory")).toBeVisible();
  await expect(page.locator(".plan-delete")).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("a shrinking queue returns to an existing page", async ({ page }) => {
  await page.request.post("/api/auth/login", { data: { email: "demo@tasktopia.local", password: "tasktopia-demo" } });
  let shrink = false;
  const offsets: string[] = [];
  await page.route("**/api/city-report?*", async route => {
    const offset = new URL(route.request().url()).searchParams.get("offset")!;
    offsets.push(offset);
    if (offset === "50") shrink = true;
    await route.fulfill({ json: {
      items: offset === "50" ? [] : [{ id: "display-only", taskNumber: 1, title: "Последний объект", status: "PLANNING", progress: 0, cityName: "Город", districtName: "Район", assignee: null, dueAt: null, defects: 0, dependencies: 0 }],
      total: shrink ? 1 : 51, nextOffset: shrink ? null : 50,
      counts: { working: 0, planned: shrink ? 1 : 51, completed: 0, testing: 0, attention: 0, completedPeriod: 0 },
    } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Сводка", exact: true }).click();
  const dialog = page.getByRole("region", { name: "Сводка" });
  await dialog.getByRole("button", { name: "Далее", exact: true }).click();
  await expect(dialog.getByText("Последний объект")).toBeVisible();
  expect(offsets.slice(-2)).toEqual(["50", "0"]);
});

test("board and summary preserve the city and sprint after visiting the map", async ({ page }) => {
  expect((await page.request.post("/api/auth/login", { data: { email: "demo@tasktopia.local", password: "tasktopia-demo" } })).ok()).toBe(true);
  await page.goto("/?workspace=board");
  const tabs = page.getByRole("navigation", { name: "Рабочее пространство" });
  const city = page.getByRole("combobox", { name: "Город" });
  const sprint = page.getByRole("combobox", { name: "Спринт" });
  await city.selectOption({ label: "Riverside" });
  await expect(sprint.locator("option").nth(1)).toBeAttached();
  await sprint.selectOption({ index: 1 });
  const selectedSprint = await sprint.inputValue();
  await tabs.getByRole("button", { name: "Карта", exact: true }).click();
  await tabs.getByRole("button", { name: "Сводка", exact: true }).click();
  await expect(sprint).toHaveValue(selectedSprint);
  await expect(page.getByText("Доля завершённых", { exact: true })).toBeVisible();
  const overdue = page.getByRole("button", { name: /^Просрочено/ });
  await overdue.focus();
  await page.keyboard.press("Space");
  await expect(overdue).toHaveAttribute("aria-pressed", "true");
  await expect(overdue).toBeFocused();
  const create = page.getByRole("button", { name: "Новый город", exact: true });
  await create.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Новый город" });
  const name = dialog.getByLabel("Название", { exact: true });
  await name.fill("   ");
  await dialog.getByRole("button", { name: "Создать", exact: true }).click();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.press("Escape");
  await expect(create).toBeFocused();
});

test("board switches pages without growing the column and supports mouse panning", async ({ page }) => {
  expect((await page.request.post("/api/auth/login", { data: { email: "demo@tasktopia.local", password: "tasktopia-demo" } })).ok()).toBe(true);
  await page.goto("/?workspace=board");
  const board = page.getByRole("region", { name: "Колонки по статусам" });
  const lane = board.getByRole("region", { name: "Запланировано" });
  const cards = lane.locator(".workspace-task");
  await expect(cards).toHaveCount(8);
  const firstTitle = cards.first().locator("strong");
  const first = await firstTitle.innerText();
  await lane.getByRole("button", { name: "Ещё задачи" }).click();
  await expect(firstTitle).not.toHaveText(first);
  await expect(cards).toHaveCount(8);
  await lane.getByRole("button", { name: "Назад", exact: true }).click();
  await expect(firstTitle).toHaveText(first);
  await page.setViewportSize({ width: 390, height: 844 });
  await board.evaluate(el => { el.scrollLeft = 0; });
  await lane.getByRole("heading").scrollIntoViewIfNeeded();
  const heading = (await lane.getByRole("heading").boundingBox())!;
  await page.mouse.move(heading.x + heading.width - 6, heading.y + heading.height / 2);
  await page.mouse.down();
  await page.mouse.move(heading.x + 5, heading.y + heading.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => board.evaluate(el => el.scrollLeft)).toBeGreaterThan(100);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("owner creates a country, city and active sprint, then archives the city with an outcome", async ({page}) => {
  const account = `workspace-${crypto.randomUUID()}@example.test`;
  const registration = await page.request.post("/api/auth/register", {data: {
    email: account, name: "Проверка рабочего пространства", password: "workspace-proof123", passwordConfirmation: "workspace-proof123",
    countryName: "Начальный проект", cityName: "Первый город",
  }});
  expect(registration.ok()).toBe(true);
  await page.goto("/");
  await page.locator(".country-title-button").click();
  await page.getByRole("button", {name: "Новая страна", exact: true}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название").fill("Атута QA");
  await dialog.getByRole("button", {name: "Создать", exact: true}).click();
  await expect(page.locator(".country-title-button")).toContainText("Атута QA");
  await page.getByRole("button", {name: "Сводка", exact: true}).click();
  await page.getByRole("button", {name: "Новый город", exact: true}).click();
  await dialog.getByLabel("Название").fill("IV квартал 2026");
  await dialog.getByRole("button", {name: "Создать", exact: true}).click();
  await expect(dialog).toHaveCount(0, {timeout: 30000});
  const summary = page.getByRole("region", {name: "Сводка"});
  await summary.getByLabel("Город").selectOption({label: "IV квартал 2026"});
  await summary.getByRole("button", {name: "Новый спринт", exact: true}).click();
  await dialog.getByLabel("Название").fill("Декабрь 2026");
  await dialog.getByLabel("Последний день").fill("2026-12-31");
  await dialog.getByLabel("Сделать активным").check();
  await dialog.getByRole("button", {name: "Создать", exact: true}).click();
  await expect(summary.getByRole("option", {name: "Декабрь 2026 · активный"})).toHaveCount(1, {timeout: 30000});
  await summary.getByRole("button", {name: "Статус города", exact: true}).click();
  await dialog.getByLabel("Статус").selectOption("COMPLETED");
  await dialog.getByLabel("Итог работы").fill("Итоги спринта проверены.");
  await dialog.getByRole("button", {name: "Сохранить", exact: true}).click();
  await summary.getByRole("button", {name: "Архив", exact: true}).click();
  await expect(summary.getByText("Итоги спринта проверены.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", {name: "Сводка", exact: true})).toHaveAttribute("aria-current", "page");
});
