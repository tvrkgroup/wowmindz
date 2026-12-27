import Link from "next/link";
import { divisions } from "@/content/lexament";
import { lexaMentUrl } from "@/content/portfolio";
import Arrow from "./Arrow";
import styles from "./LexaProduct.module.css";

export function LexaMark() {
  return (
    <svg width="42" height="33" viewBox="0 -2 190 148" aria-hidden="true" fill="currentColor">
      <path opacity=".68" d="M60 143 97 103H160Q165 103 167 108L179 130Q182 143 171 143Z" />
      <path d="M64 72 127 3Q130 0 133 0H171Q186 1 176 15L125 72ZM56 81H116L60 143H18Q5 143 12 130Z" />
    </svg>
  );
}

export default function LexaProduct({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const Heading = compact ? "h2" : "h1";
  return (
    <section id={compact ? "products" : "lexament"} data-flow className={`container ${className}`} aria-labelledby="lexa-title">
      <div className={compact ? styles.panel : styles.hero}>
        <div>
          <p className="eyebrow">{compact ? "Our products" : "Software by WowMindz"}</p>
          <Heading id="lexa-title">LexaMent</Heading>
          <p className={styles.copy}>
            {compact ? "Management software for schools, hospitals, construction sites, hotels and restaurants. Find the right workspace for your team."
              : "From a student’s first class to a guest’s final bill, our software helps teams manage the work behind each day."}
          </p>
          <div className={styles.actions}>
            {compact ? <Link className="button" href="/lexament">Explore LexaMent <Arrow /></Link> : <>
              <a className="button" href="#industries">Find your workspace <Arrow direction="down" /></a>
              <a className="text-link" href={lexaMentUrl}>Open platform <Arrow direction="up-right" /></a>
            </>}
          </div>
        </div>
        <nav className={styles.map} aria-label="LexaMent divisions">
          <div className={styles.core}><LexaMark /></div>
          {divisions.map(({name, label, color, path}) => (
            <a key={path} style={{color}} href={(compact ? "/lexament" : "") + "#" + path}>
              <LexaMark />
              <span>{name}<small>{label}</small></span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
