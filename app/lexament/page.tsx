import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Arrow from "@/components/Arrow";
import LexaProduct, { LexaMark } from "@/components/LexaProduct";
import { divisions, education, tools } from "@/content/lexament";
import { lexaMentUrl } from "@/content/portfolio";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { pageMetadata } from "@/lib/seo";
import styles from "./lexament.module.css";

export const metadata = pageMetadata(
  "/lexament", "LexaMent management software",
  "Explore WowMindz software for education, hospitals, construction, hotels and restaurants, plus tools for payroll, events, fieldwork and billing.",
);

export default async function LexaMentPage() {
  await enforcePageVisibility("academics");
  return (
    <div>
      <Nav />
      <main>
        <LexaProduct />
        <section className={`container ${styles.section}`} id="industries" aria-labelledby="industry-title">
          <p className="eyebrow">Five industries</p>
          <div className={styles.heading}>
            <h2 id="industry-title">Where do you work?</h2>
            <a className="text-link" href="#tools">Browse all team tools <Arrow direction="down" /></a>
          </div>
          {divisions.map(({name, label, color, path, description, example, features}) => (
            <article id={path} key={path} className={styles.division}>
              <div>
                <p className={styles.industry} style={{color}}><LexaMark /> {label}</p>
                <h3>{name}</h3>
                <a className="text-link" href={lexaMentUrl + path}>Explore {name} <Arrow direction="up-right" /></a>
              </div>
              <div>
                <p className={styles.lead}>{description}</p>
                <p className={styles.body}>{example}</p>
                {path === "edlexa" ?
                  <>
                  <div className={styles.education}>
                    {education.map(tool => (
                      <a href={lexaMentUrl + tool.path} key={tool.path}>
                        <strong>{tool.name}<Arrow direction="up-right" /></strong>
                        <span>{tool.description}</span>
                      </a>
                    ))}
                  </div>
                  <Link className="text-link" href="/campuslexa">Explore school and college ERP <Arrow /></Link>
                  </> :
                  <ul className={styles.features}>{features.map(item => <li key={item}>{item}</li>)}</ul>
                }
              </div>
            </article>
          ))}
        </section>
        <section id="tools" className={`container ${styles.section}`} aria-labelledby="tools-title">
          <p className="eyebrow">More from LexaMent</p>
          <h2 id="tools-title">Tools for everyday work</h2>
          <p className={styles.body}>Choose a task to see the tools we offer. Sign in to open your workspace.</p>
          <div className={styles.directory}>
            {tools.map(({group, items}) => (
              <details key={group}>
                <summary>{group}<Arrow direction="down" /></summary>
                {items.map(([name, path, description]) => (
                  <a key={path} href={lexaMentUrl + path}>
                    <strong>{name}</strong><span>{description}</span><Arrow direction="up-right" />
                  </a>
                ))}
              </details>
            ))}
          </div>
        </section>
        <section className={`container ${styles.contact}`}>
          <div>
            <h2>Which tools fit your team?</h2>
            <p className={styles.body}>Tell us what you manage today and where work slows down.</p>
          </div>
          <Link href="/contact?product=lexament" className="button">Talk to WowMindz <Arrow /></Link>
        </section>
      </main>
      <Footer />
    </div>
  );
}
