import { isTemplateImage } from "@/lib/article-image";
import type { SiteProject } from "@/lib/site-config-schema";

interface WorkInfo {
  title: string;
  type: string;
  summary: string;
  image?: string;
  artwork?: "prathipa" | "ktvr";
  concept?: boolean;
  studioProduct?: boolean;
}

type PublishedSite = WorkInfo & { website: string; details?: string };
export type PortfolioItem = PublishedSite | (WorkInfo & { details: string; website?: never });

const showcase: PublishedSite[] = [
  {
    title: "Thrivikram Property Developers",
    type: "Real estate / TPD",
    summary: "A tour of TPD's approach to building homes, from the first drawing to the final walkthrough.",
    image: "/images/work/tpd.webp",
    website: "https://www.thrivikram.com/",
  },
  {
    title: "Train With Epshi",
    type: "Personal coaching",
    summary: "A coach introduction and training guide that helps people choose between online and in-person sessions.",
    image: "/images/work/epshi.webp",
    website: "https://thrivikramrk.github.io/train-with-epshi/",
  },
  {
    title: "LexaMent",
    type: "Management platform",
    summary: "Our modular platform brings course delivery and assessments together in EdLexa, its education division.",
    image: "/images/work/lexament.webp",
    website: "https://lms.wowmindz.com/",
    studioProduct: true,
  },
  {
    title: "Ramakrishna Math, Ooty",
    type: "Independent archive concept",
    summary: "A redesign study exploring how readers could search 106 articles, browse events and revisit photo galleries.",
    image: "/images/work/ooty.webp",
    website: "https://rkm-ooty-comparison.vercel.app/",
    concept: true,
  },
];

// These projects have write-ups, but their original domains are no longer connected.
const archive: Record<string, Pick<WorkInfo, "title" | "type" | "artwork">> = {
  "prathipa.com": { title: "Prathipa", type: "Brand website", artwork: "prathipa" },
  "ktvr.in": { title: "KTVR", type: "Web platform", artwork: "ktvr" },
};

function siteKey(website: string) {
  try {
    const url = new URL(website);
    const host = url.hostname.replace(/^www\./, "");
    // GitHub Pages hosts multiple independent sites under one hostname.
    return host.endsWith(".github.io") ? host + "/" + url.pathname.split("/")[1] : host;
  } catch {
    return "";
  }
}

export function isArchivedWebsite(website: string) {
  return Object.hasOwn(archive, siteKey(website));
}

export function portfolio(projects: SiteProject[]): PortfolioItem[] {
  const featured = new Map(showcase.map((item) => [siteKey(item.website), { ...item }]));
  const additional: PortfolioItem[] = [];
  for (const project of projects) {
    if (project.status !== "published" || /wowmyspace/i.test([project.website, project.title, project.slug].join(" "))) continue;
    const key = siteKey(project.website);
    const match = featured.get(key);
    const details = "/projects/" + project.slug;
    if (match) {
      match.details = details;
      continue;
    }
    const archived = archive[key];
    additional.push({
      title: archived?.title ?? project.title,
      type: archived?.type ?? project.category,
      summary: project.summary || project.description,
      image: [project.coverImage, ...project.galleryImages].find((src) => src && !isTemplateImage(src)),
      artwork: archived?.artwork,
      details,
    });
  }
  return [...featured.values(), ...additional];
}
