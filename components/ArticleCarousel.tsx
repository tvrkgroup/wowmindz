import Link from "next/link";
import type { SitePost } from "@/lib/site-config-schema";
import { articleImage } from "@/lib/article-image";
import Arrow from "./Arrow";

export default function ArticleCarousel({
  posts,
  basePath,
}: {
  posts: SitePost[];
  basePath: "/news" | "/blog";
}) {
  if (!posts.length) return <p>There are no published posts yet.</p>;

  return (
    <div className="article-preview-grid">
      {posts.map((post) => (
        <Link className="article-preview-card" key={post.id} href={`${basePath}/${post.slug}`}>
          <img src={articleImage(post.image)} alt="" />
          <div>
            <p className="article-category">{post.category}</p>
            <h2>{post.title}</h2>
            <p>{post.summary}</p>
            <div className="article-meta-row">
              <span className="article-date">{post.date}</span>
              <span className="text-link">Read article <Arrow /></span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
