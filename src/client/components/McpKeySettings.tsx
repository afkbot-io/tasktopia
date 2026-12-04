import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { MCP_READ_SCOPES, mcpScopesForRole, type BootstrapDto, type McpScope, type McpTokenDto } from "../../shared/contracts";
import { api, ApiError } from "../api";

const scopeLabels: Record<McpScope, string> = {
  "country:read": "Читать страны, города и спринты",
  "tasks:read": "Читать задачи и выгружать Markdown",
  "tasks:create": "Добавлять задачи",
  "comments:write": "Добавлять комментарии",
  "tasks:write": "Создавать, изменять и удалять задачи",
  "districts:write": "Управлять спринтами",
  "cities:write": "Управлять городами и архивом",
  "country:write": "Управлять странами",
};

const presets = {
  read: { label: "Только чтение", hint: "Задачи, комментарии, документы и Markdown.", scopes: MCP_READ_SCOPES },
  add: { label: "Добавление", hint: "Чтение, новые задачи и комментарии.", scopes: [...MCP_READ_SCOPES, "tasks:create", "comments:write"] },
  manage: { label: "Управление задачами", hint: "Чтение, создание, изменение и удаление задач, комментарии.", scopes: [...MCP_READ_SCOPES, "tasks:write", "comments:write"] },
} satisfies Record<string, { label: string; hint: string; scopes: readonly McpScope[] }>;

type Preset = keyof typeof presets | "custom";
type Secret = { id: string; token: string };
type KeyAction = { kind: "rotate" | "delete"; token: McpTokenDto; trigger: HTMLButtonElement };
type CopyTarget = "endpoint" | "guide" | "skill" | "secret";
type ConfirmProps = { action: KeyAction; pending: boolean; cancel: () => void; submit: () => void };

function ConfirmKeyAction({ action, pending, cancel, submit }: ConfirmProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancelRef.current?.focus(); }, []);
  const rotate = action.kind === "rotate";
  return <div className="token-confirm" role="group" aria-label="Подтверждение" aria-busy={pending || undefined}
    onKeyDownCapture={event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (!pending) cancel();
    }}>
    <p>{rotate ? "Старый секрет перестанет работать. Замените его в подключённом клиенте." : "Клиенты с этим ключом потеряют доступ."}</p>
    <div className="token-actions">
      <button ref={cancelRef} type="button" disabled={pending} onClick={cancel}>Отмена</button>
      <button type="button" className={rotate ? undefined : "token-danger"} disabled={pending} onClick={submit}>
        {pending ? "Подождите…" : rotate ? "Подтвердить перевыпуск" : "Подтвердить удаление"}
      </button>
    </div>
  </div>;
}

function tokenAccessLabel(token: McpTokenDto) {
  return Object.values(presets).find(preset => preset.scopes.length === token.scopes.length
    && preset.scopes.every(scope => token.scopes.includes(scope)))?.label ?? "Свои разрешения";
}

export function McpKeySettings({ bootstrap, visible }: { bootstrap: BootstrapDto; visible: boolean }) {
  const [tokens, setTokens] = useState<McpTokenDto[] | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [name, setName] = useState("");
  const [countryId, setCountryId] = useState(bootstrap.country.id);
  const [preset, setPreset] = useState<Preset>("read");
  const [customScopes, setCustomScopes] = useState<McpScope[]>([...MCP_READ_SCOPES]);
  const [expiresInDays, setExpiresInDays] = useState(90);
  const [pending, setPending] = useState<"create" | "rotate" | "delete" | null>(null);
  const [confirm, setConfirm] = useState<KeyAction | null>(null);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [error, setError] = useState("");
  const [copyError, setCopyError] = useState<CopyTarget | null>(null);
  const [loadError, setLoadError] = useState(false);
  const secretRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const newKeyRef = useRef<HTMLButtonElement>(null);
  const listSequence = useRef(0);
  const restoreNewKeyFocus = useRef(false);

  const selectedCountry = bootstrap.countries.find(country => country.id === countryId);
  const countryUnavailable = Boolean(countryId && !selectedCountry);
  const allowed = mcpScopesForRole(selectedCountry?.role ?? bootstrap.countryRole);
  const availablePresets = Object.entries(presets).filter(([, value]) => value.scopes.every(scope => allowed.includes(scope)));
  const selectedPreset = preset === "custom" || availablePresets.some(([id]) => id === preset) ? preset : "read";
  const scopes = (selectedPreset === "custom" ? customScopes : presets[selectedPreset].scopes).filter(scope => allowed.includes(scope));
  const active = tokens?.filter(token => !token.expired) ?? [];
  const expired = tokens?.filter(token => token.expired) ?? [];
  const endpoint = `${location.origin}/mcp`;
  const aiGuide = `${location.origin}/ai.md`;
  const skill = `${location.origin}/skills/tasktopia-progress/SKILL.md`;

  const load = useCallback(async (signal?: AbortSignal) => {
    const sequence = ++listSequence.current;
    setLoadError(false);
    try {
      const current = await api<McpTokenDto[]>("/api/tokens", { signal });
      if (sequence === listSequence.current && !signal?.aborted) setTokens(current.filter(token => !token.revokedAt));
    } catch {
      if (sequence === listSequence.current && !signal?.aborted) setLoadError(true);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [visible, load]);
  useEffect(() => { if (visible && secret) secretRef.current?.focus(); }, [visible, secret]);
  useEffect(() => { if (visible && formOpen) nameRef.current?.focus(); }, [visible, formOpen]);
  useEffect(() => {
    if (pending !== null || !visible || !restoreNewKeyFocus.current) return;
    restoreNewKeyFocus.current = false;
    newKeyRef.current?.focus();
  }, [pending, visible, formOpen]);

  function closeForm() {
    setFormOpen(false);
    setFormError("");
    setName("");
    setCountryId(bootstrap.country.id);
    setPreset("read");
    setCustomScopes([...MCP_READ_SCOPES]);
    setExpiresInDays(90);
  }

  function cancelAction(action: KeyAction) {
    setConfirm(null);
    setError("");
    requestAnimationFrame(() => action.trigger.focus());
  }

  async function copy(value: string, target: CopyTarget) {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(target);
    } catch {
      setCopied(null);
      setCopyError(target);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("create");
    setFormError("");
    setError("");
    setCopyError(null);
    try {
      setSecret(await api<Secret>("/api/tokens", {
        method: "POST",
        json: { name: name.trim(), scopes, expiresInDays, ...(countryId ? { countryId } : {}) },
      }));
      closeForm();
      setCopied(null);
      await load();
    } catch (reason) {
      setFormError(reason instanceof ApiError ? reason.message : "Связь прервалась. Проверьте список ключей перед повторным выпуском.");
      await load();
    } finally { setPending(null); }
  }

  async function applyAction(action: KeyAction) {
    setPending(action.kind);
    setError("");
    try {
      const url = `/api/tokens/${action.token.id}`;
      if (action.kind === "rotate") {
        setSecret(await api<Secret>(`${url}/rotate`, { method: "POST" }));
        setCopied(null);
        setCopyError(null);
      } else {
        await api(url, { method: "DELETE" });
        setSecret(current => current?.id === action.token.id ? null : current);
        restoreNewKeyFocus.current = true;
      }
      setTokens(current => current?.filter(token => token.id !== action.token.id) ?? current);
      setConfirm(null);
      await load();
    } catch (reason) {
      const message = action.kind === "rotate"
        ? "Не удалось подтвердить перевыпуск. Если ключ заменился, перевыпустите его ещё раз, чтобы получить секрет."
        : "Не удалось подтвердить удаление. Проверьте, остался ли ключ в списке.";
      setError(reason instanceof ApiError && reason.status < 500 ? reason.message
        : message);
      setConfirm(null);
      restoreNewKeyFocus.current = true;
      await load();
    } finally { setPending(null); }
  }

  function keyRow(token: McpTokenDto, isExpired: boolean) {
    const accessLabel = tokenAccessLabel(token);
    return <article key={token.id} aria-label={token.name}>
      <div>
        <strong>{token.name}</strong>
        <small>{accessLabel} · {token.countryId ? token.countryName ?? "Страна недоступна" : "Все доступные страны"}</small>
        <code translate="no">{token.prefix}…</code>
        <small>{token.expiresAt ? `${isExpired ? "Истёк" : "Действует до"} ${new Date(token.expiresAt).toLocaleDateString("ru-RU")}` : "Без срока"}</small>
        {token.lastUsedAt && <small>Использован {new Date(token.lastUsedAt).toLocaleDateString("ru-RU")}</small>}
        {accessLabel === "Свои разрешения" && <details className="token-scopes">
          <summary>Посмотреть права</summary>
          <ul>{token.scopes.map(scope => <li key={scope}>{scopeLabels[scope]}</li>)}</ul>
        </details>}
      </div>
      <div className="token-actions" hidden={confirm?.token.id === token.id}>
        <button type="button" disabled={pending !== null} onClick={event => setConfirm({ kind: "rotate", token, trigger: event.currentTarget })}>Перевыпустить</button>
        <button type="button" disabled={pending !== null} onClick={event => setConfirm({ kind: "delete", token, trigger: event.currentTarget })}>Удалить</button>
      </div>
      {confirm?.token.id === token.id && <ConfirmKeyAction action={confirm} pending={pending !== null}
        cancel={() => cancelAction(confirm)} submit={() => void applyAction(confirm)} />}
    </article>;
  }

  return <>
    <section className="settings-section" aria-labelledby="mcp-key-title">
      <div className="settings-section-heading token-heading">
        <h3 id="mcp-key-title">Ключи доступа MCP</h3>
        {!formOpen && <button ref={newKeyRef} type="button" className="primary-button" disabled={pending !== null}
          onClick={() => { setConfirm(null); setFormOpen(true); }}>Новый ключ</button>}
      </div>
      {error && <p className="form-error token-feedback" role="alert">{error}</p>}
      {visible && secret && <div className="token-secret" ref={secretRef} tabIndex={-1} aria-label="Новый секрет">
        <div role="status"><strong>Ключ готов</strong><span>Скопируйте секрет. Он показывается один раз.</span></div>
        <code translate="no">{secret.token}</code>
        {copyError === "secret" && <p className="form-error" role="alert">Выделите секрет и скопируйте вручную</p>}
        <div className="token-actions">
          <button type="button" className="primary-button" onClick={() => void copy(secret.token, "secret")}>{copied === "secret" ? "Ключ скопирован" : "Скопировать ключ"}</button>
          <button type="button" onClick={() => {
            setSecret(null);
            setCopyError(null);
            newKeyRef.current?.focus();
          }}>Скрыть секрет</button>
        </div>
      </div>}
      {formOpen && <form className="token-form" onSubmit={create} aria-busy={pending === "create" || undefined}>
        <label>Название ключа<input ref={nameRef} name="keyName" autoComplete="off" value={name}
          onChange={event => setName(event.target.value)} placeholder="Например, Коко…" minLength={2} maxLength={80} required /></label>
        <label>Срок действия<span className="token-select"><select name="expiresInDays" value={expiresInDays}
          onChange={event => setExpiresInDays(Number(event.target.value))}>
          <option value={30}>30 дней</option><option value={90}>90 дней</option><option value={365}>1 год</option>
        </select></span></label>
        <label>Страна<span className="token-select"><select name="countryId" value={countryId} onChange={event => {
          setCountryId(event.target.value);
          setPreset("read");
          setCustomScopes([...MCP_READ_SCOPES]);
        }}>
          {bootstrap.countries.map(country => <option key={country.id} value={country.id}>{country.name}</option>)}
          {countryUnavailable && <option value={countryId} disabled>Страна недоступна</option>}
          <option value="">Все доступные страны</option>
        </select></span></label>
        <label>Права<span className="token-select"><select name="permissions" value={selectedPreset} onChange={event => {
          const next = event.target.value as Preset;
          if (next === "custom" && selectedPreset !== "custom") setCustomScopes([...scopes]);
          setPreset(next);
        }} aria-describedby={selectedPreset === "custom" ? undefined : "mcp-key-preset-hint"}>
          {availablePresets.map(([id, value]) => <option key={id} value={id}>{value.label}</option>)}
          <option value="custom">Свои разрешения</option>
        </select></span></label>
        {selectedPreset === "custom"
          ? <fieldset><legend>Разрешения</legend>{allowed.map(scope => <label key={scope}>
            <input type="checkbox" name="scopes" value={scope} checked={scopes.includes(scope)} onChange={event => {
              const enabled = event.target.checked;
              setCustomScopes(current => enabled ? [...current, scope] : current.filter(value => value !== scope));
            }} />{scopeLabels[scope]}
          </label>)}</fieldset>
          : <p id="mcp-key-preset-hint" className="token-preset-hint">{presets[selectedPreset].hint}</p>}
        {formError && <p className="form-error token-form-error" role="alert">{formError}</p>}
        <div className="token-actions token-submit">
          <button className="primary-button" disabled={pending !== null || countryUnavailable || scopes.length === 0 || name.trim().length < 2}>{pending === "create" ? "Подождите…" : "Создать ключ"}</button>
          <button type="button" disabled={pending !== null} onClick={() => {
            restoreNewKeyFocus.current = true;
            closeForm();
          }}>Отмена</button>
        </div>
      </form>}
      {loadError && <div className="token-list"><p role="alert">Не удалось загрузить список ключей</p><button type="button" disabled={pending !== null} onClick={() => void load()}>Повторить</button></div>}
      {tokens === null && !loadError && <p className="token-empty" role="status">Загружаем ключи…</p>}
      {active.length > 0 && <div className="token-list" aria-label="Активные ключи">{active.map(token => keyRow(token, false))}</div>}
      {expired.length > 0 && <details className="token-expired"><summary>Истёкшие ключи ({expired.length})</summary>
        <div className="token-list">{expired.map(token => keyRow(token, true))}</div>
      </details>}
      {tokens?.length === 0 && <p className="token-empty" role="status">Ключей пока нет</p>}
    </section>

    <section className="settings-section" aria-labelledby="mcp-connect-title">
      <div className="settings-section-heading"><div><h3 id="mcp-connect-title">Подключите MCP-клиент</h3>
        <p>Выберите <strong>Streamable HTTP</strong> и передайте ключ в заголовке Authorization.</p>
      </div></div>
      <div className="endpoint-card">
        <div><span>URL подключения</span><code translate="no">{endpoint}</code></div>
        <button type="button" onClick={() => void copy(endpoint, "endpoint")}>{copied === "endpoint" ? "Скопировано" : "Копировать URL"}</button>
      </div>
      {copyError && copyError !== "secret" && <p className="form-error token-feedback" role="alert">Не удалось скопировать. Выделите адрес или откройте ссылку.</p>}
      <div className="mcp-guide-actions mcp-key-help">
        <a href={aiGuide} target="_blank" rel="noreferrer">Открыть ai.md</a>
        <button type="button" onClick={() => void copy(aiGuide, "guide")}>{copied === "guide" ? "Ссылка скопирована" : "Копировать ссылку"}</button>
        <a href={skill} target="_blank" rel="noreferrer">Открыть skill</a>
        <button type="button" onClick={() => void copy(skill, "skill")}>{copied === "skill" ? "Skill скопирован" : "Копировать skill"}</button>
      </div>
    </section>
  </>;
}
