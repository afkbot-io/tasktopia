import { projectStatusLabel } from "../../shared/project-lifecycle";
import { selectCountrySession } from "../country-selection";
import { useEffect, useRef, useState } from "react";
import type { BootstrapDto, CountryRole } from "../../shared/contracts";
import { ApiError } from "../api";
import { cx } from "./ui";

const roleLabel: Record<CountryRole, string> = {
  OWNER: "Глава страны",
  MEMBER: "Министр",
  VIEWER: "Наблюдатель",
};

export function CountrySwitcher({ bootstrap, onClose, onBootstrap, onCities, onManage, onCreate, onLifecycle, onDelete }: {
  bootstrap: BootstrapDto;
  onClose: () => void;
  onBootstrap: (bootstrap: BootstrapDto) => void;
  onCities: () => void;
  onManage: () => void;
  onCreate: () => void;
  onLifecycle: () => void;
  onDelete: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const trigger = rootRef.current?.parentElement?.querySelector<HTMLButtonElement>(".country-title-button");
    // Return to the persistent trigger before the passport captures its opener.
    return () => { if (trigger?.isConnected && !trigger.closest("[inert]")) trigger.focus({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest(".country-title-button")) return;
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  const selectCountry = async (countryId: string) => {
    if (countryId === bootstrap.country.id) { onClose(); return; }
    setPendingId(countryId);
    setError("");
    try {
      onBootstrap(await selectCountrySession(countryId));
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Не удалось открыть страну");
      setPendingId("");
    }
  };

  return <div ref={rootRef} className="country-switcher" role="dialog" aria-label="Выбор страны">
    <div className="country-switcher-head"><span>Ваши страны</span><strong>{bootstrap.countries.length}</strong></div>
    {error && <div className="country-switcher-error" role="alert">{error}</div>}
    <div className="country-switcher-list">
      {bootstrap.countries.map((country) => <button
        type="button"
        key={country.id}
        className={cx("country-switcher-item", country.id === bootstrap.country.id && "selected")}
        aria-current={country.id === bootstrap.country.id ? "true" : undefined}
        disabled={Boolean(pendingId)}
        onClick={() => void selectCountry(country.id)}
      >
        <span className="country-switcher-seal">{country.name.slice(0, 1).toUpperCase()}</span>
        <span><strong>{country.name}</strong><small>{country.status ? projectStatusLabel[country.status] : roleLabel[country.role]}</small></span>
        {country.id === bootstrap.country.id && <i aria-hidden="true">✓</i>}
        {pendingId === country.id && <i aria-label="Открываем страну">…</i>}
      </button>)}
    </div>
    <div className="country-switcher-actions">
      <button type="button" className="country-plan-action" onClick={onCities}>Города</button>
      <button type="button" onClick={onManage}>Паспорт страны</button>
      <button type="button" onClick={onCreate}>Новая страна</button>
      {bootstrap.countryRole === "OWNER" && <button type="button" onClick={onLifecycle}>Статус страны</button>}
      {bootstrap.countryRole === "OWNER" && bootstrap.countries.length > 1 && <button type="button" onClick={onDelete}>Удалить страну</button>}
    </div>
  </div>;
}
