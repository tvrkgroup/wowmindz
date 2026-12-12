"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config-schema";
import type { InquiryItem } from "@/lib/inquiries-store";
import Icon, { StudioMark } from "./Icon";
import ContentLibrary from "./ContentLibrary";
import { Appearance, Branding, PageVisibility, SiteReset } from "./Settings";
import { Inbox, MediaLibrary, MessageList } from "./Resources";
import { collectionInfo, errorText, request, sections, type Collection, type Panel } from "./workspace";

const groups: { title: string; items: Panel[] }[] = [
  { title: "Workspace", items: ["overview", "inbox"] },
  { title: "Content", items: ["projects", "blogPosts", "newsPosts", "events", "files"] },
  { title: "Website", items: ["branding", "theme", "pages", "settings"] },
];

const collections: Collection[] = ["projects", "blogPosts", "newsPosts", "events"];

export default function AdminDashboard({ initialConfig, username }: { initialConfig: SiteConfig; username: string }) {
  const router = useRouter();
  const [config, setConfig] = useState(initialConfig);
  const [panel, setPanel] = useState<Panel>("overview");
  const [create, setCreate] = useState(false);
  const [libraryKey, setLibraryKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ text: "", error: false });
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [inboxError, setInboxError] = useState("");
  const [loading, setLoading] = useState(true);
  const menu = useRef<HTMLDialogElement>(null);
  const composer = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  function notify(text: string, error = false) {
    setNotice({ text, error });
  }

  useEffect(() => {
    if (!notice.text || notice.error) return;
    const timer = window.setTimeout(() => setNotice({ text: "", error: false }), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 901px)");
    const close = () => { if (desktop.matches) menu.current?.close(); };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  async function loadInbox() {
    setLoading(true);
    setInboxError("");
    try {
      const data = await request<{ inquiries: InquiryItem[] }>("inquiries");
      setInquiries(data.inquiries.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    } catch (error) {
      setInboxError(errorText(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadInbox(); }, []);

  function canLeave() {
    return !busy && (!dirty || window.confirm("Discard your unsaved changes?"));
  }

  function navigate(next: Panel, startNew = false) {
    if (next === panel && !collections.some(id => id === next)) { menu.current?.close(); return; }
    if (!canLeave()) return;
    menu.current?.close();
    composer.current?.close();
    setDirty(false);
    notify("");
    if (next === panel) setLibraryKey(value => value + 1);
    setCreate(startNew);
    setPanel(next);
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current?.focus({ preventScroll: true });
  }

  async function save(patch: Partial<SiteConfig>, reset = false) {
    setBusy(true);
    notify("");
    try {
      const result = await request<{ config: SiteConfig }>(reset ? "config/reset" : "config", reset
        ? { method: "POST" }
        : { method: "PUT", body: JSON.stringify(patch), headers: { "Content-Type": "application/json" } });
      setConfig(result.config);
      setDirty(false);
      notify(reset ? "Default settings restored." : "Changes saved.");
      router.refresh();
      return true;
    } catch (error) {
      notify(errorText(error), true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!canLeave()) return;
    setBusy(true);
    try {
      await request("logout", { method: "POST" });
      window.location.reload();
    } catch (error) {
      notify(errorText(error), true);
      setBusy(false);
    }
  }

  const props = { config, save, busy, setDirty };
  const navigation = <>
    <div className="wm-sidehead">
      <StudioMark />
      <button className="wm-icon wm-mobile" aria-label="Close navigation" onClick={() => menu.current?.close()}><Icon name="close" /></button>
    </div>
    <nav aria-label="Admin navigation">
      {groups.map(group => (
        <div key={group.title}>
          <h2>{group.title}</h2>
          {group.items.map(id => (
            <button key={id} aria-current={panel === id ? "page" : undefined} onClick={() => navigate(id)}>
              <Icon name={id} /> {sections[id]}
              {id === "inbox" && !!inquiries.length && <span>{inquiries.length}</span>}
            </button>
          ))}
        </div>
      ))}
    </nav>
    <div className="wm-account">
      <span className="wm-avatar">{username[0].toUpperCase()}</span>
      <div><strong>{username}</strong><small>Administrator</small></div>
      <button className="wm-icon" aria-label="Sign out" title="Sign out" disabled={busy} onClick={logout}><Icon name="logout" /></button>
    </div>
  </>;

  function workspace() {
    switch (panel) {
      case "branding": return <Branding {...props} />;
      case "theme": return <Appearance {...props} />;
      case "pages": return <PageVisibility {...props} />;
      case "settings": return <SiteReset busy={busy} reset={() => save({}, true)} />;
      case "files": return <MediaLibrary notify={notify} files={config.siteFiles}
        onChange={siteFiles => setConfig(prev => ({ ...prev, siteFiles }))} />;
      case "inbox": return <Inbox inquiries={inquiries} loading={loading} error={inboxError} refresh={loadInbox} />;
      case "overview": {
        const stats = [
          { id: "pages", count: config.visiblePages.length, name: "Visible pages" },
          { id: "projects", count: config.projects.length, name: "Projects" },
          { id: "blogPosts", count: config.blogPosts.length, name: "Blog posts" },
          { id: "inbox", count: loading || inboxError ? null : inquiries.length, name: "Inquiries" },
        ] as const;
        return <>
          <section className="wm-banner">
            <div className="wm-kicker">{config.schoolName}</div>
            <h1>Site overview</h1>
            <div className="wm-actions">
              <button className="wm-btn primary" onClick={() => composer.current?.showModal()}><Icon name="plus" /> New content</button>
              <button className="wm-btn" onClick={() => navigate("branding")}>Edit branding</button>
            </div>
          </section>
          <div className="wm-metrics">
            {stats.map(stat => (
              <button key={stat.id} onClick={() => navigate(stat.id)}>
                <Icon name={stat.id} size={20} /><span>{stat.name}</span>
                <strong>{stat.count ?? (loading ? "..." : "N/A")}</strong>
              </button>
            ))}
          </div>
          <div className="wm-overview">
            <section className="wm-panel">
              <h2>Content library</h2>
              {collections.map(id => (
                <div key={id} className="wm-library-row">
                  <button onClick={() => navigate(id)}>
                    <span className="wm-tile"><Icon name={id} /></span>
                    {sections[id]} <small>{config[id].length}</small>
                  </button>
                  <button className="wm-icon" aria-label={"Add " + collectionInfo[id].label} onClick={() => navigate(id, true)}><Icon name="plus" /></button>
                </div>
              ))}
            </section>
            <section className="wm-panel wm-recent">
              <div className="wm-between">
                <h2>Recent inquiries</h2>
                <button className="wm-link" onClick={() => navigate("inbox")}>View all <Icon name="arrow" size={16} /></button>
              </div>
              {inboxError ? <p className="wm-error">{inboxError}</p> : loading ? <p role="status">Loading inquiries...</p> :
                <MessageList inquiries={inquiries.slice(0, 3)} />}
            </section>
          </div>
        </>;
      }
      default: return <ContentLibrary key={libraryKey} {...props} collection={panel} startNew={create} navigate={navigate} />;
    }
  }

  return (
    <div className="wm-studio">
      <aside className="wm-side">{navigation}</aside>
      <dialog ref={menu} aria-label="Admin menu" className="wm-drawer"
        onClick={event => { if (event.target === event.currentTarget) menu.current?.close(); }}>
        <div className="wm-side">{navigation}</div>
      </dialog>
      <dialog ref={composer} className="wm-compose" aria-labelledby="wm-compose-heading">
        <div className="wm-between">
          <h2 id="wm-compose-heading">New content</h2>
          <button className="wm-icon" aria-label="Close" onClick={() => composer.current?.close()}><Icon name="close" /></button>
        </div>
        {collections.map(id => (
          <button key={id} className="wm-choice" onClick={() => navigate(id, true)}>
            <Icon name={id} /> New {collectionInfo[id].label} <Icon name="right" />
          </button>
        ))}
      </dialog>
      <div className="wm-body">
        <header className="wm-bar">
          <button className="wm-icon wm-mobile" aria-label="Open navigation" onClick={() => menu.current?.showModal()}><Icon name="menu" size={22} /></button>
          <span className="wm-crumb">Studio admin <Icon name="right" size={15} /></span>
          <strong>{sections[panel]}</strong>
          {dirty && <span className="wm-unsaved" role="status">Unsaved</span>}
          <a href="/" target="_blank" rel="noopener noreferrer" className="wm-btn" aria-label="View website">
            <span>View website</span><Icon name="external" size={17} />
          </a>
        </header>
        <main ref={main} tabIndex={-1}>
          <div className="wm-page" key={panel}>{workspace()}</div>
        </main>
        {notice.text && <div className={"wm-notice" + (notice.error ? " error" : "")} role={notice.error ? "alert" : "status"}>
          {!notice.error && <Icon name="check" />}{notice.text}
          <button className="wm-icon" aria-label="Dismiss message" onClick={() => notify("")}><Icon name="close" /></button>
        </div>}
      </div>
    </div>
  );
}
