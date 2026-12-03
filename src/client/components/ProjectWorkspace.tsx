import { useEffect, useState } from "react";
import type { ArchiveRecordDto, BootstrapDto, PlanCityDto, PlanCityPageDto, PlanDistrictDto } from "../../shared/contracts";
import { BOARD_LANES, boardLaneLabel, taskAttention, taskBoardLane, type BoardLane, type CityReport, type ReportTask } from "../../shared/city-report";
import { projectStatusLabel } from "../../shared/project-lifecycle";
import { api } from "../api";

type View = "board" | "summary";

function TaskTile({ task, onTask }: { task: ReportTask; onTask: (id: string) => void }) {
  const reasons = taskAttention(task);
  return <button className="workspace-task" type="button" onClick={() => onTask(task.id)}>
    <small>#{task.taskNumber} <span>{task.progress}%</span></small>
    <strong>{task.title}</strong>
    <small>{task.assignee ?? "Без исполнителя"}{task.cityName && ` · ${task.cityName}`}</small>
    {reasons.length > 0 && <span className="workspace-attention">{reasons.join(" · ")}</span>}
  </button>;
}

function BoardColumn({ lane, initial, total, query, onTask }: {
  lane: BoardLane; initial: ReportTask[]; total: number; query: string; onTask: (id: string) => void;
}) {
  const [more, setMore] = useState<ReportTask[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const items = [...initial, ...more];
  async function loadMore() {
    setBusy(true);
    setError(false);
    try {
      const page = await api<CityReport>(`/api/city-report?${query}&lane=${lane}&offset=${items.length}`);
      setMore(current => [...current, ...page.items.filter(item => !items.some(existing => existing.id === item.id))]);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <section className="workspace-lane" aria-label={boardLaneLabel[lane]} data-lane={lane}>
    <h2>{boardLaneLabel[lane]} <span>{total}</span></h2>
    {items.map(task => <TaskTile key={task.id} task={task} onTask={onTask} />)}
    {items.length === 0 && <p>Нет задач</p>}
    {error && <p role="alert">Не удалось загрузить задачи.</p>}
    {items.length < total && <button type="button" disabled={busy} onClick={() => void loadMore()}>{busy ? "Загрузка…" : error ? "Повторить" : "Ещё задачи"}</button>}
  </section>;
}

export function ProjectWorkspace({ bootstrap, view, initialCityId, revision, onTask, onArchive, onManage }: {
  bootstrap: BootstrapDto;
  view: View;
  initialCityId?: string;
  revision: number;
  onTask: (id: string) => void;
  onArchive: (id: string) => void;
  onManage: (action: "country" | "city" | "sprint" | "lifecycle" | "delete", city?: PlanCityDto) => void;
}) {
  const countryId = bootstrap.country.id;
  const [cities, setCities] = useState<PlanCityDto[]>([]);
  const [cityId, setCityId] = useState(initialCityId ?? "");
  const [district, setDistrict] = useState("");
  const [districts, setDistricts] = useState<PlanDistrictDto[]>([]);
  const [records, setRecords] = useState<ArchiveRecordDto[]>();
  const [section, setSection] = useState<"report" | "archive">("report");
  const [days, setDays] = useState(7);
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [scopeError, setScopeError] = useState(false);
  const [report, setReport] = useState<{ key: string; data?: CityReport; failed?: boolean }>();
  const selectedCity = cities.find(city => city.id === cityId);

  useEffect(() => {
    const controller = new AbortController();
    setScopeError(false);
    void (async () => {
      const items: PlanCityDto[] = [];
      let cursor: string | null = null;
      do {
        const params = new URLSearchParams({countryId, limit: "50"});
        if (cursor) params.set("cursor", cursor);
        const page = await api<PlanCityPageDto>(`/api/plan/cities-page?${params}`, { signal: controller.signal });
        items.push(...page.items);
        if (page.nextCursor && page.nextCursor === cursor) throw new Error("Повторная страница городов");
        cursor = page.nextCursor;
      } while (cursor && !controller.signal.aborted);
      if (!controller.signal.aborted) setCities(items);
    })().catch(() => { if (!controller.signal.aborted) setScopeError(true); });
    return () => controller.abort();
  }, [countryId, revision, retry]);

  useEffect(() => {
    if (!cityId) return;
    const controller = new AbortController();
    void api<PlanDistrictDto[]>(`/api/plan/cities/${cityId}/districts?countryId=${countryId}`, { signal: controller.signal })
      .then(items => { if (!controller.signal.aborted) setDistricts(items); })
      .catch(() => { if (!controller.signal.aborted) setScopeError(true); });
    return () => controller.abort();
  }, [countryId, cityId, revision, retry]);

  const archive = view === "summary" && section === "archive";
  const params = new URLSearchParams({ countryId, mode: view === "board" ? "board" : "dashboard" });
  if (cityId) params.set("cityId", cityId);
  if (cityId && district) params.set("districtId", district);
  if (view === "summary") {
    params.set("attention", "true");
    params.set("days", String(days));
    params.set("offset", String(offset));
  }
  const query = params.toString();
  const reportKey = `${query}:${revision}:${retry}`;
  useEffect(() => {
    if (archive) return;
    const controller = new AbortController();
    void api<CityReport>(`/api/city-report?${query}`, { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        if (view === "summary" && offset > 0 && offset >= data.total) {
          setOffset(Math.floor(Math.max(0, data.total - 1) / 50) * 50);
          return;
        }
        setReport({ key: reportKey, data });
      })
      .catch(() => { if (!controller.signal.aborted) setReport({ key: reportKey, failed: true }); });
    return () => controller.abort();
  }, [archive, query, reportKey, view, offset]);

  useEffect(() => {
    if (!archive) return;
    const controller = new AbortController();
    void api<ArchiveRecordDto[]>(`/api/archive/records?countryId=${countryId}`, { signal: controller.signal })
      .then(items => { if (!controller.signal.aborted) setRecords(items); })
      .catch(() => { if (!controller.signal.aborted) setScopeError(true); });
    return () => controller.abort();
  }, [archive, countryId, revision, retry]);

  const current = report?.key === reportKey ? report : undefined;
  const groups = new Map<BoardLane, ReportTask[]>();
  for (const task of current?.data?.items ?? []) {
    const lane = taskBoardLane(task);
    const group = groups.get(lane);
    if (group) group.push(task);
    else groups.set(lane, [task]);
  }
  const isOwner = bootstrap.countryRole === "OWNER";
  const canEdit = bootstrap.countryRole !== "VIEWER";

  return <section className="project-workspace" aria-label={view === "board" ? "Доска строительства" : "Сводка"}>
    <div className="workspace-page">
      <header className="workspace-page-head">
        <div><h1>{view === "board" ? "Доска строительства" : "Сводка"}</h1>
          <p>{bootstrap.country.name}{bootstrap.country.status && ` · ${projectStatusLabel[bootstrap.country.status]}`}</p>
        </div>
        {view === "summary" && <nav aria-label="Раздел сводки">
          <button type="button" aria-pressed={!archive} onClick={() => setSection("report")}>Обзор</button>
          <button type="button" aria-pressed={archive} onClick={() => setSection("archive")}>Архив</button>
        </nav>}
      </header>
      {scopeError && <p role="alert">Не удалось загрузить данные. <button onClick={() => setRetry(value => value + 1)}>Повторить</button></p>}
      {archive ? <>
        <section className="workspace-summary-section">
          <h2>Страны и города</h2>
          {bootstrap.countries.filter(country => country.status && country.status !== "ACTIVE").map(country =>
            <article key={country.id}><strong>{country.name}</strong> · {projectStatusLabel[country.status!]}{country.lifecycleComment && <p>{country.lifecycleComment}</p>}</article>
          )}
          {cities.filter(city => city.status !== "ACTIVE").map(city => <article key={city.id}>
            <strong>{city.name}</strong> · {projectStatusLabel[city.status]}
            {city.lifecycleComment && <p>{city.lifecycleComment}</p>}
            {canEdit && <button onClick={() => onManage("lifecycle", city)}>Изменить статус</button>}
          </article>)}
        </section>
        <section className="workspace-summary-section">
          <h2>Записи проекта</h2>
          {!records ? <p role="status">Загружаем записи…</p> : records.length === 0 ? <p>Архив пока пуст.</p> :
            <ul>{records.map(record => <li key={record.id}><button onClick={() => onArchive(record.id)}>{record.title}</button></li>)}</ul>}
        </section>
      </> : <>
        <div className="workspace-filters">
          <label>Город<select value={cityId} onChange={event => { setCityId(event.target.value); setDistrict(""); setDistricts([]); setOffset(0); }}>
            <option value="">Вся страна</option>
            {cities.map(city => <option key={city.id} value={city.id}>{city.name}{city.status !== "ACTIVE" && ` · ${projectStatusLabel[city.status]}`}</option>)}
          </select></label>
          {cityId && <label>Спринт<select value={district} onChange={event => { setDistrict(event.target.value); setOffset(0); }}>
            <option value="">Все спринты</option>
            {districts.map(item => <option key={item.id} value={item.id}>{item.name}{item.status === "ACTIVE" && " · активный"}</option>)}
          </select></label>}
          {view === "summary" && <label>Период<select value={days} onChange={event => { setDays(Number(event.target.value)); setOffset(0); }}>
            <option value={7}>7 дней</option><option value={30}>30 дней</option>
          </select></label>}
          {view === "summary" && canEdit && <div className="workspace-management-actions">
            <button onClick={() => onManage("city")}>Новый город</button>
            {selectedCity && <button onClick={() => onManage("sprint", selectedCity)}>Новый спринт</button>}
            {(selectedCity || isOwner) && <button onClick={() => onManage("lifecycle", selectedCity)}>Статус {selectedCity ? "города" : "страны"}</button>}
          </div>}
        </div>
        {current?.failed ? <p role="alert">Не удалось загрузить задачи. <button onClick={() => setRetry(value => value + 1)}>Повторить</button></p>
          : !current?.data ? <p role="status">Загружаем задачи…</p>
          : view === "board" ? <div className="workspace-board">
            {BOARD_LANES.filter(lane => lane !== "CARRIED" || Boolean(current.data?.lanes?.CARRIED)).map(lane =>
              <BoardColumn key={`${reportKey}:${lane}`} lane={lane} initial={groups.get(lane) ?? []} total={current.data!.lanes?.[lane] ?? 0} query={query} onTask={onTask} />
            )}
          </div> : <Dashboard data={current.data} days={days} offset={offset} onOffset={setOffset} onTask={onTask} />}
      </>}
    </div>
  </section>;
}

function Dashboard({ data, days, offset, onOffset, onTask }: {
  data: CityReport; days: number; offset: number; onOffset: (offset: number) => void; onTask: (id: string) => void;
}) {
  const counts = data.counts;
  return <>
    <dl className="workspace-metrics">
      {([["В работе", counts.working], ["На приёмке", counts.testing], ["Требуют внимания", counts.attention], [`Готово за ${days} дн.`, counts.completedPeriod]] as const).map(([label, count]) =>
        <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
    </dl>
    <section className="workspace-summary-section">
      <h2>Нагрузка команды</h2>
      {data.workload?.length ? <div className="workspace-table" tabIndex={0} role="region" aria-label="Нагрузка по исполнителям">
        <table><thead><tr><th scope="col">Участник</th><th scope="col">В работе</th><th scope="col">Приёмка</th><th scope="col">Открыто, SP</th><th scope="col">Внимание</th></tr></thead>
          <tbody>{data.workload.map(member => <tr key={member.userId ?? "unassigned"}><th scope="row">{member.name ?? "Без исполнителя"}</th>
            <td>{member.working}</td><td>{member.testing}</td><td>{member.openSp}</td><td>{member.attention}</td></tr>)}</tbody>
        </table>
      </div> : <p>Пока нет задач для расчёта нагрузки.</p>}
    </section>
    <section className="workspace-summary-section">
      <h2>Требуют внимания</h2>
      {data.items.length ? <div className="workspace-attention-list">{data.items.map(task => <TaskTile key={task.id} task={task} onTask={onTask} />)}</div> : <p>В выбранном разделе таких задач нет.</p>}
      {(offset > 0 || data.nextOffset !== null) && <nav aria-label="Страницы задач">
        <button disabled={offset === 0} onClick={() => onOffset(Math.max(0, offset - 50))}>Назад</button>
        <button disabled={data.nextOffset === null} onClick={() => onOffset(data.nextOffset ?? 0)}>Далее</button>
      </nav>}
    </section>
  </>;
}
