import { notFound } from "next/navigation";
import Link from "next/link";
import Arrow from "@/components/Arrow";
import Nav from "../../../components/Nav";
import Footer from "../../../components/Footer";
import ProjectGallery from "@/components/projects/ProjectGallery";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import { simpleMarkupToHtml } from "@/lib/rich-text";
import { pendingProject } from "@/content/portfolio";
import { pageMetadata } from "@/lib/seo";
import { cache } from "react";

const getProject = cache(async (slug: string) => {
  await enforcePageVisibility("academics");
  const config = await getSiteConfig();
  const project = (config.projects || []).find((item) => item.slug === slug && item.status === "published");
  if (!project) notFound();

  return project;
});

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const project = await getProject(params.slug);
  const pending = pendingProject(project);
  return pageMetadata(
    "/projects/" + project.slug,
    pending?.title ?? project.title,
    pending?.summary || project.summary || project.description,
  );
}

export default async function ProjectDetailPage({ params }: { params: { slug: string } }) {
  const project = await getProject(params.slug);
  const pending = pendingProject(project);
  const images = Array.from(new Set([project.coverImage, ...(project.galleryImages || [])].filter(Boolean)));

  return (
    <div>
      <Nav />
      <main className="section article-detail">
        <div className={pending ? "container project-pending" : "container article-detail-wrap project-detail-wrap"}>
          <div className="project-heading">
            <p className="eyebrow">{pending ? "In development" : project.category}</p>
            <h1>{pending?.title ?? project.title}</h1>
            <div className="projects-detail-head">
              <p className="article-date">{pending?.type ?? project.company}</p>
              {project.website && !pending ? (
                <a href={project.website} target="_blank" rel="noreferrer" className="button secondary">
                  Visit website <Arrow direction="up-right" />
                </a>
              ) : null}
            </div>
          </div>
          <p className="article-summary">{pending?.summary || project.summary || project.description}</p>
          {!pending && (
            <>
              <ProjectGallery images={images} title={project.title} />
              <article
                className="article-content"
                dangerouslySetInnerHTML={{ __html: simpleMarkupToHtml(project.content || project.description) }}
              />
            </>
          )}
          <Link className="text-link" href="/services#selected-work"><Arrow direction="left" /> All work</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
