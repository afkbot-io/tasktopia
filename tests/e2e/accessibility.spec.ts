import { openAccountSettings } from "./map-navigation";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

function seriousViolations(result: Awaited<ReturnType<AxeBuilder["analyze"]>>) {
  return result.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => ({ id: violation.id, impact: violation.impact, targets: violation.nodes.map((node) => node.target) }));
}

test("authentication and MCP settings have no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  expect(seriousViolations(await new AxeBuilder({ page }).analyze())).toEqual([]);

  await page.getByLabel("Email").fill("demo@tasktopia.local");
  await page.getByLabel("Пароль", { exact: true }).fill("tasktopia-demo");
  await page.getByRole("button", { name: "Открыть страну" }).click();
  await openAccountSettings(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  // The lazy loading dialog deliberately traps focus on its only control.
  await expect(page.getByRole("heading", { name: "Аккаунт и интеграции" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Закрыть" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".settings-panel :focus")).toBeVisible();
  await expect(page.getByRole("button", { name: "Закрыть" })).not.toBeFocused();
  await page.getByRole("button", { name: "MCP-интеграция" }).click();
  expect(seriousViolations(await new AxeBuilder({ page }).include(".settings-panel").analyze())).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("key screens do not overflow at supported breakpoints", async ({ page }) => {
  for (const viewport of [{ width: 375, height: 812 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.getByRole("button", { name: "Регистрация" }).click();
    await expect(page.getByLabel("Имя", {exact:true})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByLabel("Email").fill("demo@tasktopia.local");
  await page.getByLabel("Пароль", { exact: true }).fill("tasktopia-demo");
  await page.getByRole("button", { name: "Открыть страну" }).click();
  await page.locator(".country-title-button").click();
  const switcher = page.getByRole("dialog", { name: "Выбор страны" });
  await expect(switcher).toBeVisible();
  expect(seriousViolations(await new AxeBuilder({ page }).include(".country-switcher").analyze())).toEqual([]);
  await switcher.getByRole("button", { name: "Паспорт страны" }).click();
  await expect(page.getByRole("dialog", { name: "Тестовая страна" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(seriousViolations(await new AxeBuilder({ page }).include(".country-government-dialog").analyze())).toEqual([]);
});
