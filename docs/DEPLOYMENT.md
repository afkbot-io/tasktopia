# Self-hosting и production deployment

Tasktopia поставляется как четыре runtime-контейнера: web API/Socket.IO, MCP,
world replay и PostgreSQL 16. Порты Node-процессов привязаны только к loopback:
`127.0.0.1:3000`, `:3002` и `:3003`, поэтому наружу их
следует публиковать только через nginx, Caddy, Traefik или другой TLS-proxy.

## Быстрый запуск Docker Compose

```bash
git clone https://github.com/afkbot-io/tasktopia.git
cd tasktopia
cp deploy/.env.self-host.example .env
openssl rand -hex 32
```

Запишите полученный секрет в `POSTGRES_PASSWORD`, затем запустите сервисы:

```bash
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3002/health
curl -fsS http://127.0.0.1:3003/health
```

Redis не обязателен. Для общей versioned cache и distributed cold-build lease задайте `REDIS_URL=redis://redis:6379` и поднимайте профиль `docker compose --profile cache up -d --build --wait`. Без профиля или при недоступном Redis каждый runtime автоматически использует PostgreSQL; Redis не содержит канонических данных и работает без persistence.

Публичная регистрация в self-hosted production закрыта по умолчанию. Создайте
первого владельца после успешного healthcheck:

```bash
docker compose exec app npm run user:create -- \
  --email admin@example.com \
  --name "Администратор" \
  --country "Компания" \
  --city "Главный продукт"
```

Пароль вводится два раза без отображения в терминале. Для CI/secret manager
доступен `--password-stdin`: первые две строки stdin должны содержать пароль и
его подтверждение. Передавать пароль через аргументы командной строки команда
намеренно не разрешает.

Обязательные параметры находятся в [`deploy/.env.self-host.example`](../deploy/.env.self-host.example).
Named volumes `tasktopia_postgres` и `tasktopia_uploads` переживают замену
контейнеров. Не используйте `docker compose down -v` на сервере с данными.

Для разработки на хосте используйте явный override, который публикует
PostgreSQL только на loopback. Основной production compose порт базы не
публикует:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait postgres
npm run seed
npm run dev
```

Команда `npm run seed` создаёт компактный development fixture: один город,
3 района и 40 задач. Локальный вход: `demo@tasktopia.local` / `tasktopia-demo`.
Повторный запуск пересоздаёт города, задачи и историю демо-страны; запускайте
его только в локальной development-базе. Полный демонстрационный мир запускается отдельно через
`npm run seed:showcase` и не входит в обычную установочную проверку.

Интеграционные и browser-тесты используют отдельную временную БД.
После `npm ci` один раз установите Python-зависимости и браузеры, затем
остановите dev-сервер и освободите порт 5173 перед E2E:

```bash
npm run assets:setup
npx playwright install --with-deps chromium firefox webkit
npm run test:db:start
npm test
npm run test:e2e
npm run test:db:stop
```

## MCP 1.26: расширение очереди без перегенерации

Миграции0045–0047 добавляют индексы task.list_page, расширяют допустимые
операции/состояния существующей очереди и сохраняют исходную сериализацию
новых пространственных команд. Таблицы и пользовательские данные не удаляются;
перегенерация мира для этого обновления не требуется.

Новые операции хранятся как QUEUED/EXECUTING, а публично возвращаются как
PENDING/RUNNING. Прежний worker читает только PENDING/RUNNING и поэтому не
может ошибочно выполнить новую команду как перегенерацию страны. Новый worker
соблюдает FIFO обеих очередей внутри страны. При откате образа новые команды
остаются в базе до возврата совместимого worker; старый worker не гарантирует
общий FIFO с отложенными QUEUED/EXECUTING. Нельзя вручную переводить их в
PENDING/RUNNING. Polling новых операций также требует нового MCP runtime.

Проверить после обновления health всех трёх runtime, initialize/tools/list,
compact/list_page и права; смена стадии должна завершаться worker и повторяться
с тем же ключом без второго события. Отключение клиента снимает ожидание,
но не отменяет уже принятую команду. Сохранить штатный backup, предыдущий образ
и статический release; обычный updater и его блокировки остаются обязательными.

## Продолжение задач между спринтами (1.29)

Миграция0050 расширяет схему: `work_district_id` заполняется существующим
`district_id`, добавляются этапы и read model участия, ограничения связанных
участков и состояния `CONTINUE_QUEUED`/`CONTINUE_EXECUTING`. Прежние ID, номера,
статусы, размещения и физические переносы сохраняются. DDL выполняет штатный
updater; отдельная перегенерация или backfill мира не нужны.

Выпускайте согласованные web/MCP/world и клиент. Старый worker не захватывает
команды `task.continue`. Публичные состояния остаются PENDING/RUNNING.
Ограничения БД также сохраняют основной район и блокируют удаление участвующего
района старым writer, включая его предварительное удаление задач. Явные
`task.delete`/`city.delete` нового runtime задают точное намерение через
транзакционный `set_config`; оно не переносится на следующий запрос пула.
Каскад удаления страны остаётся доступным для удаления данных пользователя.
Каждая транзакция актуального runtime/CLI объявляет capability через SET LOCAL.
После появления продолжений финальная запись world_version отклоняет транзакции
прежнего writer целиком, включая уже захваченные старые задания изменения
статуса, завершения спринта и replay. Частичный результат не фиксируется.
До первого продолжения старый образ совместим с расширенной схемой.
После появления связанной площадки или принятой команды продолжения возврат
к runtime без `tasktopiaRuntime.taskSprintContinuations >= 1` запрещён:
он не учитывает рабочий спринт и занятые связанные участки. Updater проверяет
реальные площадки и jobs до обновления и повторно перед автоматическим
откатом. Не удаляйте этапы и не переводите jobs вручную ради обхода guard.
Если откат несовместим, сохраняйте совместимый кандидат и выполняйте
совместимое исправление вперёд. Восстановление старой БД с потерей новых
записей не является обычным image-only откатом.

Используйте свежую штатную резервную копию. До выпуска проверить применение0050
к копии прежней схемы и сохранность канонических данных; после — health трёх
runtime, каталог MCP с `task.continue`/`task.sprint_list`, изоляцию стран,
историю одной задачи, WebSocket и открытие площадки без смещения камеры на
desktop/mobile. Не создавать тестовые продолжения в пользовательских городах.

## Статусы стран и городов

0051 добавляет статусы и реквизиты перехода, а также реестр повторов создания
страны. Для старых стран по умолчанию действует ACTIVE, статусы городов
сохраняются. Выпуск проходит через штатный updater без пересборки географии.
Проверьте на восстановленной копии прежние ID и геометрию, после запуска —
создание, переходы, разграничение ролей, чтение сводки и карты.

Перед отдельным удалением пользовательских стран проверьте владельца,
точный список сущностей, сохранность остающихся стран и резервную копию.
Обновление приложения само не удаляет страны или задачи.

## Автоматическая установка домена и HTTPS

Для чистого Ubuntu/Debian-сервера сначала направьте A/AAAA-запись домена на
сервер, затем выполните:

```bash
git clone --depth 1 https://github.com/afkbot-io/tasktopia.git /tmp/tasktopia-bootstrap
sudo /tmp/tasktopia-bootstrap/deploy/install-server.sh \
  --domain tasks.example.com \
  --email admin@example.com
```

Установщик проверяет аргументы, ставит Docker/nginx/Certbot, генерирует пароль
PostgreSQL, поднимает контейнеры, проверяет `/health` и только после HTTP-проверки
материализует первый static release и выпускает сертификат. nginx берёт
`/assets/`, versioned game assets и manifest из атомарного
`/srv/tasktopia/static/current`, поэтому они доступны даже при пересоздании
app-контейнера. Другой безопасный абсолютный путь можно задать через
`TASKTOPIA_STATIC_DIR`; installer сохраняет его в `.env`, и последующие
обновления используют тот же mount без повторного экспорта переменной. Для fork или приватного репозитория доступны
`--repository`, `--branch` и `--app-dir`.

Повторный запуск installer поверх существующего Git checkout безопасно
отклоняется до `apt`, Docker и nginx-изменений. Для установленного экземпляра
всегда используйте updater ниже: только он соблюдает prepublish, health-check и
атомарное переключение статики.

Обновление делает резервную копию PostgreSQL, принимает только fast-forward и
останавливается, если новый контейнер не проходит healthcheck:

```bash
sudo git -C /srv/tasktopia/app pull --ff-only origin main
sudo /srv/tasktopia/app/deploy/update-server.sh
```

Внешний `git pull` обязателен: так обновление запускается уже новой версией
скрипта. Встроенная повторная проверка защищает от следующего изменения между
этими двумя командами.

## Конфигурация reverse proxy

- [`nginx-self-host-bootstrap.conf.template`](../deploy/nginx-self-host-bootstrap.conf.template) — HTTP до выпуска сертификата;
- [`nginx-self-host.conf.template`](../deploy/nginx-self-host.conf.template) — универсальный HTTPS-конфиг;
- [`nginx-tasktopia.conf`](../deploy/nginx-tasktopia.conf) — конфигурация официального `tasktopia.online`.

Ниже описана официальная production-схема Tasktopia и её CDN-настройки.

## Официальный production: nginx + Docker

Production-схема: системный nginx принимает `80/443`; web работает на `127.0.0.1:3000`, `/mcp` направляется в отдельный runtime `127.0.0.1:3002`, а `world` worker — на `127.0.0.1:3003`. HTTP replay принимается web runtime как короткая durable command и возвращает результат либо `202`; тяжёлую геометрию всегда исполняет world worker через PostgreSQL queue. У процессов отдельные Node event loop и пулы PostgreSQL 10/4/4, поэтому CPU-stall MCP или генерации не блокирует карту и health web. PostgreSQL 16 хранит данные в named volume `tasktopia_postgres` и должен пройти healthcheck до запуска runtime.

Хешированные JS/CSS и versioned game assets после успешного healthcheck
копируются в `/srv/tasktopia/static/releases/<release>` и атомарно публикуются
через `/srv/tasktopia/static/current`. Поэтому nginx и `store.tasktopia.online`
продолжают отдавать предыдущую полную ревизию во время пересоздания app-контейнера,
а пользователи не получают частично обновлённый набор чанков и спрайтов.
В тот же atomic release входят `sw.js`, `site.webmanifest` и PWA-иконки. Основной
origin отдаёт их из `static/current` с обязательным revalidate; это не позволяет
service worker прежней ревизии закрепиться поверх нового bundle.

## Первый запуск на Ubuntu/Debian

```bash
apt-get update
apt-get install -y ca-certificates curl git nginx certbot python3-certbot-nginx docker.io docker-compose-v2
systemctl enable --now docker nginx

install -d -m 0755 /srv/tasktopia/app
# Репозиторий клонируется в /srv/tasktopia/app через read-only GitHub deploy key.
cd /srv/tasktopia/app
cp deploy/.env.production.example .env
chmod 0600 .env

docker compose up -d --build app mcp world
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3002/health
curl -fsS http://127.0.0.1:3003/health

release_dir="/srv/tasktopia/static/releases/bootstrap-$(date +%Y%m%d%H%M%S)"
install -d -m 0755 "$release_dir"
docker compose cp app:/app/dist/public/. "$release_dir/"
ln -sfn "$release_dir" /srv/tasktopia/static/current

install -m 0644 deploy/nginx-tasktopia-bootstrap.conf /etc/nginx/sites-available/tasktopia
ln -sfn /etc/nginx/sites-available/tasktopia /etc/nginx/sites-enabled/tasktopia
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

certbot certonly --nginx -d tasktopia.online
install -m 0644 deploy/nginx-tasktopia.conf /etc/nginx/sites-available/tasktopia
nginx -t
systemctl reload nginx
curl -fsS https://tasktopia.online/health
```

Конфигурация выделяет `POST /api/countries/:countryId/regenerate` в явный
proxy-маршрут web runtime. Web только создаёт durable job и ограниченно ждёт;
полный детерминированный replay выполняет отдельный world worker, а после
`GENERATION_WAIT_MS` клиент получает `202` и продолжает polling.

Для release-wide replay запускайте CLI внутри отдельного одноразового world-контейнера:

```bash
REGENERATION_RUN_ID="release-$(git rev-parse --short HEAD)" \
REGENERATION_FORCE=1 \
docker compose run --rm -e REGENERATION_RUN_ID -e REGENERATION_FORCE world npm run worlds:regenerate
```

CLI берёт глобальный PostgreSQL advisory lock до миграций и немедленно завершается, если другой release replay уже запущен. Lock принадлежит отдельной закреплённой транзакции/соединению на весь запуск, а не произвольному соединению рабочего пула; успех и ошибка освобождают его на том же backend. Рабочий пул ограничивается `DATABASE_POOL_MAX` world-runtime; дополнительно используется одно lock-соединение.

Команда обрабатывает страны по одной. В показанном maintenance-примере
`REGENERATION_FORCE=1` перестраивает **все** миры, включая audit-clean; существующее
расположение домов может измениться. Только при `REGENERATION_FORCE=0` audit-clean
миры сохраняются, а некорректные перестраиваются. Каждый перестроенный мир
валидируется до commit. Failed layout по умолчанию повторяется до трёх раз. При необходимости передайте
`-e REGENERATION_MAX_ATTEMPTS=5`; не запускайте два batch replay одновременно.

Публичный onboarding является отдельным атомарным bootstrap-путём: account,
country, session и первый city фиксируются одной транзакцией без generation job.
Это не переносит обычную генерацию в web runtime — все последующие create/replay
команды по-прежнему выполняет изолированный `world` worker.

### Release gate для compact geometry и generation queue

Текущий релиз содержит **contract cutover `0023` и `0024`**, а не только additive `0017/0018`. Старые таблицы дорог, пространственные колонки и shadow-проекции удаляются; все layout/chunk/overview кеши пересоздаются. Старые координаты сравнивать на равенство нельзя: планировка намеренно меняется. Должны совпасть ID/номера/контент/статусы задач, история, документы, зависимости, страны/города/районы и terrain seed. Подробный контракт — [COMPACT-BLOCK-CUTOVER.md](COMPACT-BLOCK-CUTOVER.md).

Обычный `deploy/update-server.sh` **отказывается выполнять первый cutover**: read-only preflight проверяет checksum уже применённых `0023`, `0024` **и `0029`**, наличие активных layout, размещений задач и дорожных сетей. Допустимы сохранённые template v2 без `sitePlan` и новые v3 с непустым планом version1. Для каждой страны с реальными активными кварталами обязателен `country_road_snapshots_v1`: его countryId/seed и форма compressed routes, отказов, components и metrics должны соответствовать текущему читателю. Пустая страна/город может не иметь snapshot; корректные пустые routes и явно недостижимые/раздельные компоненты допустимы. Additive-миграция `0029` сама не публикует snapshot: обновление с `0028` без maintenance replay запрещено, иначе CITY/COUNTRY вернут `WORLD_REGENERATION_REQUIRED`.

До сборки и замены приложения guard также проверяет, что предыдущий работающий образ содержит те же три миграции **и** объявляет текущие reader capabilities в `package.json.tasktopiaRuntime`: `blockTemplateVersions` включает 2/3, `citySceneSchemaVersions` — 4, `countryOverviewSchemaVersions` — 7, `countryRoadSnapshotTables` — `country_road_snapshots_v1`. `blockStructuralShapes` кандидата точно соответствует экспортированному registry; предыдущий образ должен знать каждую такую форму с теми же width/height/floors. Одной поддержки template v3 недостаточно для безопасного автоматического image-only rollback. В persisted road plan нет выдуманного `version`-поля: проверяется реальный контракт.

Дополнительно из public manifest кандидата формируется geometry-only descriptor (не более 128 семейств и 64KiB). Изолированный `node` предыдущего образа, без сети/БД и запуска сервера, сравнивает его с `/app/dist/public/game-assets/v5/manifest.json`: все candidate family keys должны иметь совпадающие footprintCells, spriteSize, anchorPx, entrances и пять упорядоченных путей стадий; соответствующие PNG должны существовать. RGB, label и assetRevision не сравниваются. Отсутствующий manifest/registry, неизвестная новая форма/семейство или неверная геометрия запрещают обычный image-only update. Никакого bypass-флага нет. Подробнее о формах кварталов: [RECTANGULAR-BLOCK-PLANS.md](RECTANGULAR-BLOCK-PLANS.md).

Этот ограниченный guard проверяет базовую форму/числовые границы parcels и reader-лимит 100 compressed routes, но не доказывает соответствие каждого старого stored parcel текущему registry, отсутствие пересечений участков, актуальность topology hash, terrain-связность, корректность старого hard decoration halo или разрешение релиза. Для данного RC обязательны maintenance `REGENERATION_FORCE=1`, conservation и полный world audit **даже при совпадающих capabilities/checksum**: прежнее смешанное содержимое `blockedCellRuns` нельзя надёжно распознать по существующей версии кеша. SQL preflight остаётся read-only с `statement_timeout=5000`/`lock_timeout=1000`, ничего не чинит и не регенерирует.

Для первого перехода нужен отдельно одобренный maintenance run по точной ревизии: остановить приём команд и map traffic, остановить старые web/MCP/world workers, сделать идентифицированный полный backup и проверить восстановление на отдельной БД; применить кандидат и принудительно регенерировать мир **до запуска обслуживающих трафик процессов**. Проверить conservation и чистый world audit для каждой страны, затем HTTP jobs и `world_generation.get`, smoke новых карт и задач, и только после этого вернуть traffic. Не возобновлять старый runtime после применения `0023`.

Откат contract cutover — восстановление **предыдущей БД и предыдущего образа вместе**, пока запись остаётся остановленной. Нельзя автоматически возвращать только старый образ к новой схеме, использовать старый spatial renderer или переписывать checksum миграций. Для последующих schema-compatible обновлений остаётся обычный updater с проверенным предыдущим образом. Проверка на локальном fixture не является production backup/restore acceptance.

### Выпуск нового каталога без перегенерации

Транспортная доработка от 09.10.2026 требует согласованного выпуска CITY 5,
COUNTRY 8 и PLANET 5, additive-таблиц 0040–0042 и нового нативного семейства
`compact-airport-row-v1`. Поддержка предыдущих версий в TypeScript union не
означает HTTP negotiation. Обычный updater проверяет также полный geometry
descriptor: предыдущий образ без нового семейства не является допустимым
image-only rollback, даже если объявляет старые reader capabilities 4/7.
Этот запрет нельзя обходить. Данный документ не разрешает выкладку.

Для отдельной авторизованной managed-release цели сохранить backup и проверить
восстановление, остановить старые обслуживающие процессы, применить 0040–0042
и проверить exact candidate на копии данных.
`npm run transport:synchronize -- --country <UUID>` сначала выводит dry-run;
явный `--write` импортирует только
отсутствующие пригодные площадки/сети под блокировкой страны. CLI не применяет
DDL и не перегенерирует исторические кварталы. Проверить количество пригодных
аэродромов/отказов, сохранность task IDs и геометрии, повторную идемпотентность,
готовность рейсов и права на всех проекциях, затем вернуть traffic вместе с
новым клиентом. Не запускать force regeneration только ради транспорта.

При переходе на постоянные городские остановки применить также 0048 и
выполнить этот же CLI для каждой обновляемой страны до приёмки клиента.
Проверить `transitStops.readyAfter === transitStops.cities`, сохранность
геометрии задач и повторный `changedPlans: 0` с тем же checksum. Открытие
CITY не выполняет этот backfill: старый город до конвертации остаётся на
совместимом прежнем представлении. Детали и границы отката —
[постоянные остановки](tasks/68-city-transit-stops.md).

При переходе на дорожный планировщик 4 после синхронизации транспорта
выполнить для каждой обновляемой страны `roads:synchronize -- --country <UUID>`
сначала без записи, затем с `--write` и повторно с `--write`. В собранном
образе команда — `node dist/synchronize-roads.mjs --country <UUID> [--write]`.
До приёмки клиента проверить версию 4, сохранность всех принятых маршрутов,
контрольную сумму геометрии, объяснимые отказы и повторный `changed: false`
без нового изменения версии мира. Команда не запускает миграции; запись,
версия мира и удаление прежних проекций выполняются одной транзакцией.
Обычные GET не обновляют дорожный план. Детали —
[обновление дорожного поиска](tasks/76-intercity-road-search.md) и
[классы новых коридоров](tasks/81-intercity-road-hierarchy.md).
Принятые ранее маршруты без `roadClass` сохраняют LOCAL и прежнюю геометрию.
Новый класс назначается только новой связи. Явная узкая ширина в производных
клетках и runs должна доходить до нового клиента: класс материала не задаёт
ширину проезжей части. При выпуске обновить клиент вместе с сервером.

После последнего transport/road maintenance применить также additive `0049`
и подготовить производные сцены каждой обновляемой страны. Использовать весь
`dist` точной сборки, включая `runtime-build.json`, `server.mjs` и
`synchronize-city-scenes.mjs`. При `NODE_ENV=production` выполнить
`node dist/synchronize-city-scenes.mjs --country <UUID>` без записи,
затем с `--write` и повторно с `--write`. Для одного города добавить
`--city <UUID>` перед `--write`. Команда не применяет DDL и не меняет работу
или геометрию. Проверить `ready === cities`, на повторе `constructed: 0`
и `changed: 0`, canonical checksum и world version, затем первое открытие
в новом web процессе. До окончания maintenance не выдавать warm cache за
готовность после нового world version. Пустой или невалидный кэш использует
полный конструктор; GET не заменяет обязательную подготовку релиза.
Манифест связывает оба исполнителя, app/assets и проверяется перед чтением
или записью снимка. Смешанные файлы отвергаются; вручную переобозначать их
как согласованную сборку нельзя. Таблица расходная, одна запись на город,
старый совместимый образ её игнорирует. Детали и limits —
[сохранённая сцена](tasks/82-persistent-city-scene.md).

Отображение наземных дорог на активной планете использует PLANET6. Новый
клиент принимает также5 без наземных линий; предыдущий клиент со строгой
проверкой5 требует обновления страницы после согласованного выпуска.
Новых DDL, PNG и перегенерации этот read model не требует. После дорожного
maintenance проверить actual route IDs и видимые пиксели PLANET/CITY,
ETag/realtime, отсутствие дополнительных city scene/chunk reads и рабочей
записи при навигации. Не считать отдельный COUNTRY API визуальной приёмкой.
Ограничения и сценарий проверки: [PLANET6](tasks/77-planet-ground-roads.md).

Аддитивные транспортные таблицы и защищённые зоны сохраняются при восстановлении
совместимого кандидата. Возврат к старому образу, который их не учитывает,
требует проверенного согласованного восстановления данных и образа; нельзя
освободить аэродром/подходы под новые здания либо удалить привязанные задачи.

Если обычный updater отклоняет прежний образ из-за нового семейства (например,
PORT), не обходите его rollback guard. Для уже установленной compact-схемы
используйте тот же maintenance-протокол с `--preserve-world` при `prepare`:

```sh
TASKTOPIA_EXPECTED_REVISION=<полный_merged_SHA> \
  /srv/tasktopia/app/deploy/update-server.sh compact-cutover prepare \
  compact-living-<уникальная-дата> --previous-revision <прежний_SHA> \
  --preserve-world --prepare-living-city
```

Этот режим фиксируется в immutable binding и plan digest. Read-only preflight
требует уже применённые0023/0024/0029 и совместимые сохранённые layouts/roads;
он не заменяет первый compact cutover. Трафик и writers останавливаются,
свежие БД/файлы независимо восстанавливаются, затем CLI применяет только
миграции. Генерация, repair и перемещение объектов не выполняются. Проверка
сохранности включает все прежние таблицы и spatial-поля; допускается только
новое nullable поле `countries.terrain_profile_json=NULL` и новые строки
append-only истории/миграций. Далее обязателен полный read-only world audit.
Любое отличие запрещает accept. `recover` и `accept` используют сохранённый
режим без повторного флага. Восстановление БД+образа разрешено до открытия
трафика; после новых записей — только совместимое исправление вперёд.

Для кандидата живого города добавлен отдельный opt-in `--prepare-living-city`.
Он допустим только вместе с `prepare --preserve-world`, входит в тот же
immutable binding/plan digest и не меняет старый режим без этого флага.
После полной проверки сохранности миграции, до world audit и активации,
controller из точного candidate image последовательно запускает
`synchronize-transport`, `synchronize-roads`, `synchronize-city-scenes` для
каждой авторитетной страны: preview, write, повторный write. Все writers и
трафик остаются закрыты; повторные запуски должны физически не менять БД.
Проверяются scope, SHA, готовность всех городов, byte/chunk limits и общий
deadline 1800 секунд. Сцены прогреваются после публикации дорог.

Отдельная проверка этой фазы сохраняет все исходные строки и spatial-поля,
кроме публикационного `countries.world_version`; закрытый перечень
производных кэшей разрешено перестроить. В frozen airport/railway/stop tables
разрешено только добавление строк, все старые строки сохраняются. Каждый
старый принятый маршрут остаётся целиком неизменным. Любое отличие, включая
неожиданную починку старого плана, требует штатного joint recovery до
открытия трафика. Нельзя продолжать forward после ошибки или использовать
image-only rollback. См. [границы и проверку](tasks/84-managed-living-city-release.md).

### Исполняемый первый переход tasktopia.online

В Builder 1.4.3 публичный beta/dev-сервер `tasktopia.online` имеет target
`dev-server` / environment `dev` / component `all`. Исторические имена SSH и
Compose не меняют классификацию. Требуются точный merged `origin/main`, AI review,
проверки выбранной цели и `builder release validate` с `ready:true`. Исходное
явное разрешение на релиз привязывается к итоговому SHA без повторных вопросов.

Обычный режим updater сохраняет image-only guards. Первый переход выполняется
его отдельным режимом `compact-cutover`, который использует общий lock,
private journal и совместное восстановление. Поддерживается только установленный
`/srv/tasktopia/app` с точной канонической official Nginx/CDN конфигурацией;
неизвестный конфиг, дополнительные writers/volumes или изменённая `.env` дают отказ.
Порядок mounts в ответе Docker не является изменением: inventory сортирует
полные записи перед fingerprint, сохраняя все поля и дубликаты.

После managed merge и успешного Builder preflight выполнить обычный внешний
`git pull --ff-only origin main`, затем:

```sh
TASKTOPIA_EXPECTED_REVISION=<полный_итоговый_SHA> \
  /srv/tasktopia/app/deploy/update-server.sh compact-cutover prepare \
  compact-release14-<уникальная-дата> --previous-revision <полный_прежний_SHA>
```

`prepare` строит кандидат; сохраняет конфигурацию, образы, привязки и статику;
до замены тега `latest` закрепляет recovery image отдельным тегом и private
`docker image save` архивом, проверяет его checksum и настоящий `image load`
с совпадением image ID. Кандидат получает такую же защиту. Если image-store
ссылка прежних контейнеров уже потеряна, восстанавливается сборка из точного
`--previous-revision` в отдельном git worktree внутри private run directory.
Исходный и заново собранный image ID записываются раздельно: новый образ не
выдаётся за побайтную копию потерянного. Прежний Compose использует этот
закреплённый recovery image; неизменённые исходные контейнеры также остаются
допустимы для раннего отката. Не допускается смесь образов между тремя ролями.
Ошибки сохранения/загрузки/сборки прерывают подготовку до maintenance.

Затем сценарий
закрывает web/MCP/API/WebSocket; останавливает три роли и проверяет отсутствие
других writers. После frozen backup проверяет независимый restore PostgreSQL и
файлов. Затем запускает существующие CLI FORCE (все страны последовательно,
одна попытка) и audit; сравнивает бизнес-поля/историю; переключает статику и
сервисы. Успех возвращает `READY` и `planDigest`, **трафик остаётся закрытым**.
Секретные отчёты находятся в `backups/<run-id>/` с правами 0700/0600.

После проверки READY, health и отчётов:

```sh
TASKTOPIA_EXPECTED_REVISION=<тот_же_SHA> \
  /srv/tasktopia/app/deploy/update-server.sh compact-cutover accept \
  <тот_же_run-id> --plan-digest <полученный_planDigest>
```

При ошибке/прерывании prepare не продолжать вперёд. До открытия трафика:

```sh
TASKTOPIA_EXPECTED_REVISION=<тот_же_SHA> \
  /srv/tasktopia/app/deploy/update-server.sh compact-cutover recover <тот_же_run-id>
```

Recovery повторно закрывает трафик/останавливает writers, восстанавливает
проверенную БД, uploads/asset volume/статику и прежние роли по сохранённому
Compose с pinned image. `ROLLED_BACK_CLOSED` тоже требует `accept` с planDigest.
Запуск сохранённого локального image ID использует `--pull never --no-build`:
ни registry download, ни новая сборка не могут заменить образ плана.
Если при раннем recovery все три исходных контейнера сохранились с прежним
image ID и проверенными environment/mount/network, запускаются именно они,
без ненужного recreate. После запуска остаётся обязательная проверка health.
После любого возможного открытия старый dump автоматически восстанавливать
нельзя: он потеряет новые пользовательские записи. При неудаче восстановления
оставить maintenance и private evidence; не запускать старый runtime с новой БД.

Если ошибку recovery исправляет новый проверенный merged commit, выполнить
новый Builder preflight для этого controller SHA и обычный ff-only pull.
`recover` и последующий `accept` допускают явный `--recovery-revision <SHA
исходного plan>` при `TASKTOPIA_EXPECTED_REVISION=<новый controller SHA>`.
Исходный SHA должен быть предком controller; plan, backup, образы и digest
не меняются. Такой controller не может продолжить forward или принять READY
кандидата старого плана: только восстановить прежний runtime и принять
`ROLLED_BACK_CLOSED`. Каждое применение записывается в private evidence.
После восстановления создаётся новый уникальный prepare run без override.

Если старый static publisher изменил mode private run-каталога с 0700 на 0755,
`recover` с новым проверенным controller возвращает 0700 только для owned
regular directory внутри по-прежнему private owned parent. Другие режимы,
symlink и открытый parent дают отказ. Исправление записывается отдельно;
plan/digest/evidence не меняются, все проверки восстановления обязательны.
`accept` не исправляет права и не принимает старый READY другим controller.
Публикация статики больше не меняет права существующего каталога журнала.

Временные export/CLI контейнеры имеют отдельный Compose project label.
Для уже прерванного старого run recovery может удалить только завершённый
network-none exporter точного candidate image без mounts, после подтверждённой
копии ресурсов. Его identity сохраняется; volumes, рабочие роли и архивы
этот cleanup не удаляет.

После открытия: проверить public health/HTML/manifest/hashed assets/PWA/MCP auth,
вход и открытие задач, карты CITY/COUNTRY/PLANET; наблюдать 5 минут за health,
5xx, ошибками runtime, OOM/restarts и generation jobs. Любая новая ошибка —
остановить дальнейшие действия и оценить сохранность уже принятых записей.
Доказательства репетиции: `docs/QA-COMPACT-MAINTENANCE-HOST.md`.

Fingerprint схемы нормализует только ассоциативную группировку `AND`
(и случайные ключи psql `\restrict`): PostgreSQL разворачивает `BETWEEN` в составной `CHECK`, а
при восстановлении может убрать внутреннюю пару скобок. Границы, операторы,
`OR`/`NOT`, casts, литералы и тела функций остаются частью сравнения. Данные,
последовательности и metadata сравниваются полностью. После изменения алгоритма
fingerprint нужен новый prepare run с новой копией; старый journal не переиспользуется.

После healthcheck прогрейте один detail viewport, повторите запрос и сравните `X-World-Version`, `contentHash`, latency и количество spatial SQL reads. При включённом Redis повтор на другой web replica должен вернуть тот же content hash; остановка Redis не должна менять HTTP body или статус.

Bootstrap-конфиг нужен только до первого выпуска сертификата. После него
финальный конфиг использует сертификат из `/etc/letsencrypt/live/tasktopia.online`,
перенаправляет HTTP на HTTPS, а системный timer Certbot продлевает сертификат.

## Production environment

```dotenv
APP_ORIGIN=https://tasktopia.online
# После успешной CDN-проверки задайте единый origin:
# STATIC_ORIGIN=https://store.tasktopia.online
POSTGRES_PASSWORD=<длинный-случайный-пароль>
SESSION_COOKIE_SECURE=true
REGISTRATION_ENABLED=false
VAPID_SUBJECT=mailto:admin@tasktopia.online
VAPID_PUBLIC_KEY=<public key from web-push>
VAPID_PRIVATE_KEY=<private key from web-push>
LOG_LEVEL=info
APP_MEMORY_LIMIT=1536m
APP_CPU_LIMIT=2.00
POSTGRES_MEMORY_LIMIT=1g
POSTGRES_CPU_LIMIT=1.00
BACKUP_RETENTION_COUNT=14
STATIC_RETENTION_COUNT=3
MIN_FREE_SPACE_MB=1024
```

`REGISTRATION_ENABLED=false` оставляет доступным только вход и блокирует
публичный endpoint регистрации. Учётные записи по-прежнему создаются локальной
командой `docker compose exec app npm run user:create -- ...`. Для открытого
экземпляра самостоятельная регистрация включается только явным значением
`REGISTRATION_ENABLED=true` и пересозданием app-контейнера.

Web Push является optional/fail-open подсистемой. Один раз создайте пару командой
`npx web-push generate-vapid-keys`, сохраните public/private key и `VAPID_SUBJECT`
в secret manager и передайте все три значения вместе. Private key нельзя
выводить в release-логи или отдавать клиенту; обычный release не должен ротировать
эту пару. Без полного набора `/health` и task workflow остаются рабочими, а UI
показывает, что уведомления не настроены. После миграции `0021_web_push.sql`
проверьте `GET /api/push/status`, opt-in из профиля, одну delivery на событие,
удаление endpoint после отключения/logout и отсутствие endpoint/ключей в логах.

`STATIC_ORIGIN` одновременно встраивается в клиент во время
`docker compose build` и добавляется в CSP приложения, поэтому client/runtime
origin не могут разойтись. CDN должен использовать `https://tasktopia.online` как origin,
возвращать CORS-заголовок
`Access-Control-Allow-Origin: https://tasktopia.online` для JS, CSS, шрифтов и
PNG. Игровой пак публикует content revision отдельным сегментом пути
`/game-assets/v5/revisions/<assetRevision>/...`, поэтому корректность
immutable-кэша не зависит от политики CDN по query string.

Если CDN сохраняет исходный Host `store.tasktopia.online`, используйте
одноимённый HTTP origin-vhost из `deploy/nginx-tasktopia.conf`: он проксирует
только `/assets/` и `/game-assets/` в приложение, а для остальных путей
возвращает 404. Это не позволяет CDN случайно открыть API или MCP.

До включения CDN проверьте сертификат и доставку одного хешированного bundle и
одного игрового PNG:

```bash
curl -fsSIL https://store.tasktopia.online/
openssl s_client -connect store.tasktopia.online:443 -servername store.tasktopia.online </dev/null 2>/dev/null \
  | openssl x509 -noout -ext subjectAltName
# После сборки возьмите реальные URL из dist/public/index.html и manifest:
curl -fsSIL 'https://store.tasktopia.online/assets/<vite-hash>.js'
curl -fsSIL 'https://store.tasktopia.online/game-assets/v5/revisions/<assetRevision>/props/gazebo.png'
```

Если SAN не содержит `store.tasktopia.online`, `STATIC_ORIGIN` должен оставаться
пустым: приложение продолжит безопасно раздавать статику с основного домена.
После изменения `STATIC_ORIGIN` обязательна новая сборка образа.

Контейнер хранит три последние физические ревизии игрового пака в volume
`tasktopia_asset_revisions`. Поэтому уже открытая вкладка продолжает получать
свою immutable-ревизию после следующего обновления, пока пользователь не
перезагрузит страницу.

Публичный MCP endpoint: `https://tasktopia.online/mcp`. Публичная инструкция для интеграций: `https://tasktopia.online/ai.md`. Обе ссылки отображаются в настройках из `location.origin`, поэтому отдельный клиентский env не требуется.

## Обновление1.25.0

Миграции0043/0044 являются расширением схемы: lifetime counter номеров и
серверный allocator, индекс очереди и коллекций, три новых вида личных новостей
и частичный индекс альбома. Существующая география и рабочие записи сохраняются;
перегенерация и maintenance cutover для этого обновления не нужны.
Локальная совместимость runtime053e с новой схемой и восстановленным dump
проверена отдельно; она не заменяет свежую серверную резервную копию.
Возврат предыдущего совместимого образа сохраняет расширенную БД, включая новые
номера и read watermarks. Старый код продолжает читать свои четыре вида новостей.
Удалять миграции, откатывать счётчик или возвращать прежнюю БД после новых записей
нельзя. Сведения о QA: [backend](QA-BACKEND-RELIABILITY-2026-10-16.md).

`deploy/update-server.sh` после атомарной публикации запускает
`deploy/public-release-smoke.py` на фактическом APP_ORIGIN. Проверяются точный
HTML кандидата, все скомпилированные JS/CSS/шрифты, versioned manifest и
репрезентативные PNG. Учитывается CDN, который действительно записан в bundle;
ошибка сети, CORS/CORP, содержимого или общего90-секундного deadline не принимается
за успех. До окончания проверки rollback trap активен.

PNG выбираются из runtime-полей каталога, а ожидаемые байты читаются из
физического `game-assets/v5/revisions/<assetRevision>/`. Манифест этой ревизии
должен побайтно совпадать с манифестом кандидата. `source`, `sourceSheet` и
`sources` описывают происхождение рисунков и не являются публичными URL.
Отсутствие versioned PNG не компенсируется прежней неверсионированной копией.

До сборки updater закрепляет предыдущий образ отдельным тегом. Отказ
закрепления запрещает дальнейшую сборку; при откате ошибка восстановления
тега запрещает пересоздание ролей под оставшимся новым тегом. Успех healthcheck
не заменяет проверку фактического image ID каждой из трёх ролей. Текущая
расширенная БД при image rollback сохраняется. Если возврат ролей не доказан,
updater завершается с ошибкой и оставляет текущую публикацию, каталог кандидата
и журнал предварительной публикации для восстановления.

### Совместимость размера города при откате

`package.json.tasktopiaRuntime.citySceneMaxChunks` объявляет предел читателя.
Для старого образа без этого поля известен legacy-предел256; текущий предел4096.
Guard читает фактический максимальный chunk envelope из `cities_v3` и занятых
PORT plans: approach/pier/waterPath/berth расширяются на две клетки, как в scene.
Проверяются текущие данные, а не только объявление capabilities кандидата.
Ошибочный или недоступный extent запрещает переключение.

При аварийном image rollback updater сначала проверяет совместимость read-only,
затем останавливает app/mcp/world и подтверждает остановку всех трёх контейнеров.
Короткая ограниченная проверка `pg_stat_activity` ждёт завершения остальных
client backend соединений этой БД, включая завершавшийся COMMIT. Затем extent
проверяется повторно и только после этого активируется предыдущий образ.
Соединения не завершаются принудительно. Долгоживущий внешний observer также
может запретить откат; его отсутствие нельзя предполагать по остановке HTTP.

Если город успел вырасти за предел прежнего reader либо drain не подтверждён,
updater возобновляет точный immutable образ кандидата, проверяет image IDs и
health всех ролей, оставляет static release/journal и завершается с ошибкой.
После роста >256 обратный переход на1.26 требует совместимого reader/forward
fix. Изменение этого бюджета сохраняет существующие SQL-схему и геометрию;
обычная выкладка не должна обрезать города или восстанавливать старую БД поверх
новых пользовательских записей.

При SIGINT/SIGTERM runtime прекращает HTTP/socket и фоновые владельцы, затем
освобождает Redis/PostgreSQL. Общий предел30секунд завершается ошибкой при
зависании; Compose даёт35секунд. Это ограничение остановки процесса, а не обещание
отмены любого SQL. [Служебные метрики](RUNTIME-OBSERVABILITY-2026-10-16.md)
по умолчанию выключены и не используют account/MCP credentials.

## Обновление

```bash
git -C /srv/tasktopia/app pull --ff-only origin main
TASKTOPIA_EXPECTED_REVISION="$(git -C /srv/tasktopia/app rev-parse HEAD)" \
  /srv/tasktopia/app/deploy/update-server.sh
```

`TASKTOPIA_EXPECTED_REVISION` фиксирует ровно одобренный полный commit: если
повторный pull увидит более новый `main`, updater остановится до backup/build и
потребует новую проверку и authorization. Внешний fast-forward обязателен, чтобы Bash не продолжил уже открытую старую
версию скрипта после замены файла. Сам скрипт повторно выполняет только
fast-forward `git pull` и перезапускает себя, если между командами появился
новый commit. Затем он проверяет свободное место,
создаёт dump, сохраняет последние `BACKUP_RETENTION_COUNT` копий, пересобирает
общий image и атомарно пересоздаёт `app`, `mcp`, `world`; до их переключения
экспортируется новый public tree. Новые
content-addressed JS/CSS и текущая игровая ревизия сначала материализуются в
отдельном контейнере без production volumes, после чего сохранённые ревизии
ограниченно объединяются с новым деревом. Версия package входит в browser
entry, поэтому каждый patch-релиз получает новый content-addressed bundle.
Новые пути предварительно добавляются в уже
активный static release без перезаписи существующих immutable-файлов, поэтому
pull-CDN не увидит временный `404/504` для bundle из нового HTML. После health
check полный каталог статики переключается атомарно; при провале проверки
возвращается предыдущий app image, а незавершённый release удаляется. Уже
опубликованные immutable-файлы не исчезают во время rollback: последние
`FAILED_ASSET_RETENTION_COUNT` неудачные Vite-поколения (по умолчанию три) и до
`FAILED_ASSET_RETENTION_COUNT + 2` игровых ревизий (по умолчанию пять: текущая,
предыдущая и соответствующие неудачным поколениям) остаются доступны, более
старые удаляются по журналам.
Один предыдущий успешный набор Vite bundle сохраняется для lazy-import уже
открытых вкладок. Эксклюзивная блокировка не допускает два одновременных
обновления. Установки без static release автоматически создают его из
работающего app-контейнера; nginx-конфигурация установок, созданных штатным
self-host installer, автоматически переводится на этот каталог до замены app.
Порты 3000, 3002 и 3003 наружу не публикуются.

Compose ограничивает Tasktopia отдельно от соседних проектов: web — 2 CPU/1,5 GiB, MCP — 1 CPU/768 MiB, world replay — 2 CPU/1,5 GiB, PostgreSQL — 1 CPU/1 GiB. Это верхние границы, а не резервирование: неиспользованные CPU остаются доступны другим контейнерам. После изменения бюджетов проверяйте `docker inspect`, `docker stats --no-stream` и флаг `OOMKilled`; не снимайте лимиты соседнего проекта для ускорения Tasktopia.

## Резервная копия

Перед обновлениями схемы:

```bash
cd /srv/tasktopia/app
install -d -m 0700 backups
docker compose exec -T postgres pg_dump -U tasktopia -d tasktopia -Fc \
  > "backups/tasktopia-$(date +%F-%H%M).dump"
```

Проверяйте восстановление дампа в отдельной базе через `pg_restore` до обновления production.

## Проверка

```bash
docker compose ps
docker compose logs --tail=100 app
docker compose logs --tail=100 mcp world
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3002/health
curl -fsS http://127.0.0.1:3003/health
curl -fsS https://tasktopia.online/health
curl -fsS https://tasktopia.online/ai.md | head
nginx -t
certbot renew --dry-run
ss -lntp
```

Ожидаемые публичные порты: только `22`, `80`, `443`. Runtime-порты `3000`, `3002`, `3003` должны слушать исключительно `127.0.0.1`, а PostgreSQL не публикуется наружу. Межпроцессные доменные события передаются bounded PostgreSQL `NOTIFY` с последующим чтением durable `events`; Socket.IO остаётся только в web runtime.
