import { useRef, useState } from "react";
import { excludedFromPortfolio, pendingProject } from "@/content/portfolio";
import { isTemplateImage } from "@/lib/article-image";
import { TEMPLATE_PAGE_REGISTRY } from "@/config/page-registry";
import { collectionInfo, createEntry, sections, slugify, type Collection, type EditorProps, type Entry, type Panel } from "./workspace";
import { Empty, SaveBar, Search, Select } from "./Controls";
import Icon from "./Icon";

interface LibraryProps extends EditorProps {
  collection: Collection;
  startNew: boolean;
  navigate: (target: Panel) => void;
}

function localTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function RichText({ initial, onFormat }: { initial: string; onFormat: () => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(initial);
  function format(kind: "bold" | "italic" | "list") {
    const target = area.current!;
    const { selectionStart: start, selectionEnd: end } = target;
    const selection = value.slice(start, end) || "Text";
    const mark = kind === "bold" ? "**" : "*";
    const insertion = kind === "list" ? selection.replace(/^/gm, "- ") : mark + selection + mark;
    const next = value.slice(0, start) + insertion + value.slice(end);
    if (next.length > 5000) return;
    setValue(next);
    onFormat();
    requestAnimationFrame(() => {
      target.focus();
      target.setSelectionRange(start, start + insertion.length);
    });
  }
  return <div className="wm-rich">
    <div className="wm-between"><label htmlFor="wm-content">Content</label>
      <div className="wm-actions">
        {(["bold", "italic", "list"] as const).map(kind => (
          <button key={kind} type="button" className="wm-icon" aria-label={kind} title={kind}
            onClick={() => format(kind)}><Icon name={kind} size={16} /></button>
        ))}
      </div>
    </div>
    <textarea id="wm-content" ref={area} value={value} name="content" rows={7} maxLength={5000}
      placeholder="Write your content..." onChange={e => setValue(e.target.value)} />
  </div>;
}

export default function ContentLibrary({ collection, config, startNew, navigate, save, setDirty, busy }: LibraryProps) {
  const items: Entry[] = config[collection];
  const info = collectionInfo[collection];
  const [entry, setEntry] = useState<Entry | null>(() => startNew ? createEntry(collection) : null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState("");
  const statuses = collection === "projects" ? ["draft", "published"] : ["draft", "published", "scheduled"];
  const visible = config.visiblePages.includes(info.page);
  const results = items.filter(item => (filter === "all" || item.status === filter)
    && [item.title, item.category, "company" in item ? item.company : ""].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  function edit(item: Entry | null) {
    setEntry(item);
    setDirty(false);
    setChanged(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (!entry) return <>
    <div className="wm-heading">
      <h1>{sections[collection]}</h1>
      <button className="wm-btn primary" onClick={() => edit(createEntry(collection))}>
        <Icon name="plus" /> New {info.label}
      </button>
    </div>
    {!visible && <div className="wm-callout">
      {TEMPLATE_PAGE_REGISTRY[info.page].label} is hidden on the website.
      <button className="wm-link" onClick={() => navigate("pages")}>Manage visibility <Icon name="arrow" size={16} /></button>
    </div>}
    <section className="wm-panel">
      <div className="wm-filters">
        <Search value={query} onChange={setQuery} label={"Search " + sections[collection].toLowerCase()} />
        <Select label="Filter by status" value={filter} options={["all", ...statuses]} change={setFilter} />
      </div>
      {results.map(item => (
        <button key={item.id} className="wm-entry" onClick={() => edit(item)}>
          <span className="wm-tile"><Icon name={collection} /></span>
          <span><strong>{item.title || "Untitled " + info.label}</strong>
            <small>{[item.category, "date" in item ? item.date : item.company].filter(Boolean).join(" / ")}</small>
          </span>
          {"company" in item && excludedFromPortfolio(item)
            ? <span className="wm-badge">Unlisted</span>
            : <span className={"wm-badge " + item.status}>{item.status}</span>}
          <Icon name="right" size={16} />
        </button>
      ))}
      {!results.length && <Empty icon={collection} title={items.length ? "No matches" : "No entries yet"}>
        {items.length ? "Try another search or status." : (collection === "events" ? "Create an " : "Create a ") + info.label + " to get started."}
      </Empty>}
    </section>
  </>;

  const original = items.find(item => item.id === entry.id);
  const publishing = entry.status !== "draft";
  const current = entry;
  const markDirty = () => { setDirty(true); setChanged(true); setError(""); };
  const cancel = () => {
    if (!busy && (!changed || window.confirm("Discard these changes?"))) edit(null);
  };

  async function persist(next: Entry[]) {
    if (await save({ [collection]: next })) {
      setQuery("");
      setFilter("all");
      edit(null);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) || "").trim();
    const title = field("title");
    const updated = { ...current, title };
    if (publishing && !title) return setError("Add a title before publishing.");
    if ("slug" in updated) {
      updated.slug = slugify(field("slug") || title) || current.id;
      if (items.some(item => item.id !== updated.id && "slug" in item && item.slug === updated.slug)) {
        return setError("This URL slug is already in use. Choose another one.");
      }
      updated.summary = field("summary");
      updated.content = field("content");
    }
    if ("date" in updated) {
      updated.date = field("date");
      updated.image = field("image") || (isTemplateImage(updated.image || "") ? updated.image : "");
      updated.scheduledAt = updated.status === "scheduled" ? new Date(field("schedule")).toISOString() : "";
      if (publishing && !updated.date) return setError("Add the date before publishing.");
      if ("location" in updated) {
        updated.location = field("location");
        updated.shortDescription = field("summary");
        updated.description = field("description");
      } else if (publishing && !updated.summary) return setError("Add a summary before publishing.");
    } else {
      updated.company = field("company");
      updated.website = field("website");
      updated.coverImage = field("cover") || (isTemplateImage(updated.coverImage) ? updated.coverImage : "");
      updated.description = field("description");
      const gallery = updated.galleryImages.filter(url => !isTemplateImage(url)).join("\n");
      if (field("gallery") !== gallery) {
        updated.galleryImages = field("gallery").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      }
      if (updated.galleryImages.length > 12 || updated.galleryImages.some(url => url.length > 600)) {
        return setError("Use up to 12 image links, each no longer than 600 characters.");
      }
      if (publishing && !updated.description) return setError("Add a project description before publishing.");
    }
    await persist(original ? items.map(item => item.id === updated.id ? updated : item) : [updated, ...items]);
  }

  return <form onSubmit={submit} onChange={markDirty}>
    <button type="button" className="wm-link" onClick={cancel}><Icon name="back" /> {sections[collection]}</button>
    <h1>{original ? "Edit " : "New "}{info.label}</h1>
    {"company" in entry && excludedFromPortfolio(entry) && <p className="wm-callout">
      This project is excluded from the public portfolio, even when published.
    </p>}
    {"company" in entry && pendingProject(entry) && <p className="wm-callout">
      This project uses an in-development page. The public gallery and website link stay hidden.
    </p>}
    <fieldset disabled={busy} className="wm-editor">
      <section className="wm-panel wm-stack">
        <h2>Details</h2>
        <label>Title<input name="title" defaultValue={entry.title} maxLength={160} required={publishing} placeholder="Add a title" /></label>
        {"slug" in entry && <label>URL slug<input name="slug" defaultValue={entry.slug} placeholder="Generated from the title" /></label>}
        {"company" in entry && <div className="wm-fields">
          <label>Company<input name="company" defaultValue={entry.company} maxLength={160} /></label>
          <label>Website<input name="website" type="url" pattern="https?://.+" placeholder="https://" defaultValue={entry.website} maxLength={400} /></label>
        </div>}
        {"location" in entry && <label>Location<input name="location" defaultValue={entry.location} maxLength={120} /></label>}
        <label>Summary<textarea name="summary" rows={3} defaultValue={"summary" in entry ? entry.summary : entry.shortDescription}
          maxLength={"shortDescription" in entry ? 220 : 260} required={publishing && "image" in entry && "slug" in entry} /></label>
        {"description" in entry && <label>Description<textarea name="description" rows={5}
          maxLength={"company" in entry ? 2400 : 1400} required={publishing && "company" in entry} defaultValue={entry.description} /></label>}
        {"content" in entry && <RichText initial={entry.content} onFormat={markDirty} />}
      </section>
      <section className="wm-panel wm-stack">
        <h2>Publishing</h2>
        <label>Status<Select label="Status" value={entry.status} options={statuses}
          change={status => setEntry({ ...entry, status } as Entry)} /></label>
        <label>Category<Select label="Category" value={entry.category} options={info.categories}
          change={category => setEntry({ ...entry, category })} /></label>
        {"date" in entry && <>
          <label>Date<input name="date" type={entry.date && !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? "text" : "date"}
            defaultValue={entry.date} required={publishing} maxLength={40} /></label>
          {entry.status === "scheduled" && <label>Publish at (local time)
            <input type="datetime-local" name="schedule" required defaultValue={localTime(entry.scheduledAt)} />
          </label>}
          <label>Image URL or path<input name="image" defaultValue={isTemplateImage(entry.image || "") ? "" : entry.image}
            maxLength={"location" in entry ? 220 : 200} placeholder="https:// or /images/..." /></label>
        </>}
        {"coverImage" in entry && <>
          <label>Cover image<input name="cover" defaultValue={isTemplateImage(entry.coverImage) ? "" : entry.coverImage} maxLength={600} placeholder="Image URL or path" /></label>
          <label>Gallery images<textarea name="gallery" defaultValue={entry.galleryImages.filter(url => !isTemplateImage(url)).join("\n")}
            rows={5} placeholder="One image URL per line" /><small>Up to 12 images</small></label>
        </>}
      </section>
    </fieldset>
    {error && <p role="alert" className="wm-error">{error}</p>}
    <SaveBar busy={busy} cancel={cancel} label={publishing ? "Save changes" : "Save draft"}>
      {original && <button className="wm-btn danger" type="button" disabled={busy} onClick={() => {
        if (window.confirm("Permanently delete this " + info.label + "?")) void persist(items.filter(item => item.id !== current.id));
      }}><Icon name="trash" size={16} /> Delete</button>}
    </SaveBar>
  </form>;
}
