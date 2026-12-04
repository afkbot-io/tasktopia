import { openMapCity } from "./map-navigation";
import { expect, test } from '@playwright/test';

for (const dpr of [1, 2]) test.describe(`подписи городов DPR ${dpr}`, () => {
  test.use({ deviceScaleFactor: dpr });
  test('подписи следуют географии, исчезают за экраном и возвращаются без запросов', async ({ page }) => {
    await page.request.post('/api/auth/login', { data: { email: 'demo@tasktopia.local', password: 'tasktopia-demo' } });
    await page.goto('/');
    const planet = page.locator('.planet-atlas');
    await expect(planet).toHaveAttribute('data-planet-ready', 'true');
    await expect(page.locator('.planet-city-label')).toHaveCount(0);
    await page.locator('.planet-city-targets [data-city-id]').first().click();
    await expect(planet).toHaveAttribute('data-globe-zoom', '3.00');
    const labels = page.locator('.planet-city-label');
    const original = await labels.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-city-id')));
    expect(original.length).toBeGreaterThan(0);
    const reads: string[] = [];
    page.on('request', request => { if (/\/planet-atlas|\/overview|\/scene|\/viewport|\/chunks\//.test(request.url())) reads.push(request.url()); });
    const svg = planet.locator('svg[role="group"]');
    const directions = [
      ['ArrowRight', 'ArrowLeft'],
      ['ArrowLeft', 'ArrowRight'],
      ['ArrowDown', 'ArrowUp'],
      ['ArrowUp', 'ArrowDown'],
    ] as const;
    const labelIds = () => labels.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-city-id')));
    let returnKey: string | undefined;
    // Leave the viewport along one axis so a clamped camera never needs a
    // guessed inverse diagonal. Stop at the first pose that hides the labels.
    for (const [away, back] of directions) {
      for (let step = 0; step < 12 && await labels.count() > 0; step++) {
        await svg.press(`Shift+${away}`);
      }
      if (await labels.count() === 0) {
        returnKey = back;
        break;
      }
    }
    await expect(labels).toHaveCount(0);
    if (!returnKey) throw new Error('No keyboard movement panned the labels out of view.');
    for (let step = 0; step < 12; step++) {
      await svg.press(returnKey);
      if (JSON.stringify(await labelIds()) === JSON.stringify(original)) break;
    }
    await expect.poll(labelIds).toEqual(original);
    expect(reads).toEqual([]);
  });
});

test('районы различают загрузку, пустой ответ и ошибку с повтором', async ({ page }) => {
  await page.request.post('/api/auth/login', { data: { email: 'demo@tasktopia.local', password: 'tasktopia-demo' } });
  const { country, initialCity } = await (await page.request.get('/api/bootstrap')).json();
  let fail = true;
  await page.route(url => url.pathname === `/api/plan/cities/${initialCity.id}/districts`
    && url.searchParams.get('countryId') === country.id, route => fail
    ? route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE', message: 'Районы временно недоступны' } } })
    : route.fulfill({ json: [] }));
  await page.goto('/');
  await openMapCity(page);
  await expect(page.locator('.world-canvas')).toHaveAttribute('data-city-scene-commit', 'atomic');
  await page.locator('.header-city').click();
  const directory = page.getByRole('complementary', { name: 'Районы города' });
  await expect(directory.getByRole('alert')).toBeVisible();
  fail = false;
  await directory.getByRole('button', { name: 'Повторить', exact: true }).click();
  await expect(directory.getByText('В городе пока нет районов')).toBeVisible();
  await expect(directory.getByText('Загружаем районы…')).toHaveCount(0);
  await expect(directory.getByRole('alert')).toHaveCount(0);
});

test('список на 150 городов загружается страницами и ищет город на последней странице', async ({ page }) => {
  await page.request.post('/api/auth/login', { data: { email: 'demo@tasktopia.local', password: 'tasktopia-demo' } });
  const original = (await (await page.request.get('/api/plan/cities-page?limit=50')).json()).items[0];
  const cities = Array.from({length:150}, (_,index)=>({...original,id:`directory-${index}`,name:`Город ${String(index+1).padStart(3,'0')}`}));
  let reads=0;
  await page.route('**/api/plan/cities-page?*', route=>{
    reads++;
    const cursor=Number(new URL(route.request().url()).searchParams.get('cursor')??0);
    return route.fulfill({json:{items:cities.slice(cursor,cursor+50),nextCursor:cursor+50<150?String(cursor+50):null}});
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Города',exact:true}).click();
  const directory=page.getByRole('complementary',{name:'Города'});
  const rows=directory.locator('.plan-row');
  const pagination=directory.getByRole('navigation',{name:'Страницы городов'});
  const next=pagination.getByRole('button',{name:'Далее',exact:true});
  const previous=pagination.getByRole('button',{name:'Назад',exact:true});
  await expect(rows).toHaveCount(50);
  await expect(rows.first()).toContainText('Город 001');
  await expect(rows.last()).toContainText('Город 050');
  await expect(pagination.getByText('Страница 1',{exact:true})).toBeVisible();
  await expect(previous).toBeDisabled();
  expect(reads).toBe(3);
  await next.click();
  await expect(rows).toHaveCount(50);
  await expect(rows.first()).toContainText('Город 051');
  await expect(rows.last()).toContainText('Город 100');
  await expect(pagination.getByText('Страница 2',{exact:true})).toBeVisible();
  await next.click();
  await expect(rows).toHaveCount(50);
  await expect(rows.first()).toContainText('Город 101');
  await expect(rows.last()).toContainText('Город 150');
  await expect(pagination.getByText('Страница 3',{exact:true})).toBeVisible();
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(rows).toHaveCount(50);
  await expect(rows.first()).toContainText('Город 051');
  await expect(rows.last()).toContainText('Город 100');
  await expect(pagination.getByText('Страница 2',{exact:true})).toBeVisible();
  expect(reads).toBe(3);
  await directory.getByRole('textbox',{name:'Найти город'}).fill('Город 150');
  await expect(rows).toHaveCount(1);
  await expect(rows.getByRole('button').first()).toContainText('Город 150');
  await directory.getByRole('textbox',{name:'Найти город'}).fill('Не существует');
  await expect(rows).toHaveCount(0);
  await expect(directory.getByText('Подходящих городов нет')).toBeVisible();
  await directory.getByRole('textbox',{name:'Найти город'}).fill('');
  await expect(rows).toHaveCount(50);
  await expect(rows.first()).toContainText('Город 001');
  await expect(rows.last()).toContainText('Город 050');
  await expect(pagination.getByText('Страница 1',{exact:true})).toBeVisible();
  await expect(previous).toBeDisabled();
  expect(reads).toBe(3);
});
