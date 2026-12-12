import Icon, { type IconName } from "./Icon";
import type { ReactNode } from "react";

export function Search({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <label className="wm-search">
    <Icon name="search" />
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={event => onChange(event.target.value)} />
  </label>;
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return <div className="wm-empty">
    <span className="wm-tile"><Icon name={icon} size={23} /></span>
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>;
}

export function SaveBar({ busy, cancel, children, label = "Save changes" }: {
  busy: boolean; cancel: () => void; children?: ReactNode; label?: string;
}) {
  return <div className="wm-savebar">
    {children}
    <button type="button" className="wm-btn" disabled={busy} onClick={cancel}>Cancel</button>
    <button type="submit" className="wm-btn primary" disabled={busy}>
      <Icon name="check" size={17} /> {busy ? "Saving..." : label}
    </button>
  </div>;
}

export function Select({ label, options, value, change }: {
  label: string; options: readonly string[]; value: string; change: (value: string) => void;
}) {
  return <span className="wm-select">
    <select aria-label={label} value={value} onChange={e => change(e.target.value)}>
      {options.map(item => <option key={item} value={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</option>)}
    </select>
    <Icon name="down" size={16} />
  </span>;
}
