import { useRef, useState } from "react";
import { ALL_MANAGED_PAGES, type ManagedPageKey, type SiteConfig } from "@/lib/site-config-schema";
import { TEMPLATE_PAGE_REGISTRY } from "@/config/page-registry";
import { brandLogo } from "@/config/template-config";
import Icon from "./Icon";
import { SaveBar } from "./Controls";
import { THEME_PRESETS, colors, extraColors, sliders } from "./palettes";
import { errorText, request, type EditorProps } from "./workspace";

const fields = ["schoolName", "schoolNameShort", "tagline", "logoPath", "contactEmail", "contactPhone", "address"] as const;
const primaryPages: ManagedPageKey[] = ["home", "about", "academics", "whyUs", "contact", "blog", "news", "calendar"];

export function Branding({ config, setDirty, save, busy }: EditorProps) {
  const [draft, setDraft] = useState(config);
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState(config.logoPath);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("");
  const [file, setFile] = useState<File | null>(null);

  function update(key: typeof fields[number], value: string) {
    setDraft(prev => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  async function upload() {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setStatus("Please choose an image under 5 MB.");
    setUploading(true);
    setStatus("");
    const body = new FormData();
    body.append("file", file);
    try {
      const result = await request<{ logoPath: string }>("upload-logo", { method: "POST", body });
      update("logoPath", result.logoPath);
      setStatus("Logo uploaded. Save changes to use it on the website.");
      setLogoPreview(result.logoPath);
      setFile(null);
      if (logoInput.current) logoInput.current.value = "";
    } catch (error) { setStatus(errorText(error)); }
    finally { setUploading(false); }
  }

  return <form onSubmit={async event => {
    event.preventDefault();
    if (await save(Object.fromEntries(fields.map(key => [key, draft[key].trim()])))) setStatus("");
  }}>
    <h1>Branding</h1>
    <fieldset disabled={busy || uploading} className="wm-stack">
      <section className="wm-panel wm-stack">
        <h2>Company identity</h2>
        <div className="wm-fields">
          <label>Company name<input value={draft.schoolName} onChange={e => update("schoolName", e.target.value)} required /></label>
          <label>Short name<input value={draft.schoolNameShort} onChange={e => update("schoolNameShort", e.target.value)} required /></label>
        </div>
        <label>Tagline<input value={draft.tagline} onChange={e => update("tagline", e.target.value)} /></label>
        <label>Logo URL or path<input value={draft.logoPath} onBlur={() => setLogoPreview(draft.logoPath)} onChange={e => update("logoPath", e.target.value)} /></label>
        <div className="wm-upload">
          <img width="44" height="44" alt="Logo" src={brandLogo(logoPreview)} />
          <label>Logo file<input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={e => { setFile(e.target.files?.[0] || null); setStatus(""); }} /></label>
          <button type="button" className="wm-btn" onClick={upload} disabled={!file || uploading}>
            <Icon name="upload" />{uploading ? "Uploading..." : "Upload to GitHub"}
          </button>
        </div>
        {status && <p role="status">{status}</p>}
      </section>
      <section className="wm-panel wm-stack">
        <h2>Contact information</h2>
        <div className="wm-fields">
          <label>Email<input type="email" value={draft.contactEmail} onChange={e => update("contactEmail", e.target.value)} required /></label>
          <label>Phone<input type="tel" value={draft.contactPhone} onChange={e => update("contactPhone", e.target.value)} required /></label>
        </div>
        <label>Public address (optional)<textarea rows={2} value={draft.address} onChange={e => update("address", e.target.value)} /></label>
      </section>
    </fieldset>
    <SaveBar busy={busy || uploading} cancel={() => {
      setDraft(config);
      setLogoPreview(config.logoPath);
      setFile(null);
      if (logoInput.current) logoInput.current.value = "";
      setDirty(false);
      setStatus("");
    }} />
  </form>;
}

export function PageVisibility({ config, save, busy, setDirty }: EditorProps) {
  const [visible, setVisible] = useState(config.visiblePages);
  const [menu, setMenu] = useState(config.menuPages);
  const hiddenPages = ALL_MANAGED_PAGES.filter(id => !visible.includes(id));

  function row(id: ManagedPageKey) {
    const { label, href } = TEMPLATE_PAGE_REGISTRY[id];
    const shown = visible.includes(id);
    return <div key={id} className="wm-page-row">
      <div><strong>{label}</strong><small>{href}</small></div>
      <label><input type="checkbox" aria-label={label + " visibility"} checked={shown} onChange={event => {
        setVisible(event.target.checked ? [...visible, id] : visible.filter(page => page !== id));
        if (!event.target.checked) setMenu(menu.filter(page => page !== id));
        setDirty(true);
      }} /></label>
      <label><input type="checkbox" aria-label={label + " in menu"} disabled={!shown} checked={shown && menu.includes(id)}
        onChange={event => {
          setMenu(event.target.checked ? [...menu, id] : menu.filter(page => page !== id));
          setDirty(true);
        }} /></label>
    </div>;
  }

  return <form onSubmit={event => {
    event.preventDefault();
    void save({ visiblePages: visible, menuPages: menu, hiddenPages });
  }}>
    <h1>Page visibility</h1>
    <fieldset className="wm-panel" disabled={busy}>
      <div className="wm-page-row wm-labels"><span>Page</span><span>Public</span><span>Menu</span></div>
      {primaryPages.map(row)}
      <details>
        <summary>Additional template pages <Icon name="down" /></summary>
        {ALL_MANAGED_PAGES.filter(id => !primaryPages.includes(id)).map(row)}
      </details>
      {!menu.length && <p className="wm-callout">An empty menu uses the default visible navigation links.</p>}
      {!visible.includes("home") && <p className="wm-callout">The homepage will be unavailable until you make it public again.</p>}
    </fieldset>
    <SaveBar busy={busy} cancel={() => { setVisible(config.visiblePages); setMenu(config.menuPages); setDirty(false); }} />
  </form>;
}

function sixDigit(hex: string) {
  return hex.length === 4 ? "#" + hex.slice(1).split("").map(char => char + char).join("") : hex;
}

export function Appearance({ config, save, busy, setDirty }: EditorProps) {
  const [theme, setTheme] = useState(config.theme);
  function update(change: Partial<SiteConfig["theme"]>) {
    setTheme(prev => ({ ...prev, ...change }));
    setDirty(true);
  }

  function colorFields(labels: typeof colors | typeof extraColors) {
    return <div className="wm-colors">
      {Object.entries(labels).map(([key, label]) => {
        const value = theme[key as keyof typeof colors | keyof typeof extraColors];
        return <div key={key}>
          <label htmlFor={"hex-" + key}>{label}</label>
          <div className="wm-color">
            <input aria-label={label + " color picker"} type="color"
              value={/^#([a-f\d]{3}|[a-f\d]{6})$/i.test(value) ? sixDigit(value) : "#000000"}
              onChange={event => update({ [key]: event.target.value })} />
            <input id={"hex-" + key} value={value} maxLength={7} required pattern="#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})"
              title="Use a hex color such as #3399FF" onChange={event => update({ [key]: event.target.value })} />
          </div>
        </div>;
      })}
    </div>;
  }

  return <form onSubmit={event => { event.preventDefault(); void save({ theme }); }}>
    <h1>Appearance</h1>
    <fieldset disabled={busy} className="wm-stack">
      <section className="wm-panel wm-stack">
        <h2>Color presets</h2>
        <div className="wm-presets">
          {THEME_PRESETS.map(({ id, name, values }) => {
            const chosen = Object.entries(values).every(([key, value]) => theme[key as keyof typeof theme] === value);
            return <button key={id} type="button" aria-pressed={chosen} onClick={() => update(values)}>
              <span>{name}{chosen && <Icon name="check" size={16} />}</span>
              <span className="wm-stripe">{[values.surface, values.highlight, values.brand600, values.brand400, values.brand700].map((color, i) =>
                <span key={i} style={{ backgroundColor: color }} />)}</span>
            </button>;
          })}
        </div>
      </section>
      <section className="wm-panel wm-editor">
        <div className="wm-stack">
          <h2>Site colors</h2>
          {colorFields(colors)}
        </div>
        <div className="wm-preview" style={{ backgroundColor: theme.paper, "--preview-accent": theme.brand400 } as React.CSSProperties}>
          <div className="wm-kicker" style={{ color: theme.brand700 }}>Live preview</div>
          <div style={{ backgroundColor: theme.surface, borderColor: theme.highlight }}>
            <strong>Involve. Solve. <span style={{ color: theme.brand700 }}>Evolve.</span></strong>
            <span style={{ backgroundColor: `color-mix(in srgb, ${theme.brand600} 62%, #002971)` }}>Explore Services <Icon name="arrow" size={16} /></span>
            <Icon name="branding" size={26} />
          </div>
        </div>
      </section>
      <details className="wm-panel">
        <summary>Legacy theme settings <Icon name="down" /></summary>
        <p>These values are kept for older page templates. The current homepage does not use them.</p>
        {colorFields(extraColors)}
        <div className="wm-colors">
          {sliders.map(({ key, label, min, max, unit }) =>
            <label key={key}>{label}: {theme[key]}{unit}
              <input type="range" min={min} max={max} value={theme[key]} onChange={e => update({ [key]: Number(e.target.value) })} />
            </label>)}
        </div>
      </details>
    </fieldset>
    <SaveBar busy={busy} cancel={() => { setTheme(config.theme); setDirty(false); }} />
  </form>;
}

export function SiteReset({ busy, reset }: { busy: boolean; reset: () => Promise<boolean> }) {
  return <>
    <h1>Site reset</h1>
    <section className="wm-panel wm-stack">
      <h2>Restore site defaults</h2>
      <p>This replaces the live configuration, including your branding, page settings, theme, published content, drafts and media library records. This cannot be undone here.</p>
      <button type="button" className="wm-btn danger" disabled={busy} onClick={() => {
        if (window.confirm("Replace all live settings and content with the original site defaults?")) void reset();
      }}>{busy ? "Restoring..." : "Restore defaults"}</button>
    </section>
  </>;
}
