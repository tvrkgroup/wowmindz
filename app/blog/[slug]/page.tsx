import Nav from "../../../components/Nav";
import Footer from "../../../components/Footer";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import { isPostVisible } from "@/lib/posts";
import { simpleMarkupToHtml } from "@/lib/rich-text";
import { notFound } from "next/navigation";
import Link from "next/link";
import Arrow from "@/components/Arrow";
import { articleImage } from "@/lib/article-image";

export default async function BlogDetailPage({ params }: { params: { slug: string } }) {
  await enforcePageVisibility("blog");
  const config = await getSiteConfig();
  const post = config.blogPosts.find((item) => item.slug === params.slug && isPostVisible(item));
  if (!post) notFound();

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
          <Link className="text-link" href="/blog"><Arrow direction="left" /> Back to blog</Link>
        </div>
      </section>
      <Footer />
    </div>
  );
}
