import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Arrow from "@/components/Arrow";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import { getTemplateFeatureFlags } from "@/config/template-config";
import { lexaMentUrl } from "@/content/portfolio";
import { aboutSchema, COMPANY_PROFILES, FOUNDER as founder, FOUNDED, pageMetadata } from "@/lib/seo";
import styles from "./company.module.css";

export const metadata = pageMetadata(
  "/about",
  "About the Studio & Founder",
  "Meet founder Thrivikram R Krishnaa and see how our Coimbatore studio builds LexaMent, custom apps, websites and workflow automation.",
);

const process = [
  { title: "Involve.", text: "We start with the people doing the work. We map the steps they take today and where they lose time." },
  { title: "Solve.", text: "We prototype the most important task first. Trying a real workflow tells us what to change before we build the rest." },
  { title: "Evolve.", text: "After launch, we use feedback to simplify the product, improve performance and decide what to build next." },
];

export default async function AboutPage() {
  await enforcePageVisibility("about");
  const config = await getSiteConfig();
  const flags = getTemplateFeatureFlags(config);
  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutSchema(config)).replace(/</g, "\\u003c") }}
      />
      <Nav />
      <main>
        <section className="container studio-intro">
          <div>
            <p className="eyebrow">About {config.schoolNameShort}</p>
            <h1>A studio for digital products.</h1>
            <p>
              <a className="studio-founder" href={founder.url}>{founder.name}</a>{" "}
              founded {config.schoolName}, a remote-first studio based in Coimbatore, India.
              He develops LexaMent, our suite of management tools. We also design websites,
              build apps and automate everyday work for businesses.
            </p>
            {flags.enableAcademicsPage && <Link href="/services" className="button">Explore Services <Arrow /></Link>}
          </div>
        </section>
        <section id="company" aria-labelledby="company-name" className={`container card ${styles.company}`}>
          <div>
            <div className={styles.identity}>
              <img src="/assets/branding/mark-512.png" width="72" height="72" alt="" />
              <div>
                <h2 id="company-name">{config.schoolName}</h2>
                <p>Software company</p>
              </div>
            </div>
            <div className={styles.links}>
              {flags.enableInquiryForm ? (
                <Link className="button secondary" href="/contact">Contact us <Arrow /></Link>
              ) : (
                <Link className="button secondary" href="/">Visit homepage <Arrow /></Link>
              )}
              {COMPANY_PROFILES.map(({ label, url }) => (
                <a key={url} href={url} className="text-link">{label} <Arrow direction="up-right" /></a>
              ))}
            </div>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Based in</dt>
              <dd>Coimbatore, Tamil Nadu, India</dd>
            </div>
            <div>
              <dt>Founded</dt>
              <dd>{FOUNDED}</dd>
            </div>
            <div>
              <dt>Founder</dt>
              <dd><a href={founder.url}>{founder.name} <Arrow direction="up-right" /></a></dd>
            </div>
            <div>
              <dt>Online services</dt>
              <dd>Websites, apps and workflow automation</dd>
            </div>
            <div>
              <dt>Platform</dt>
              <dd><a href={lexaMentUrl}>LexaMent <Arrow direction="up-right" /></a></dd>
            </div>
          </dl>
        </section>
        <section className="container section" data-flow>
          <p className="eyebrow">Our approach</p>
          <h2>How we work</h2>
          <div className="grid grid-3 process">
            {process.map((step, i) => (
              <article key={step.title} className="card info-card">
                <span>0{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
          <Link href="/workplace-policy" className="text-link">Our remote workplace policy <Arrow /></Link>
        </section>
      </main>
      <Footer />
    </div>
  );
}
