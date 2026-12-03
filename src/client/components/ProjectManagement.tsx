import { useRef, useState, type FormEvent } from "react";
import type { BootstrapDto, CityDto, CountryDto } from "../../shared/contracts";
import { PROJECT_STATUSES, projectStatusLabel, type ProjectStatus } from "../../shared/project-lifecycle";
import { api } from "../api";
import { selectCountrySession } from "../country-selection";
import { useDialogFocus } from "../use-dialog-focus";

export function ProjectManagement({ bootstrap, city, action, onClose, onChanged, onBootstrap }: {
  bootstrap: BootstrapDto;
  city?: CityDto;
  action: "country" | "city" | "sprint" | "lifecycle" | "delete";
  onClose: () => void;
  onChanged: () => void;
  onBootstrap: (next: BootstrapDto) => void;
}) {
  const project = city ?? bootstrap.country;
  const [name, setName] = useState("");
  const [due, setDue] = useState("");
  const [activate, setActivate] = useState(false);
  const [status, setStatus] = useState<ProjectStatus>(project.status ?? "ACTIVE");
  const [comment, setComment] = useState(project.lifecycleComment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLElement>(null);
  const request = useRef<{ payload: string; key: string } | undefined>(undefined);
  useDialogFocus(panel, { onClose });
  const countryPath = `/api/countries/${bootstrap.country.id}`;
  const create = action === "country" || action === "city" || action === "sprint";
  const title = { country: "Новая страна", city: "Новый город", sprint: "Новый спринт", lifecycle: `Статус · ${project.name}`, delete: `Удалить страну «${project.name}»` }[action];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const payload = JSON.stringify(create ? { name: name.trim(), due, activate } : { status, comment: comment.trim() });
    if (request.current?.payload !== payload) request.current = { payload, key: crypto.randomUUID() };
    const idempotencyKey = request.current.key;
    setBusy(true);
    setError("");
    try {
      if (action === "country") {
        const created = await api<CountryDto>("/api/countries", { method: "POST", json: { name, idempotencyKey } });
        onBootstrap(await selectCountrySession(created.id));
      } else if (action === "city") {
        await api(`${countryPath}/cities`, { method: "POST", json: { name, idempotencyKey } });
        onChanged();
      } else if (action === "sprint" && city) {
        const deadline = due ? new Date(`${due}T23:59:59.999`).toISOString() : undefined;
        await api(`${countryPath}/cities/${city.id}/sprints`, { method: "POST", json: { name, activate, deadline, idempotencyKey } });
        onChanged();
      } else if (action === "delete") {
        const result = await api<{activeCountryId: string}>(countryPath, { method: "DELETE", json: { confirmName: name } });
        onBootstrap(await selectCountrySession(result.activeCountryId));
      } else {
        const path = city ? `${countryPath}/cities/${city.id}` : countryPath;
        await api(`${path}/lifecycle`, { method: "PATCH", json: { status, comment, idempotencyKey } });
        onChanged();
      }
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить изменения");
    } finally { setBusy(false); }
  }

  return <div className="modal-backdrop">
    <section ref={panel} className="workspace-management" role="dialog" aria-modal="true" aria-labelledby="workspace-management-title">
      <h2 id="workspace-management-title">{title}</h2>
      <form onSubmit={submit}>
        {create && <label>Название<input autoFocus required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>}
        {action === "sprint" && <>
          <label>Последний день<input type="date" value={due} onChange={event => setDue(event.target.value)} /></label>
          <label className="workspace-checkbox"><input type="checkbox" checked={activate} onChange={event => setActivate(event.target.checked)} /> Сделать активным</label>
        </>}
        {action === "delete" && <>
          <p>Города, задачи и история этой страны будут удалены безвозвратно.</p>
          <label>Введите «{project.name}»<input autoFocus required value={name} onChange={event => setName(event.target.value)} /></label>
        </>}
        {action === "lifecycle" && <>
          <label>Статус<select value={status} onChange={event => setStatus(event.target.value as ProjectStatus)}>
            {PROJECT_STATUSES.map(value => <option key={value} value={value}>{projectStatusLabel[value]}</option>)}
          </select></label>
          <label>{status === "COMPLETED" ? "Итог работы" : "Комментарий"}
            <textarea required={status === "COMPLETED"} maxLength={4000} value={comment} onChange={event => setComment(event.target.value)} />
          </label>
        </>}
        {error && <p role="alert">{error}</p>}
        <div className="workspace-form-actions">
          <button type="button" disabled={busy} onClick={onClose}>Отмена</button>
          <button className="primary-button" disabled={busy || (action === "delete" && name !== project.name)}>
            {busy ? "Сохраняем…" : action === "delete" ? "Удалить страну" : create ? "Создать" : "Сохранить"}
          </button>
        </div>
      </form>
    </section>
  </div>;
}
