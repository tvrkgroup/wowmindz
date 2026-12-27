import Link from "next/link";
import Footer from "@/components/Footer";
import RoadformProduct from "@/components/RoadformProduct";
import LexaProduct from "@/components/LexaProduct";
import LexaDesktopProduct from "@/components/LexaDesktopProduct";
import DonnaProduct from "@/components/DonnaProduct";
import Nav from "@/components/Nav";
import Arrow from "@/components/Arrow";
import CampusProduct from "@/components/CampusProduct";
import StudioHero from "@/components/StudioHero";
import { getSiteConfig } from "@/lib/site-config";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { capabilities } from "@/content/home-content";
import { portfolio } from "@/content/portfolio";
import WorkShowcase from "@/components/projects/WorkShowcase";
import { getTemplateFeatureFlags } from "@/config/template-config";
import styles from "./home.module.css";
import { homeDescription, homeSchema, pageMetadata } from "@/lib/seo";

export const metadata = {
  ...pageMetadata("/", "Websites, Apps & Automation", homeDescription),
  verification: { google: "9wjMeLdWqxQxVdXCKPZc6ggBAJfiMR5TPn7XVC3l_nE" },
};

export default async function Home() {
  await enforcePageVisibility("home");
  const config = await getSiteConfig();
  const { enableAcademicsPage: services, enableAboutPage: about, enableInquiryForm: contact } =
    getTemplateFeatureFlags(config);

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeSchema(config)).replace(/</g, "\\u003c") }}
      />
      <Nav />
      <main>
        <StudioHero />
        <section id="capabilities" data-flow className={`container ${styles.section}`}>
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
                <Link key={item.anchor} data-reveal className={styles.tile} href={`/services#${item.anchor}`}>{body}</Link>
              ) : <article key={item.anchor} data-reveal className={styles.tile}>{body}</article>;
            })}
          </div>
        </section>
        {services && <LexaProduct compact className={styles.section} />}
        {services && <CampusProduct className={styles.section} />}
        <LexaDesktopProduct className={styles.section} />
        <DonnaProduct className={styles.section} />
        <RoadformProduct className={styles.section} />
        {services && (
          <section data-flow className={`container ${styles.section}`} aria-labelledby="portfolio-title">
            <div className={styles.heading}>
              <div>
                <p className="eyebrow">Portfolio</p>
                <h2 id="portfolio-title">Selected work</h2>
              </div>
              <Link className="text-link" href="/services#selected-work">View all work <Arrow /></Link>
            </div>
            <WorkShowcase items={portfolio(config.projects).featured} />
          </section>
        )}
        <section data-flow className={`container ${styles.end}`}>
          <div className={styles.invitation}>
            <div className={styles.landscape} aria-hidden="true" />
            <p className="eyebrow">Work with us</p>
            <h2>What are you building?</h2>
            <div className={styles.actions}>
              <Link className="button" href={contact ? "/contact" : `mailto:${config.contactEmail}`}>
                Start a conversation <Arrow direction="up-right" />
              </Link>
              {about && <Link className="text-link" href="/about#company">Company profile <Arrow /></Link>}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
