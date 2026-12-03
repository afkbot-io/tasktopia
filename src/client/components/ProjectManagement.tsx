import { useRef, useState, type FormEvent } from "react";
import type { BootstrapDto, CityDto, CountryDto } from "../../shared/contracts";
import { PROJECT_COMMENT_MAX, PROJECT_NAME_MAX, PROJECT_NAME_MIN, PROJECT_STATUSES, projectStatusLabel, type ProjectStatus } from "../../shared/project-lifecycle";
import { api } from "../api";
import { selectCountrySession } from "../country-selection";
import { useDialogFocus } from "../use-dialog-focus";
import { Button, Field } from "./ui";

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
  const [fieldError, setFieldError] = useState<"name" | "comment">();
  const formId = "workspace-management-title";
  const panel = useRef<HTMLElement>(null);
  const request = useRef<{ payload: string; key: string } | undefined>(undefined);
  useDialogFocus(panel, { onClose: busy ? undefined : onClose });
  const countryPath = `/api/countries/${bootstrap.country.id}`;
  const create = action === "country" || action === "city" || action === "sprint";
  const title = { country: "Новая страна", city: "Новый город", sprint: "Новый спринт", lifecycle: `Статус · ${project.name}`, delete: `Удалить страну «${project.name}»` }[action];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setFieldError(undefined);
    const trimmedName = name.trim();
    const trimmedComment = comment.trim();
    if (create && trimmedName.length < PROJECT_NAME_MIN) {
      setFieldError("name");
      panel.current?.querySelector<HTMLElement>("[name=name]")?.focus();
      return;
    }
    if (action === "lifecycle" && status === "COMPLETED" && !trimmedComment) {
      setFieldError("comment");
      panel.current?.querySelector<HTMLElement>("[name=comment]")?.focus();
      return;
    }
    if (action === "delete" && name !== project.name) return;
    if (action === "sprint" && !city) { setError("Выберите город для спринта."); return; }
    const payload = JSON.stringify(create ? { name: trimmedName, due, activate } : { status, comment: trimmedComment });
    if (request.current?.payload !== payload) request.current = { payload, key: crypto.randomUUID() };
    const idempotencyKey = request.current.key;
    setBusy(true);
    setError("");
    try {
      if (action === "country") {
        const created = await api<CountryDto>("/api/countries", { method: "POST", json: { name: trimmedName, idempotencyKey } });
        onBootstrap(await selectCountrySession(created.id));
      } else if (action === "city") {
        await api(`${countryPath}/cities`, { method: "POST", json: { name: trimmedName, idempotencyKey } });
        onChanged();
      } else if (action === "sprint" && city) {
        const deadline = due ? new Date(`${due}T23:59:59.999`).toISOString() : undefined;
        await api(`${countryPath}/cities/${city.id}/sprints`, { method: "POST", json: { name: trimmedName, activate, deadline, idempotencyKey } });
        onChanged();
      } else if (action === "delete") {
        const result = await api<{activeCountryId: string}>(countryPath, { method: "DELETE", json: { confirmName: name } });
        onBootstrap(await selectCountrySession(result.activeCountryId));
      } else {
        const path = city ? `${countryPath}/cities/${city.id}` : countryPath;
        await api(`${path}/lifecycle`, { method: "PATCH", json: { status, comment: trimmedComment, idempotencyKey } });
        onChanged();
      }
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить изменения");
    } finally { setBusy(false); }
  }

  return <div className="modal-backdrop">
    <section ref={panel} className="workspace-management" role="dialog" aria-modal="true" aria-labelledby={formId}>
      <h2 id={formId}>{title}</h2>
      <form onSubmit={submit} aria-busy={busy}>
        {create && <Field label="Название" name="name" autoComplete="off" required minLength={PROJECT_NAME_MIN} maxLength={PROJECT_NAME_MAX}
          error={fieldError === "name" ? `Введите не менее ${PROJECT_NAME_MIN} символов.` : undefined} value={name} onChange={event => { setName(event.target.value); setFieldError(undefined); }} />}
        {action === "sprint" && <>
          <Field label="Последний день" name="deadline" type="date" value={due} onChange={event => setDue(event.target.value)} />
          <label className="workspace-checkbox"><input type="checkbox" checked={activate} onChange={event => setActivate(event.target.checked)} /> Сделать активным</label>
        </>}
        {action === "delete" && <>
          <p>Города, задачи и история этой страны будут удалены безвозвратно.</p>
          <Field label={`Введите «${project.name}»`} autoComplete="off" required value={name} onChange={event => setName(event.target.value)} />
        </>}
        {action === "lifecycle" && <>
          <label>Статус<select value={status} onChange={event => { setStatus(event.target.value as ProjectStatus); setFieldError(undefined); }}>
            {PROJECT_STATUSES.map(value => <option key={value} value={value}>{projectStatusLabel[value]}</option>)}
          </select></label>
          <label>{status === "COMPLETED" ? "Итог работы" : "Комментарий"}
            <textarea name="comment" required={status === "COMPLETED"} maxLength={PROJECT_COMMENT_MAX} value={comment}
              aria-invalid={fieldError === "comment" || undefined} aria-describedby={fieldError === "comment" ? "project-comment-error" : undefined}
              onChange={event => { setComment(event.target.value); setFieldError(undefined); }} />
            {fieldError === "comment" && <small id="project-comment-error" role="alert">Укажите итог работы.</small>}
          </label>
        </>}
        {error && <p role="alert">{error}</p>}
        <div className="workspace-form-actions">
          <Button disabled={busy} onClick={onClose}>Отмена</Button>
          <Button type="submit" variant={action === "delete" ? "danger" : "primary"} disabled={busy || (action === "delete" && name !== project.name)}>
            {busy ? "Сохраняем…" : action === "delete" ? "Удалить страну" : create ? "Создать" : "Сохранить"}
          </Button>
        </div>
      </form>
    </section>
  </div>;
}
