import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import RoadformProduct from "@/components/RoadformProduct";
import DonnaProduct from "@/components/DonnaProduct";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import { brandLogo } from "@/config/template-config";
import { capabilities } from "@/content/home-content";
import { lexaMentUrl, portfolio } from "@/content/portfolio";
import WorkShowcase from "@/components/projects/WorkShowcase";
import Arrow from "@/components/Arrow";
import styles from "./services.module.css";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/services",
  "Services & Products",
  "Explore WowMindz websites, apps and automation, LexaMent and its EdLexa, MedLexa and BldLexa divisions, and Donna Desk for Mac and Windows 11.",
);

const divisions = [
  {
    name: "EdLexa",
    label: "Education",
    status: "Available now",
    icon: "m2 8 10-5 10 5-10 5L2 8Zm4 2v6q6 5 12 0v-6m4-2v9",
    description: "Manage a school, college or academy with campus records, courses, assessments and live quizzes.",
    path: "edlexa",
  },
  {
    name: "MedLexa",
    label: "Healthcare",
    status: "Early access",
    icon: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
    description: "A hospital workspace for reception, clinical teams and administrators to coordinate patient visits.",
    path: "medlexa",
  },
  {
    name: "BldLexa",
    label: "Construction",
    status: "Early access",
    icon: "M2 21h20M4 21V6l10-3v18m0-12 6 2v10M8 9h2m-2 4h2m-2 4h2",
    description: "A project workspace for field teams and engineers to organise site work, drawings and costs.",
    path: "bldlexa",
  },
];

const products = [
  {
    name: "CourseLexa",
    description: "Build courses, publish lessons and track progress in a branded academy.",
    path: "courselexa",
  },
  {
    name: "QuizLexa",
    description: "Organise question banks, sell mock tests and review assessment reports.",
    path: "quizlexa",
  },
  {
    name: "TikLexa",
    description: "Host a live quiz and let participants join the session with a six-digit code.",
    path: "edlexa/tiklexa",
  },
];

export default async function ServicesPage() {
  await enforcePageVisibility("academics");
  const config = await getSiteConfig();
  const work = portfolio(config.projects);

  return (
    <div>
      <Nav />
      <main className={styles.services}>
        <section
          className={`container ${styles.hero}`}
          aria-labelledby="services-title"
        >
          <div>
            <p className="eyebrow">Services &amp; products</p>
            <h1 id="services-title">
              Digital services.
              <br />
              <em>Built around you.</em>
            </h1>
            <p className={styles.intro}>
              We build websites, apps and tools for the way your team works. Explore our client projects, LexaMent and Donna Desk for Mac and Windows.
            </p>
            <div className={styles.actions}>
              <Link href="/contact" className="button">
                Let&apos;s build together <Arrow />
              </Link>
              <a href="#selected-work" className={styles.textLink}>
                Explore our work <Arrow />
              </a>
            </div>
          </div>
          <nav className={styles.brandObject} aria-label="Service orbit">
            <div className={styles.rings} aria-hidden="true">
              <div className={styles.orbit} />
              <div className={styles.orbitInner} />
            </div>
            <span className={styles.objectLabel}>Ideas, connected.</span>
            <div className={styles.core}>
              <img src={brandLogo(config.logoPath)} alt="" />
            </div>
            <a href="#websites" className={`${styles.node} ${styles.nodeWeb}`}>
              01 / Websites
            </a>
            <a
              href="#management"
              className={`${styles.node} ${styles.nodeLearn}`}
            >
              02 / LexaMent
            </a>
            <a href="#next" className={`${styles.node} ${styles.nodeSystems}`}>
              03 / EdLexa
            </a>
            <span className={styles.objectFoot}>Involve. Solve. Evolve.</span>
          </nav>
        </section>

        <nav
          className={`container ${styles.index}`}
          aria-label="Explore services"
        >
          <a href="#websites">
            <span>01</span> Websites &amp; services <Arrow />
          </a>
          <a href="#management">
            <span>02</span> LexaMent <Arrow />
          </a>
          <a href="#next">
            <span>03</span> EdLexa tools <Arrow />
          </a>
          <a href="#donna-desk">
            <span>04</span> Donna Desk <Arrow />
          </a>
          <a href="#roadform"><span>05</span> Roadform <Arrow /></a>
        </nav>

        <section
          id="websites"
          data-flow
          className={`container ${styles.serviceSection}`}
          aria-labelledby="web-title"
        >
          <p className={styles.kicker}>01 / Website development</p>
          <div className={styles.webLayout}>
            <div>
              <h2 id="web-title">
                Your business. A better digital presence.
              </h2>
              <p className={styles.description}>
                A website should make your business easier to understand, trust,
                and reach. We bring thoughtful design and practical development
                together to make that happen.
              </p>
              <Link href="/contact" className={styles.textLink}>
                Discuss your website <Arrow />
              </Link>
            </div>
            <div className={styles.deliverables}>
              {[
                [
                  "01",
                  "Designed around your brand",
                  "A clear visual identity, purposeful content, and a distinct first impression.",
                ],
                [
                  "02",
                  "Built for every screen",
                  "Responsive experiences with considered navigation and readable content.",
                ],
                [
                  "03",
                  "Made to grow with you",
                  "From business websites to custom platforms, shaped around what you need next.",
                ],
              ].map(([number, title, text]) => (
                <div key={number}>
                  <span>{number}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="selected-work"
          data-flow
          className={`container ${styles.serviceSection}`}
          aria-labelledby="work-title"
        >
          <div className={styles.sectionIntro}>
            <div>
              <p className={styles.kicker}>Selected work</p>
              <h2 id="work-title">Websites and platforms.</h2>
            </div>
            <p>
              Visit our live projects and see what we’re building next.
            </p>
          </div>
          <WorkShowcase items={[...work.featured, ...work.additional]} list />
          <div className={styles.moreHeading}>
            <h3>More services</h3>
            <Link href="/contact" className="text-link">Get in touch <Arrow /></Link>
          </div>
          <div className={styles.moreServices}>
            {capabilities.slice(1).map(({ title, description, anchor }) => (
              <article id={anchor} key={anchor} className="card info-card">
                <h4>{title}</h4>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          id="management"
          data-flow
          className={`container ${styles.serviceSection}`}
          aria-labelledby="lms-title"
        >
          <div className={styles.sectionIntro}>
            <div>
              <p className={styles.kicker}>02 / Management platform</p>
              <h2 id="lms-title">Meet LexaMent.</h2>
              <p className={styles.description}>One modular platform from WowMindz, with a dedicated workspace for each industry.</p>
            </div>
            <a href={lexaMentUrl} className="button" target="_blank" rel="noopener noreferrer">
              Explore LexaMent <Arrow direction="up-right" />
            </a>
          </div>
          <div className={styles.divisions}>
            {divisions.map((division) => (
              <a key={division.name} className={styles.division} data-interactive-surface
                href={lexaMentUrl + division.path} target="_blank" rel="noopener noreferrer">
                <div className={styles.divisionHead}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d={division.icon} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
                  </svg>
                  <span className={division.status === "Available now" ? styles.status : styles.upcomingStatus}>
                    {division.status}
                  </span>
                </div>
                <h3>{division.name}</h3>
                <span className={styles.industry}>{division.label}</span>
                <p>{division.description}</p>
                <span className={styles.open}>Explore {division.name} <Arrow direction="up-right" /></span>
              </a>
            ))}
          </div>
        </section>

        <section
          id="next"
          data-flow
          className={`container ${styles.serviceSection}`}
          aria-labelledby="tools-title"
        >
          <div id="learning" className={styles.sectionIntro}>
            <div>
              <p className={styles.kicker}>03 / Inside EdLexa</p>
              <h2 id="tools-title">Tools for education.</h2>
            </div>
            <p>Run a campus, plan a course, assess progress or bring a whole room into a live quiz.</p>
          </div>
          <div className={styles.tools}>
            <Link href="/campuslexa">
              <h3>CampusLexa</h3>
              <p>School and college ERP for admissions, attendance, assignment submissions, results and fees.</p>
              <Arrow />
            </Link>
            {products.map((product) => (
              <a key={product.name} href={lexaMentUrl + product.path} target="_blank" rel="noopener noreferrer">
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <Arrow direction="up-right" />
              </a>
            ))}
          </div>
          <p className={styles.productNote}>
            EdLexa certificates are available for eligible CourseLexa courses and QuizLexa assessments.
          </p>
          <aside className={styles.assistance} aria-label="EdLexa shared assistance">
            <h3>Lexa AI for EdLexa</h3>
            <p>Get free guidance across EdLexa. Advanced task-based tools with transparent credit usage are planned.</p>
            <div className={styles.actions}>
              <a className={styles.textLink} href={lexaMentUrl + "sign-in"} target="_blank" rel="noopener noreferrer">Open workspace <Arrow direction="up-right" /></a>
              <a className={styles.textLink} href={lexaMentUrl + "academies"} target="_blank" rel="noopener noreferrer">Find an academy <Arrow direction="up-right" /></a>
              <a className={styles.textLink} href={lexaMentUrl + "help"} target="_blank" rel="noopener noreferrer">Get help <Arrow direction="up-right" /></a>
            </div>
          </aside>
        </section>

        <DonnaProduct className={styles.product} />
        <RoadformProduct className={styles.product} />
        <section data-flow className={`container ${styles.outro}`}>
          <div className={styles.closing}>
            <div>
              <p className={styles.kicker}>Built around your next move</p>
              <h2>Have a different system in mind?</h2>
              <p>
                Tell us about your workflow, your challenge, or your idea.
                Let&apos;s explore what we can build together.
              </p>
            </div>
            <Link href="/contact" className="button">
              Start a conversation <Arrow />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
