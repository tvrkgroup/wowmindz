import type { Metadata } from "next";
import { getTemplateSiteIdentity } from "@/config/template-config";
import type { SiteConfig } from "@/lib/site-config-schema";

export const SITE_URL = "https://www.wowmindz.com";
export const LINKEDIN_URL = "https://www.linkedin.com/company/wowmindz/";
const name = "WowMindz Technologies";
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
  const image = SITE_URL + "/images/summit.webp";
  return {
    title: fullTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      type, title: fullTitle, description, url, siteName: name, locale: "en_IN",
      images: [{ url: image, alt: "WowMindz Technologies" }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [image] },
  };
}

export function homeSchema(config: SiteConfig) {
  const site = getTemplateSiteIdentity(config);
  const url = SITE_URL + "/";
  const organization = url + "#organization";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organization,
        name: site.siteName,
        alternateName: site.shortName,
        url,
        description: homeDescription,
        logo: new URL(site.logo, url).href,
        sameAs: [LINKEDIN_URL],
        email: site.email || undefined,
        telephone: site.phone || undefined,
        location: { "@type": "City", name: "Coimbatore, Tamil Nadu, India" },
        founder: {
          "@type": "Person",
          "@id": "https://thrivikram.in/#person",
          name: "Thrivikram R Krishnaa",
          url: "https://thrivikram.in/",
        },
      },
      {
        "@type": "WebSite",
        "@id": url + "#website",
        name: site.siteName,
        alternateName: site.shortName,
        url,
        publisher: { "@id": organization },
      },
    ],
  };
}
