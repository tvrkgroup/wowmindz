import type { SiteConfig, SiteEvent, SitePost, SiteProject } from "@/lib/site-config-schema";

export const sections = {
  overview: "Overview",
  inbox: "Inquiries",
  projects: "Featured work",
  blogPosts: "Blog",
  newsPosts: "News",
  events: "Events",
  files: "Media library",
  branding: "Branding",
  theme: "Appearance",
  pages: "Page visibility",
  settings: "Site reset",
};

export type Panel = keyof typeof sections;
export type Collection = "projects" | "blogPosts" | "newsPosts" | "events";
export type Entry = SiteProject | SitePost | SiteEvent;
export type Save = (patch: Partial<SiteConfig>) => Promise<boolean>;
export interface EditorProps {
  config: SiteConfig;
  save: Save;
  setDirty: (dirty: boolean) => void;
  busy: boolean;
}

const BLOG_CATEGORIES = [
  "App Development",
  "Website Development",
  "Social Media Marketing",
  "Automation",
  "Product Thinking",
  "Digital Strategy",
  "Startup Insights",
  "Case Studies",
];

const NEWS_CATEGORIES = [
  "Company Updates",
  "Product Launches",
  "Project Milestones",
  "Announcements",
  "Insights",
];

const EVENT_CATEGORIES = [
  "Announcements",
  "Project Milestones",
  "Launches",
  "Company Updates",
  "Internal Events",
];

const PROJECT_CATEGORIES = [
  "Web Development",
  "App Development",
  "Branding & Marketing",
  "Automation Systems",
  "Product Design",
  "Platform Development",
];

export const collectionInfo = {
  projects: { label: "project", categories: PROJECT_CATEGORIES, page: "academics" },
  blogPosts: { label: "blog post", categories: BLOG_CATEGORIES, page: "blog" },
  newsPosts: { label: "news post", categories: NEWS_CATEGORIES, page: "news" },
  events: { label: "event", categories: EVENT_CATEGORIES, page: "calendar" },
} as const;

function emptyEvent(): SiteEvent {
  const now = Date.now();
  return {
    id: `event-${now}`,
    date: new Date().toLocaleDateString("sv-SE"),
    title: "",
    category: EVENT_CATEGORIES[0],
    location: "",
    shortDescription: "",
    description: "",
    image: "",
    status: "draft",
    scheduledAt: "",
  };
}

function emptyPost(type: "news" | "blog"): SitePost {
  const now = Date.now();
  return {
    id: `${type}-${now}`,
    slug: "",
    date: new Date().toLocaleDateString("sv-SE"),
    title: "",
    category: type === "news" ? NEWS_CATEGORIES[0] : BLOG_CATEGORIES[0],
    image: "",
    summary: "",
    content: "",
    status: "draft",
    scheduledAt: "",
  };
}

function emptyProject(): SiteProject {
  const now = Date.now();
  return {
    id: `project-${now}`,
    slug: "",
    title: "",
    category: PROJECT_CATEGORIES[0],
    company: "",
    summary: "",
    description: "",
    content: "",
    website: "",
    coverImage: "",
    galleryImages: [],
    status: "draft",
  };
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}


export function createEntry(key: Collection): Entry {
  if (key === "projects") return emptyProject();
  if (key === "events") return emptyEvent();
  return emptyPost(key === "blogPosts" ? "blog" : "news");
}

export async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch("/api/admin/" + url, { cache: "no-store", ...options });
  if (response.status === 401) throw new Error("Your session has expired. Sign in again in another tab, then retry.");
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) throw new Error(result?.message || "The server could not complete the request.");
  return result;
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
