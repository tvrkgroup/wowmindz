import Nav from "../../../components/Nav";
import { articleImage } from "@/lib/article-image";
import Footer from "../../../components/Footer";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import { isPostVisible } from "@/lib/posts";
import { simpleMarkupToHtml } from "@/lib/rich-text";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { cache } from "react";

const getPost = cache(async (slug: string) => {
  await enforcePageVisibility("news");
  const config = await getSiteConfig();
  const post = config.newsPosts.find((item) => item.slug === slug && isPostVisible(item));
  if (!post) notFound();
  return post;
});

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const post = await getPost(params.slug);
  return pageMetadata("/news/" + post.slug, post.title, post.summary, "article");
}

export default async function NewsDetailPage({ params }: { params: { slug: string } }) {
  const post = await getPost(params.slug);

  return (
    <div>
      <Nav />
      <section className="section article-detail">
        <div className="container article-detail-wrap">
          <p className="eyebrow">{post.category}</p>
          <h1>{post.title}</h1>
          <p className="article-date">{post.date}</p>
          <img className="article-hero-image" src={articleImage(post.image)} alt="" />
          <p className="article-summary">{post.summary}</p>
          <article
            className="article-content"
            dangerouslySetInnerHTML={{ __html: simpleMarkupToHtml(post.content) }}
          />
        </div>
      </section>
      <Footer />
    </div>
  );
}
