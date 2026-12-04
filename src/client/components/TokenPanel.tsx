import { useRef, useState, type FormEvent } from "react";
import type { BootstrapDto } from "../../shared/contracts";
import { api, ApiError } from "../api";
import { McpKeySettings } from "./McpKeySettings";
import { AccountSecurity } from "./AccountSecurity";
import { PushNotificationCard } from "./PushNotificationCard";
import { useDialogFocus } from "../use-dialog-focus";

type SettingsSection = "mcp" | "account";

export function TokenPanel({ bootstrap, initialSection, onClose, onAccountChanged, onLogout }: {
  bootstrap: BootstrapDto;
  initialSection: SettingsSection;
  onClose: () => void;
  onAccountChanged: () => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [accountName, setAccountName] = useState(bootstrap.user.name);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLElement>(null);
  useDialogFocus(panelRef, { onClose });

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/api/account", { method: "PATCH", json: { name: accountName.trim() } });
      await onAccountChanged();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Не удалось сохранить имя");
    } finally {
      setPending(false);
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
    <section ref={panelRef} className="token-panel settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <header className="settings-header">
        <div><h2 id="settings-title">Аккаунт и интеграции</h2></div>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        <nav className="settings-tabs" aria-label="Разделы настроек">
          <button type="button" className={section === "mcp" ? "active" : ""} aria-current={section === "mcp" ? "page" : undefined} onClick={() => setSection("mcp")}>MCP-интеграция</button>
          <button type="button" className={section === "account" ? "active" : ""} aria-current={section === "account" ? "page" : undefined} onClick={() => setSection("account")}>Профиль</button>
        </nav>
      </header>

      <div className="settings-body">
        {error && <div className="form-error settings-error" role="alert">{error}</div>}

        <div hidden={section !== "mcp"}><McpKeySettings bootstrap={bootstrap} visible={section === "mcp"} /></div>
        {section === "account" && <>
          <section className="settings-section profile-section" aria-labelledby="profile-title">
            <div className="settings-section-heading"><div><h3 id="profile-title">Личные данные</h3><p>{bootstrap.user.email}</p></div></div>
            <form className="profile-form" onSubmit={saveAccount}>
              <label>Имя и фамилия<input value={accountName} onChange={(event) => setAccountName(event.target.value)} minLength={2} maxLength={60} required autoComplete="name" /></label>
              <button className="primary-button" disabled={pending || accountName.trim().length < 2 || accountName.trim() === bootstrap.user.name}>{pending ? "Сохраняем…" : "Сохранить изменения"}</button>
            </form>
          </section>
          <AccountSecurity onLogout={onLogout} />
          <PushNotificationCard />
          <section className="settings-section danger-section" aria-labelledby="session-title">
            <div className="settings-section-heading"><div><h3 id="session-title">Текущая сессия</h3><p>Завершите сессию на этом устройстве.</p></div></div>
            <button type="button" className="logout-button" onClick={() => void onLogout()}>Выйти из аккаунта</button>
          </section>
        </>}
      </div>
    </section>
  </div>;
}
