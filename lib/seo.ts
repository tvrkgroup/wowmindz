import type { Metadata } from "next";
import { getTemplateSiteIdentity } from "@/config/template-config";
import type { SiteConfig } from "@/lib/site-config-schema";

export const SITE_URL = "https://www.wowmindz.com";
export const LINKEDIN_URL = "https://www.linkedin.com/company/wowmindz/";
export const COMPANY_PROFILES = [
  { label: "LinkedIn", url: LINKEDIN_URL },
  { label: "YouTube", url: "https://www.youtube.com/@WowMindz" },
  { label: "Instagram", url: "https://www.instagram.com/wowmindz/" },
] as const;
export const FOUNDER = { name: "Thrivikram R Krishnaa", url: "https://thrivikram.in/" };
export const FOUNDED = "2026";
const name = "WowMindz Technologies";
const preview = SITE_URL + "/assets/branding/company.png";

export function publicLogo(path: string, size: 96 | 180 | 512 = 512) {
  return path === "/assets/branding/logo.svg" ? `/assets/branding/mark-${size}.png` : path;
}

export const homeDescription =
  "WowMindz Technologies is a software studio in Coimbatore, India. We build websites, apps and workflow automation, and develop the LexaMent platform.";

export function pageMetadata(
  path: string,
  title: string,
  description: string,
  type: "website" | "article" = "website",
): Metadata {
  const url = SITE_URL + path;
  const fullTitle = path === "/" ? name + " | " + title : title + " | " + name;
  return {
    title: fullTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      type, title: fullTitle, description, url, siteName: name, locale: "en_IN",
      images: [{ url: preview, width: 1200, height: 630, alt: "WowMindz Technologies, software company in Coimbatore, India" }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [preview] },
  };
}

const url = SITE_URL + "/";
const organizationId = url + "#organization";
const websiteId = url + "#website";

function organization(config: SiteConfig) {
  const site = getTemplateSiteIdentity(config);
  return {
    "@type": ["Organization", "OnlineBusiness"],
    "@id": organizationId,
    name: site.siteName,
    alternateName: site.shortName,
    url,
    description: homeDescription,
    foundingDate: FOUNDED,
    logo: new URL(publicLogo(site.logo), url).href,
    image: preview,
    sameAs: COMPANY_PROFILES.map(({ url }) => url),
    email: site.email || undefined,
    telephone: site.phone || undefined,
    location: { "@type": "City", name: "Coimbatore, Tamil Nadu, India" },
    founder: { "@type": "Person", "@id": FOUNDER.url + "#person", ...FOUNDER },
  };
}

export function homeSchema(config: SiteConfig) {
  const studio = organization(config);
  return {
    "@context": "https://schema.org",
    "@graph": [
      studio,
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: studio.name,
        alternateName: studio.alternateName,
        url,
        publisher: { "@id": organizationId },
      },
    ],
  };
}

export function aboutSchema(config: SiteConfig) {
  const studio = organization(config);
  return {
    "@context": "https://schema.org",
    "@graph": [
      studio,
      {
        "@type": "AboutPage",
        "@id": SITE_URL + "/about#page",
        url: SITE_URL + "/about",
        name: "About " + studio.name,
        mainEntity: { "@id": organizationId },
        isPartOf: { "@id": websiteId },
      },
    ],
  };
}
