import type { SiteProject } from "@/lib/site-config-schema";

export interface PortfolioItem {
  title: string;
  type: string;
  icon: string;
  website?: string;
  details?: string;
  inProgress?: boolean;
}

export const lexaMentUrl = "https://lms.wowmindz.com/";

export const selectedWork = [
  {
    title: "LexaMent",
    type: "Management platform",
    icon: "M12 2 2 7l10 5 10-5-10-5Zm-10 10 10 5 10-5M2 17l10 5 10-5",
    website: lexaMentUrl,
  },
  {
    title: "TPD",
    type: "Thrivikram Property Developers",
    icon: "M3 21V8l9-5 9 5v13m-18 0h18M8 21V11l4-2.5 4 2.5v10m-4-6v6",
    website: "https://www.thrivikram.com/",
  },
  {
    title: "KTVR",
    type: "Web platform",
    icon: "M4 3v18m16-18-9 9 9 9M13 3l-9 9 9 9",
    domain: "ktvr.in",
    slug: "ktvr-platform",
    summary: "We’re building a web platform for KTVR, with a clear structure for its services and a direct route for customer enquiries.",
  },
  {
    title: "Prathipa",
    type: "Brand website",
    icon: "M5 21V3h9a6 6 0 0 1 0 12H9m0 6V7h5a2 2 0 0 1 0 4H9",
    domain: "prathipa.com",
    slug: "prathipa-brand-site",
    summary: "Prathipa’s new website is in development. The focus is on introducing the brand, presenting its products and making it easy to get in touch.",
  },
];

function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function matches(item: typeof selectedWork[number], project: SiteProject) {
  const host = hostname(project.website);
  return item.website ? hostname(item.website) === host : item.domain === host || item.slug === project.slug;
}

export function pendingProject(project: SiteProject) {
  return selectedWork.find((item) => item.domain && matches(item, project));
}

export function excludedFromPortfolio(project: SiteProject) {
  return /wowmyspace/i.test([project.website, project.title, project.slug].join(" "));
}

export function portfolio(projects: SiteProject[]) {
  const published = projects.filter(project => project.status === "published" && !excludedFromPortfolio(project));
  const featured: PortfolioItem[] = selectedWork.map((item) => {
    const project = published.find((entry) => matches(item, entry));
    return {
      title: item.title,
      type: item.type,
      icon: item.icon,
      website: item.website,
      inProgress: !item.website,
      details: project ? "/projects/" + project.slug : undefined,
    };
  });
  const additional: PortfolioItem[] = published
    .filter((project) => !selectedWork.some((item) => matches(item, project)))
    .map((project) => ({
      title: project.title,
      type: project.category,
      icon: "M3 4h18v16H3zM3 9h18M7 6.5h.1",
      details: "/projects/" + project.slug,
    }));
  return { featured, additional };
}
