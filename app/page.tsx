import Link from "next/link";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import Arrow from "@/components/Arrow";
import StudioHero from "@/components/StudioHero";
import { getSiteConfig } from "@/lib/site-config";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { capabilities, featuredWork } from "@/content/home-content";
import { getTemplateFeatureFlags } from "@/config/template-config";
import styles from "./home.module.css";

export default async function Home() {
  await enforcePageVisibility("home");
  const config = await getSiteConfig();
  const { enableAcademicsPage: services, enableAboutPage: about, enableInquiryForm: contact } =
    getTemplateFeatureFlags(config);

  return (
    <div>
      <Nav />
      <main>
        <StudioHero />
        <section id="capabilities" className={`container ${styles.section}`}>
          <div className={styles.heading}>
            <div>
              <p className="eyebrow">Our capabilities</p>
              <h2>What we build</h2>
            </div>
            {services && <Link className="text-link" href="/services">All services <Arrow /></Link>}
          </div>
          <div className={styles.tiles}>
            {capabilities.map((item) => {
              const body = <>
                <div className={styles.icons}>
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d={item.icon} stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {services && <Arrow direction="up-right" />}
                </div>
                <h3>{item.title}</h3><p>{item.description}</p>
              </>;
              return services ? (
                <Link key={item.anchor} className={styles.tile} href={`/services#${item.anchor}`}>{body}</Link>
              ) : <article key={item.anchor} className={styles.tile}>{body}</article>;
            })}
          </div>
        </section>
        {services && (
          <section className={`container ${styles.work}`}>
            <div>
              <p className="eyebrow">Selected work</p>
              <h2>Out in the world</h2>
              <Link className="text-link" href="/services#selected-work">View project details <Arrow /></Link>
            </div>
            <div>
              {featuredWork.map((project) => (
                <a key={project.domain} className={styles.workLink} href={`https://${project.domain}/`}
                  target="_blank" rel="noopener noreferrer">
                  <h3>{project.title}</h3><span>{project.type}</span><Arrow direction="up-right" />
                </a>
              ))}
            </div>
          </section>
        )}
        <section className={`container ${styles.platform}`}>
          <p className="eyebrow">Our platform</p>
          <h2>LexaMent</h2>
          <p>One modular management platform. Start with EdLexa to create courses, run assessments and track learner progress.</p>
          <div className={styles.actions}>
            <a className="button" href="https://lms.wowmindz.com/">Explore LexaMent <Arrow direction="up-right" /></a>
            {services && <Link className="text-link" href="/services#management">See all divisions <Arrow /></Link>}
          </div>
        </section>
        <section className={`container ${styles.end}`}>
          <div>
            <p className="eyebrow">Work with us</p>
            <h2>What are you building?</h2>
          </div>
          <div className={styles.actions}>
            {about && <Link className="text-link" href="/about">About the studio <Arrow /></Link>}
            <Link className="button secondary" href={contact ? "/contact" : `mailto:${config.contactEmail}`}>
              Start a conversation <Arrow direction="up-right" />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
