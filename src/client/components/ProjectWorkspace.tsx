import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ArchiveRecordDto, BootstrapDto, PlanCityDto, PlanDistrictDto } from "../../shared/contracts";
import { ATTENTION_REASONS, BOARD_LANES, BOARD_PAGE_SIZE, REPORT_PAGE_SIZE, attentionReasonLabel, boardLaneLabel, taskAttention, taskBoardLane, type AttentionReason, type BoardLane, type CityReport, type ReportTask } from "../../shared/city-report";
import { projectStatusLabel } from "../../shared/project-lifecycle";
import { api } from "../api";
import { readPlanCities, readPlanDistricts } from "../plan-reads";
import { Button } from "./ui";

type View = "board" | "summary";
export type WorkspaceSelection = { cityId: string; districtId: string };

function TaskTile({ task, onTask, lane }: { task: ReportTask; onTask: (id: string) => void; lane?: BoardLane }) {
  const reasons = taskAttention(task).filter(reason => reason !== "Нет исполнителя" && (lane !== "TESTING" || reason !== "На приёмке"));
  return <button className="workspace-task" type="button" onClick={() => onTask(task.id)}>
    <small>#{task.taskNumber} <span>{task.progress}%</span></small>
    <strong>{task.title}</strong>
    <small>{task.assignee ?? "Без исполнителя"} · {task.cityName}</small>
    {reasons.length > 0 && <span className="workspace-attention">{reasons.join(" · ")}</span>}
  </button>;
}

function WorkspaceError({ children, retry }: { children: string; retry: () => void }) {
  return <div className="workspace-error" role="alert"><span>{children}</span><Button onClick={retry}>Повторить</Button></div>;
}

function BoardColumn({ lane, initial, total, query, onTask }: {
  lane: BoardLane; initial: ReportTask[]; total: number; query: string; onTask: (id: string) => void;
}) {
  const [page, setPage] = useState({ items: initial, total, offset: 0, nextOffset: initial.length < total ? initial.length : null });
  const [failedOffset, setFailedOffset] = useState<number>();
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function load(offset: number) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setFailedOffset(undefined);
    const read = (offset: number) => api<CityReport>(`/api/city-report?${query}&lane=${lane}&offset=${offset}&limit=${BOARD_PAGE_SIZE}`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]),
    });
    try {
      let result = await read(offset);
      if (offset > 0 && result.items.length === 0 && result.total > 0) {
        offset = Math.floor((result.total - 1) / BOARD_PAGE_SIZE) * BOARD_PAGE_SIZE;
        result = await read(offset);
      }
      if (!controller.signal.aborted) setPage({ items: result.items, total: result.total, offset: result.total ? offset : 0, nextOffset: result.nextOffset });
    } catch { if (!controller.signal.aborted) setFailedOffset(offset); }
    finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const pages = Math.ceil(page.total / BOARD_PAGE_SIZE);
  return <section className="workspace-lane" aria-label={boardLaneLabel[lane]} data-lane={lane} aria-busy={busy}>
    <h2>{boardLaneLabel[lane]} <span>{page.total}</span></h2>
    {pages > 1 && <div className="workspace-lane-page" aria-live="polite">{Math.floor(page.offset / BOARD_PAGE_SIZE) + 1} / {pages}</div>}
    {page.items.map(task => <TaskTile key={task.id} task={task} onTask={onTask} lane={lane} />)}
    {page.items.length === 0 && <p>Нет задач</p>}
    {failedOffset !== undefined && <WorkspaceError retry={() => void load(failedOffset)}>Не удалось загрузить страницу.</WorkspaceError>}
    {(page.offset > 0 || page.nextOffset !== null) && <div className="workspace-lane-actions">
      {page.offset > 0 && <Button disabled={busy} onClick={() => void load(Math.max(0, page.offset - BOARD_PAGE_SIZE))}>Назад</Button>}
      {page.nextOffset !== null && <Button disabled={busy} onClick={() => void load(page.nextOffset!)}>{busy ? "Загрузка…" : "Ещё задачи"}</Button>}
    </div>}
  </section>;
}

function BoardViewport({ children }: { children: React.ReactNode }) {
  const drag = useRef<{ pointerId: number; x: number; scroll: number; moved: boolean }>(undefined);
  const suppressClick = useRef(false);
  const stop = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    delete event.currentTarget.dataset.panning;
    drag.current = undefined;
  };
  return <div className="workspace-board" role="region" aria-label="Колонки по статусам" tabIndex={0}
    onKeyDown={event => {
      if (event.target !== event.currentTarget || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      event.currentTarget.scrollBy({ left: (event.key === "ArrowLeft" ? -1 : 1) * event.currentTarget.clientWidth * .75 });
    }}
    onPointerDown={event => {
      suppressClick.current = false;
      const area = event.currentTarget;
      if (event.pointerType === "mouse" && event.button === 0 && area.scrollWidth > area.clientWidth) {
        drag.current = { pointerId: event.pointerId, x: event.clientX, scroll: area.scrollLeft, moved: false };
      }
    }}
    onPointerMove={event => {
      const motion = drag.current;
      const area = event.currentTarget;
      if (!motion || motion.pointerId !== event.pointerId || !(event.buttons & 1)) return;
      const distance = event.clientX - motion.x;
      if (!motion.moved) {
        if (Math.abs(distance) < 6) return;
        motion.moved = suppressClick.current = true;
        area.dataset.panning = "true";
        area.setPointerCapture(event.pointerId);
        window.getSelection()?.removeAllRanges();
      }
      area.scrollLeft = motion.scroll - distance;
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
    onPointerLeave={event => { if (!drag.current?.moved) stop(event); }}
    onClickCapture={event => {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }}>
    {children}
  </div>;
}

export function ProjectWorkspace({ bootstrap, view, selection, onSelectionChange, revision, onTask, onArchive, onManage }: {
  bootstrap: BootstrapDto;
  view: View;
  selection: WorkspaceSelection;
  onSelectionChange: (selection: WorkspaceSelection) => void;
  revision: number;
  onTask: (id: string) => void;
  onArchive: (id: string) => void;
  onManage: (action: "country" | "city" | "sprint" | "lifecycle" | "delete", city?: PlanCityDto) => void;
}) {
  const countryId = bootstrap.country.id;
  const [cities, setCities] = useState<PlanCityDto[]>([]);
  const { cityId, districtId } = selection;
  const [districts, setDistricts] = useState<PlanDistrictDto[]>([]);
  const [archiveRead, setArchiveRead] = useState<{ items?: ArchiveRecordDto[]; failed?: boolean }>({});
  const [archiveRetry, setArchiveRetry] = useState(0);
  const [section, setSection] = useState<"report" | "archive">("report");
  const [days, setDays] = useState(7);
  const [offset, setOffset] = useState(0);
  const [reason, setReason] = useState<AttentionReason>();
  const [retry, setRetry] = useState(0);
  const [scopeError, setScopeError] = useState(false);
  const [report, setReport] = useState<{ key: string; scope: string; data?: CityReport; failed?: boolean }>();
  const selectedCity = cities.find(city => city.id === cityId);
  const records = archiveRead.items;
  const selectScope = (next: WorkspaceSelection) => {
    if (next.cityId !== cityId) setDistricts([]);
    setOffset(0);
    onSelectionChange(next);
  };

  const acceptCities = useEffectEvent((items: PlanCityDto[]) => {
    setCities(items);
    if (cityId && !items.some(city => city.id === cityId)) selectScope({ cityId: "", districtId: "" });
  });
  const acceptDistricts = useEffectEvent((items: PlanDistrictDto[]) => {
    setDistricts(items);
    if (districtId && !items.some(item => item.id === districtId)) selectScope({ cityId, districtId: "" });
  });

  useEffect(() => {
    const controller = new AbortController();
    setScopeError(false);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    void readPlanCities(countryId, signal)
      .then(items => { if (!controller.signal.aborted) acceptCities(items); })
      .catch(() => { if (!controller.signal.aborted) setScopeError(true); });
    return () => controller.abort();
  }, [countryId, revision, retry]);

  useEffect(() => {
    if (!cityId) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    void readPlanDistricts(countryId, cityId, signal)
      .then(items => { if (!controller.signal.aborted) acceptDistricts(items); })
      .catch(() => { if (!controller.signal.aborted) setScopeError(true); });
    return () => controller.abort();
  }, [countryId, cityId, revision, retry]);

  const archive = view === "summary" && section === "archive";
  const params = new URLSearchParams({ countryId, mode: view === "board" ? "board" : "dashboard" });
  if (cityId) params.set("cityId", cityId);
  if (cityId && districtId) params.set("districtId", districtId);
  if (view === "summary") {
    params.set("attention", "true");
    if (reason) params.set("reason", reason);
    params.set("days", String(days));
    params.set("offset", String(offset));
  }
  const query = params.toString();
  const reportKey = `${query}:${revision}:${retry}`;
  const reportScope = `${view}:${countryId}:${cityId}:${districtId}:${days}`;
  useEffect(() => {
    if (archive) return;
    const controller = new AbortController();
    void api<CityReport>(`/api/city-report?${query}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) })
      .then(data => {
        if (controller.signal.aborted) return;
        if (view === "summary" && offset > 0 && offset >= data.total) {
          setOffset(Math.floor(Math.max(0, data.total - 1) / REPORT_PAGE_SIZE) * REPORT_PAGE_SIZE);
          return;
        }
        setReport({ key: reportKey, scope: reportScope, data });
      })
      .catch(() => { if (!controller.signal.aborted) setReport(previous => ({
        key: reportKey, scope: reportScope, failed: true, data: previous?.scope === reportScope ? previous.data : undefined,
      })); });
    return () => controller.abort();
  }, [archive, query, reportKey, reportScope, view, offset]);

  useEffect(() => {
    if (!archive) return;
    const controller = new AbortController();
    setArchiveRead({});
    void api<ArchiveRecordDto[]>(`/api/archive/records?countryId=${countryId}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) })
      .then(items => { if (!controller.signal.aborted) setArchiveRead({ items }); })
      .catch(() => { if (!controller.signal.aborted) setArchiveRead({ failed: true }); });
    return () => controller.abort();
  }, [archive, countryId, revision, archiveRetry]);

  const current = report?.key === reportKey ? report : undefined;
  const dashboardData = view === "summary" && report?.scope === reportScope ? report.data : undefined;
  const inactiveCountries = bootstrap.countries.filter(country => country.status && country.status !== "ACTIVE");
  const inactiveCities = cities.filter(city => city.status !== "ACTIVE");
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
          {bootstrap.country.status && <p>{projectStatusLabel[bootstrap.country.status]}</p>}
        </div>
        {view === "summary" && <nav aria-label="Раздел сводки">
          <Button aria-pressed={!archive} onClick={() => setSection("report")}>Обзор</Button>
          <Button aria-pressed={archive} onClick={() => setSection("archive")}>Архив</Button>
        </nav>}
      </header>
      {scopeError && <WorkspaceError retry={() => setRetry(value => value + 1)}>Не удалось загрузить города или спринты.</WorkspaceError>}
      {archive ? <>
        <section className="workspace-summary-section">
          <h2>Страны и города</h2>
          {inactiveCountries.length === 0 && inactiveCities.length === 0 && <p>Архивных и закрытых проектов пока нет.</p>}
          {inactiveCountries.map(country =>
            <article key={country.id}><strong>{country.name}</strong> · {projectStatusLabel[country.status!]}{country.lifecycleComment && <p>{country.lifecycleComment}</p>}</article>
          )}
          {inactiveCities.map(city => <article key={city.id}>
            <strong>{city.name}</strong> · {projectStatusLabel[city.status]}
            {city.lifecycleComment && <p>{city.lifecycleComment}</p>}
            {canEdit && <Button onClick={() => onManage("lifecycle", city)}>Изменить статус</Button>}
          </article>)}
        </section>
        <section className="workspace-summary-section">
          <h2>Записи проекта</h2>
          {archiveRead.failed ? <WorkspaceError retry={() => setArchiveRetry(value => value + 1)}>Не удалось загрузить записи проекта.</WorkspaceError>
            : !records ? <p role="status">Загружаем записи…</p> : records.length === 0 ? <p>Архив пока пуст.</p> :
            <ul>{records.map(record => <li key={record.id}><Button variant="quiet" onClick={() => onArchive(record.id)}>{record.title}</Button></li>)}</ul>}
        </section>
      </> : <>
        <div className="workspace-filters">
          <label>Город<select value={cityId} onChange={event => selectScope({ cityId: event.target.value, districtId: "" })}>
            <option value="">Вся страна</option>
            {cities.map(city => <option key={city.id} value={city.id}>{city.name}{city.status !== "ACTIVE" && ` · ${projectStatusLabel[city.status]}`}</option>)}
          </select></label>
          {cityId && <label>Спринт<select value={districtId} onChange={event => selectScope({ cityId, districtId: event.target.value })}>
            <option value="">Все спринты</option>
            {districts.map(item => <option key={item.id} value={item.id}>{item.name}{item.status === "ACTIVE" && " · активный"}</option>)}
          </select></label>}
          {view === "summary" && <label>Завершение за<select value={days} onChange={event => { setDays(Number(event.target.value)); setOffset(0); }}>
            <option value={7}>7 дней</option><option value={30}>30 дней</option>
          </select></label>}
          {view === "summary" && canEdit && <div className="workspace-management-actions">
            <Button onClick={() => onManage("city")}>Новый город</Button>
            {selectedCity && <Button onClick={() => onManage("sprint", selectedCity)}>Новый спринт</Button>}
            {(selectedCity || isOwner) && <Button onClick={() => onManage("lifecycle", selectedCity)}>Статус {selectedCity ? "города" : "страны"}</Button>}
          </div>}
        </div>
        {dashboardData ? <Dashboard data={dashboardData} days={days} offset={offset} onOffset={setOffset} onTask={onTask}
          pending={!current} failed={current?.failed} retry={() => setRetry(value => value + 1)}
          reason={reason} onReason={next => { setReason(next); setOffset(0); }} />
          : current?.failed ? <WorkspaceError retry={() => setRetry(value => value + 1)}>Не удалось загрузить задачи.</WorkspaceError>
          : !current?.data ? <p role="status">Загружаем задачи…</p>
          : current.data.items.length ? <BoardViewport>
            {BOARD_LANES.filter(lane => lane !== "CARRIED" || Boolean(current.data?.lanes?.CARRIED)).map(lane =>
              <BoardColumn key={`${reportKey}:${lane}`} lane={lane} initial={groups.get(lane) ?? []} total={current.data!.lanes?.[lane] ?? 0} query={query} onTask={onTask} />
            )}
          </BoardViewport> : <p>В выбранном разделе нет задач.</p>}
      </>}
    </div>
  </section>;
}

function Dashboard({ data, days, offset, onOffset, onTask, reason, onReason, pending, failed, retry }: {
  data: CityReport; days: number; offset: number; onOffset: (offset: number) => void; onTask: (id: string) => void;
  reason?: AttentionReason; onReason: (reason?: AttentionReason) => void;
  pending: boolean; failed?: boolean; retry: () => void;
}) {
  const { counts, attentionBreakdown } = data;
  const total = counts.planned + counts.working + counts.completed;
  const finished = total ? `${Math.round(100 * counts.completed / total)}%` : "—";
  return <>
    <dl className="workspace-metrics">
      {([["В плане", counts.planned], ["В работе", counts.working], ["На приёмке", counts.testing], ["Требуют внимания", counts.attention], [`Готово за ${days} дн.`, counts.completedPeriod], ["Доля завершённых", finished]] as const).map(([label, count]) =>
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
      {attentionBreakdown && <nav className="workspace-attention-filters" aria-label="Причина внимания">
        <Button aria-pressed={!reason} onClick={() => onReason()}>Все · {counts.attention}</Button>
        {ATTENTION_REASONS.map(key => <Button key={key} aria-pressed={reason === key} onClick={() => onReason(key)}>
          {attentionReasonLabel[key]} · {attentionBreakdown[key]}
        </Button>)}
      </nav>}
      {failed ? <WorkspaceError retry={retry}>Не удалось загрузить задачи.</WorkspaceError>
        : pending ? <p role="status">Загружаем задачи…</p>
        : data.items.length ? <div className="workspace-attention-list">{data.items.map(task => <TaskTile key={task.id} task={task} onTask={onTask} />)}</div> : <p>В выбранном разделе таких задач нет.</p>}
      {(offset > 0 || data.nextOffset !== null) && <nav aria-label="Страницы задач">
        <Button disabled={pending || failed || offset === 0} onClick={() => onOffset(Math.max(0, offset - REPORT_PAGE_SIZE))}>Назад</Button>
        <Button disabled={pending || failed || data.nextOffset === null} onClick={() => onOffset(data.nextOffset ?? 0)}>Далее</Button>
      </nav>}
    </section>
  </>;
}
