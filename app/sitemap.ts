import type { MetadataRoute } from "next";
import { isPageVisibleInTemplate, TEMPLATE_PAGE_REGISTRY } from "@/config/page-registry";
import { portfolio } from "@/content/portfolio";
import { isPostVisible } from "@/lib/posts";
import { SITE_URL } from "@/lib/seo";
import { getSiteConfig } from "@/lib/site-config";

// Visibility and scheduled posts can change between deployments.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const config = await getSiteConfig();
  const paths = new Set<string>(["/lexa"]);

  for (const { key, href } of Object.values(TEMPLATE_PAGE_REGISTRY)) {
    if (!isPageVisibleInTemplate(config, key)) continue;
    paths.add(href);

    if (key === "blog" || key === "news") {
      const posts = key === "blog" ? config.blogPosts : config.newsPosts;
      for (const post of posts) {
        if (isPostVisible(post)) paths.add(`${href}/${post.slug}`);
      }
    }

    if (key === "academics") {
      paths.add("/campuslexa");
      paths.add("/lexament");
      // Services links some projects directly to external websites.
      const { featured, additional } = portfolio(config.projects);
      for (const item of [...featured, ...additional]) {
        if (item.details && !item.website) paths.add(item.details);
      }
    }
  }

  paths.add("/workplace-policy");
  for (const path of ["/roadform", "/roadform/drives", "/roadform/garage", "/roadform/stories"]) paths.add(path);
  return Array.from(paths, (path) => ({ url: SITE_URL + path }));
}
