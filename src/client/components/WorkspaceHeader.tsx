import type { ReactNode } from "react";
import type { WorkspaceView } from "../app-navigation";
import { GamePopover } from "./GamePopover";
import { Button, cx } from "./ui";

export function WorkspaceHeader({ location, view, onView, initial, online, onSettings, notifications }: {
  location: ReactNode;
  view: WorkspaceView;
  onView: (view: WorkspaceView) => void;
  initial: string;
  online: boolean;
  onSettings: (section: "account" | "mcp") => void;
  notifications: ReactNode;
}) {
  const openSettings = (event: React.MouseEvent<HTMLButtonElement>, section: "account" | "mcp") => {
    const details = event.currentTarget.closest("details");
    if (details) {
      details.open = false;
      details.querySelector("summary")?.focus();
    }
    onSettings(section);
  };
  return <header className="workspace-header">
    <div className="workspace-location">{location}</div>
    <nav className="workspace-tabs" aria-label="Рабочее пространство">
      {([["map", "Карта"], ["board", "Доска строительства"], ["summary", "Сводка"]] as const).map(([id, label]) =>
        <Button key={id} variant="quiet" aria-current={view === id ? "page" : undefined} onClick={() => onView(id)}>{label}</Button>
      )}
    </nav>
    <div className="workspace-account" data-online={online}>
      {notifications}
      <GamePopover label="Профиль" className="profile-menu" icon={<span className="workspace-avatar">
        {initial}<i className={cx("profile-presence-dot", online ? "profile-presence-dot-online" : "profile-presence-dot-connecting")} />
      </span>}>
        <button type="button" onClick={event => openSettings(event, "account")}>Аккаунт и настройки</button>
        <button type="button" onClick={event => openSettings(event, "mcp")}>Подключить MCP</button>
      </GamePopover>
    </div>
  </header>;
}
