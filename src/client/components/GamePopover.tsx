import { type ReactNode } from 'react';
import { useToolbarDisclosure } from '../use-toolbar-disclosure';

/** Native disclosure keeps its trigger keyboard accessible even before hydration. */
export function GamePopover({label,icon,children,activeLabel,className=''}:{label:string;icon:ReactNode;children:ReactNode;activeLabel?:string;className?:string}) {
  const root=useToolbarDisclosure();
  return <details ref={root} className={`game-popover ${className}`}><summary aria-label={label} title={label}><span aria-hidden="true">{icon}</span><span className="game-popover-label">{label}</span>{activeLabel&&<span className="game-filter-active" title={activeLabel} aria-label={`Активный фильтр: ${activeLabel}`}>●</span>}</summary><div className="game-popover-panel">{children}</div></details>;
}
