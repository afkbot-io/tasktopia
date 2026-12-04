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
type KeyAction = { kind: "rotate" | "delete"; token: McpTokenDto };
type CopyTarget = "endpoint" | "guide" | "skill" | "secret";
type ConfirmProps = { action: KeyAction; pending: boolean; cancel: () => void; submit: () => void };

function ConfirmKeyAction({ action, pending, cancel, submit }: ConfirmProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancelRef.current?.focus(); }, []);
  const rotate = action.kind === "rotate";
  return <div className="token-confirm" role="group" aria-label="Подтверждение">
    <p>{rotate ? "Старый секрет перестанет работать. Замените его в подключённом клиенте." : "Клиенты с этим ключом потеряют доступ."}</p>
    <div className="token-actions">
      <button ref={cancelRef} type="button" disabled={pending} onClick={cancel}>Отмена</button>
      <button type="button" disabled={pending} onClick={submit}>{rotate ? "Подтвердить перевыпуск" : "Подтвердить удаление"}</button>
    </div>
  </div>;
}

function tokenAccessLabel(token: McpTokenDto) {
  return Object.values(presets).find(preset => preset.scopes.length === token.scopes.length
    && preset.scopes.every(scope => token.scopes.includes(scope)))?.label ?? "Свои разрешения";
}

export function McpKeySettings({ bootstrap }: { bootstrap: BootstrapDto }) {
  const [tokens, setTokens] = useState<McpTokenDto[] | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const [name, setName] = useState("");
  const [countryId, setCountryId] = useState(bootstrap.country.id);
  const [preset, setPreset] = useState<Preset>("read");
  const [customScopes, setCustomScopes] = useState<McpScope[]>([...MCP_READ_SCOPES]);
  const [expiresInDays, setExpiresInDays] = useState(90);
  const [pending, setPending] = useState<"create" | "rotate" | "delete" | null>(null);
  const [confirm, setConfirm] = useState<KeyAction | null>(null);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const secretRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const listSequence = useRef(0);

  const allowed = mcpScopesForRole(bootstrap.countries.find(country => country.id === countryId)?.role ?? bootstrap.countryRole);
  const scopes = (preset === "custom" ? customScopes : presets[preset].scopes).filter(scope => allowed.includes(scope));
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
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  useEffect(() => { if (secret) secretRef.current?.focus(); }, [secret]);

  async function copy(value: string, target: CopyTarget) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(target);
    } catch {
      setError("Не удалось скопировать. Выделите текст вручную");
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("create");
    setError("");
    try {
      setSecret(await api<Secret>("/api/tokens", {
        method: "POST",
        json: { name: name.trim(), scopes, expiresInDays, ...(countryId ? { countryId } : {}) },
      }));
      setName("");
      setCopied(null);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Не удалось создать ключ");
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
      } else {
        await api(url, { method: "DELETE" });
        setSecret(current => current?.id === action.token.id ? null : current);
        nameRef.current?.focus();
      }
      setTokens(current => current?.filter(token => token.id !== action.token.id) ?? current);
      setConfirm(null);
      await load();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Не удалось изменить ключ");
    } finally { setPending(null); }
  }

  function keyRow(token: McpTokenDto, isExpired: boolean) {
    const accessLabel = tokenAccessLabel(token);
    return <article key={token.id} aria-label={token.name}>
      <div>
        <strong>{token.name}</strong>
        <small>{accessLabel} · {token.countryId ? token.countryName ?? "Страна недоступна" : "Все доступные страны"}</small>
        <code>{token.prefix}…</code>
        <small>{token.expiresAt ? `${isExpired ? "Истёк" : "Действует до"} ${new Date(token.expiresAt).toLocaleDateString("ru-RU")}` : "Без срока"}</small>
        {token.lastUsedAt && <small>Использован {new Date(token.lastUsedAt).toLocaleDateString("ru-RU")}</small>}
        {accessLabel === "Свои разрешения" && <details className="token-scopes">
          <summary>Посмотреть права</summary>
          <ul>{token.scopes.map(scope => <li key={scope}>{scopeLabels[scope]}</li>)}</ul>
        </details>}
      </div>
      {confirm?.token.id === token.id
        ? <ConfirmKeyAction action={confirm} pending={pending !== null} cancel={() => setConfirm(null)} submit={() => void applyAction(confirm)} />
        : <div className="token-actions">
          <button type="button" disabled={pending !== null} onClick={() => setConfirm({ kind: "rotate", token })}>Перевыпустить</button>
          <button type="button" disabled={pending !== null} onClick={() => setConfirm({ kind: "delete", token })}>Удалить</button>
        </div>}
    </article>;
  }

  return <>
    {error && <div className="form-error settings-error" role="alert">{error}</div>}
    <section className="settings-section" aria-labelledby="mcp-key-title">
      <div className="settings-section-heading"><h3 id="mcp-key-title">Ключи доступа MCP</h3></div>
      {secret && <div className="token-secret" ref={secretRef} tabIndex={-1} aria-label="Новый секрет">
        <div role="status"><strong>Ключ готов</strong><span>Скопируйте секрет. Он показывается один раз.</span></div>
        <code>{secret.token}</code>
        <div className="token-actions">
          <button type="button" className="primary-button" onClick={() => void copy(secret.token, "secret")}>{copied === "secret" ? "Ключ скопирован" : "Скопировать ключ"}</button>
          <button type="button" onClick={() => { setSecret(null); nameRef.current?.focus(); }}>Скрыть секрет</button>
        </div>
      </div>}
      <form className="token-form" onSubmit={create}>
        <label>Название ключа<input ref={nameRef} value={name} onChange={event => setName(event.target.value)} placeholder="Например, Коко" minLength={2} maxLength={80} required /></label>
        <label>Срок действия<select value={expiresInDays} onChange={event => setExpiresInDays(Number(event.target.value))}><option value={30}>30 дней</option><option value={90}>90 дней</option><option value={365}>1 год</option></select></label>
        <label>Страна<select value={countryId} onChange={event => {
          setCountryId(event.target.value);
          setPreset("read");
          setCustomScopes([...MCP_READ_SCOPES]);
        }}>
          {bootstrap.countries.map(country => <option key={country.id} value={country.id}>{country.name}</option>)}
          <option value="">Все доступные страны</option>
        </select></label>
        <label>Права<select value={preset} onChange={event => {
          const next = event.target.value as Preset;
          if (next === "custom" && preset !== "custom") setCustomScopes([...scopes]);
          setPreset(next);
        }} aria-describedby={preset === "custom" ? undefined : "mcp-key-preset-hint"}>
          {Object.entries(presets).filter(([, value]) => value.scopes.every(scope => allowed.includes(scope))).map(([id, value]) =>
            <option key={id} value={id}>{value.label}</option>)}
          <option value="custom">Свои разрешения</option>
        </select></label>
        {preset === "custom"
          ? <fieldset><legend>Разрешения</legend>{allowed.map(scope => <label key={scope}>
            <input type="checkbox" checked={scopes.includes(scope)} onChange={event => {
              const enabled = event.target.checked;
              setCustomScopes(current => enabled ? [...current, scope] : current.filter(value => value !== scope));
            }} />{scopeLabels[scope]}
          </label>)}</fieldset>
          : <p id="mcp-key-preset-hint" className="token-preset-hint">{presets[preset].hint}</p>}
        <button className="primary-button token-submit" disabled={pending !== null || scopes.length === 0 || name.trim().length < 2}>{pending === "create" ? "Подождите…" : "Создать ключ"}</button>
      </form>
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
        <div><span>URL подключения</span><code>{endpoint}</code></div>
        <button type="button" onClick={() => void copy(endpoint, "endpoint")}>{copied === "endpoint" ? "Скопировано" : "Копировать URL"}</button>
      </div>
      <div className="mcp-guide-actions mcp-key-help">
        <a href={aiGuide} target="_blank" rel="noreferrer">Открыть ai.md</a>
        <button type="button" onClick={() => void copy(aiGuide, "guide")}>{copied === "guide" ? "Ссылка скопирована" : "Копировать ссылку"}</button>
        <a href={skill} target="_blank" rel="noreferrer">Открыть skill</a>
        <button type="button" onClick={() => void copy(skill, "skill")}>{copied === "skill" ? "Skill скопирован" : "Копировать skill"}</button>
      </div>
    </section>
  </>;
}
