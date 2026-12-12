import { useRef, useState } from "react";
import type { InquiryItem } from "@/lib/inquiries-store";
import type { SiteFile } from "@/lib/site-config-schema";
import { errorText, request } from "./workspace";
import { Empty, Search, Select } from "./Controls";
import Icon from "./Icon";

export function MessageList({ inquiries }: { inquiries: InquiryItem[] }) {
  if (!inquiries.length) return <Empty icon="inbox" title="No inquiries yet">Messages from the contact form will appear here.</Empty>;
  return <div className="wm-messages">
    {inquiries.map(message => (
      <details key={message.id}>
        <summary>
          <span className="wm-avatar">{message.name.slice(0, 1).toUpperCase()}</span>
          <span><strong>{message.name}</strong><small>{message.type === "feedback" ? "Feedback" : "Project inquiry"} / {new Date(message.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small></span>
          <Icon name="down" />
        </summary>
        <p>{message.message}</p>
        <div className="wm-actions">
          <a className="wm-link" href={"tel:" + message.phone.replace(/[^+\d]/g, "")}>{message.phone}</a>
          {message.email && <a className="wm-link" href={"mailto:" + message.email}>{message.email}</a>}
        </div>
      </details>
    ))}
  </div>;
}

interface InboxProps {
  inquiries: InquiryItem[];
  loading: boolean;
  error: string;
  refresh: () => void;
}

export function Inbox({ inquiries, loading, error, refresh }: InboxProps) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const results = inquiries.filter(item => (type === "all" || item.type === type)
    && [item.name, item.email, item.phone, item.message].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
  return <>
    <div className="wm-heading">
      <h1>Inquiries</h1>
      <button className="wm-btn" onClick={refresh} disabled={loading}><Icon name="refresh" /> Refresh</button>
    </div>
    <section className="wm-panel">
      <div className="wm-filters">
        <Search label="Search messages" value={query} onChange={setQuery} />
        <Select label="Message type" options={["all", "inquiry", "feedback"]} value={type} change={setType} />
      </div>
      {loading ? <p role="status">Loading inquiries...</p> : error ? <p role="alert" className="wm-error">{error}</p> :
        !results.length && inquiries.length ? <Empty title="No matching messages" icon="search" /> : <MessageList inquiries={results} />}
    </section>
  </>;
}

const categories = ["general", "images", "events", "news", "blogs", "branding", "documents"];

interface MediaProps {
  files: SiteFile[];
  onChange: (files: SiteFile[]) => void;
  notify: (message: string, error?: boolean) => void;
}

export function MediaLibrary({ files, onChange, notify }: MediaProps) {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("general");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function refresh() {
    setBusy("loading");
    try {
      const data = await request<{ files: SiteFile[] }>("site-files");
      onChange(data.files);
    } catch (error) { notify(errorText(error), true); }
    finally { setBusy(""); }
  }

  async function upload() {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return notify("Choose a file under 15 MB.", true);
    setBusy("uploading");
    const body = new FormData();
    body.append("file", file);
    body.append("category", category);
    try {
      const result = await request<{ file: SiteFile }>("upload-file", { method: "POST", body });
      onChange([result.file, ...files]);
      setFile(null);
      if (input.current) input.current.value = "";
      setFilter("all");
      setQuery("");
      notify("File uploaded.");
    } catch (error) { notify(errorText(error), true); }
    finally { setBusy(""); }
  }

  async function remove(item: SiteFile) {
    if (!window.confirm("Delete " + item.name + "? Existing links may stop working.")) return;
    setBusy("deleting");
    try {
      await request("site-files/" + encodeURIComponent(item.id), { method: "DELETE" });
      onChange(files.filter(other => other.id !== item.id));
      notify("File removed.");
    } catch (error) { notify(errorText(error), true); }
    finally { setBusy(""); }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      notify("File URL copied.");
    } catch { notify("Copy the URL from the link field instead.", true); }
  }

  const results = files.filter(item => (filter === "all" || item.category === filter)
    && item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className="wm-heading">
      <h1>Media library</h1>
      <button className="wm-btn" onClick={refresh} disabled={!!busy}><Icon name="refresh" />Refresh</button>
    </div>
    <fieldset disabled={!!busy} className="wm-stack">
      <section className="wm-panel wm-stack">
        <h2>Upload media</h2>
        <div className="wm-upload">
          <label>File<input ref={input} type="file" accept="image/*,video/*,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
          <label>Category<Select label="Upload category" options={categories} value={category} change={setCategory} /></label>
          <button className="wm-btn primary" disabled={!file} onClick={upload}><Icon name="upload" />{busy === "uploading" ? "Uploading..." : "Upload file"}</button>
        </div>
        <small>Images, videos or PDF files up to 15 MB.</small>
      </section>
      <section className="wm-panel">
        <div className="wm-filters">
          <Search label="Search files" value={query} onChange={setQuery} />
          <Select label="Filter files" options={["all", ...categories]} value={filter} change={setFilter} />
        </div>
        {busy === "loading" ? <p role="status">Loading files...</p> : results.length ? results.map(item => (
          <div className="wm-file" key={item.id}>
            {item.mimeType?.startsWith("image/") ? <img src={item.url} alt="" loading="lazy" /> : <Icon name="files" />}
            <div><strong>{item.name}</strong><small>{item.category} / {(item.size / 1024).toFixed(1)} KB</small>
              <input aria-label={"URL for " + item.name} readOnly value={item.url} onFocus={e => e.target.select()} />
            </div>
            <div className="wm-actions">
              <button className="wm-btn" onClick={() => copy(item.url)}><Icon name="copy" size={16} /> Copy URL</button>
              <button className="wm-icon danger" aria-label={"Delete " + item.name} onClick={() => remove(item)}><Icon name="trash" /></button>
            </div>
          </div>
        )) : <Empty icon="files" title={files.length ? "No matching files" : "No media yet"} />}
      </section>
    </fieldset>
  </>;
}
