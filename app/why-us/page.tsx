import type { Metadata } from "next";
import Link from "next/link";
import Arrow from "@/components/Arrow";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { getTemplateFeatureFlags } from "@/config/template-config";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import ScrollArtwork from "./ScrollArtwork";
import styles from "./why-us.module.css";

export const metadata: Metadata = {
  title: "Why Us | WowMindz Technologies",
  description: "How WowMindz designs websites and software around real customer decisions and the work your team does next.",
};

const principles = [
  {
    title: "Design around a decision.",
    body: "A family choosing a builder wants to know who will handle each stage of their home. On the Thrivikram Property Developers site, we show how the team works from the first drawing to the final walkthrough, before asking anyone to get in touch.",
  },
  {
    title: "Test the smallest useful version.",
    body: "Before investing in a full booking system, try booking one session on a phone. Can a customer pick a time, change it and see a confirmation? Walking through a prototype together lets us catch expensive mistakes while they’re still easy to fix.",
  },
  {
    title: "Follow the enquiry all the way through.",
    body: "A contact form is only useful if the right person sees the message. We look at where the enquiry goes, who owns the reply and what your team needs to know. Sometimes the best solution is connecting tools you already use.",
  },
  {
    title: "Make room for everyday changes.",
    body: "A new service, a revised price or a change in opening hours shouldn’t mean rebuilding a page. We identify what your team needs to edit regularly and design the controls around those updates.",
  },
];

function StudioLayers() {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 440" className={styles.layers} fill="none">
      <defs>
        <linearGradient id="plane" x1="0" y1="0" x2="0.75" y2="1">
          <stop stopColor="var(--brand-400)" stopOpacity=".42" />
          <stop offset=".55" stopColor="var(--brand-600)" stopOpacity=".09" />
          <stop offset="1" stopColor="var(--brand-700)" stopOpacity=".32" />
        </linearGradient>
        <path id="sheet" d="M47 128 241 33 Q260 24 279 33 L473 128 Q492 138 473 148 L279 243 Q260 252 241 243 L47 148 Q28 138 47 128Z" />
        <pattern id="draft" width="64" height="32" patternUnits="userSpaceOnUse">
          <path d="M0 0 64 32M64 0 0 32" stroke="currentColor" strokeWidth=".6" opacity=".38" />
        </pattern>
      </defs>
      <g className={styles.guides} stroke="currentColor" opacity=".5" strokeDasharray="3 5">
        <path d="M42 138v152M478 138v152M260 248v152M260 30v152" />
      </g>
      {[152, 76, 0].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <g className={y === 0 ? styles.topPlane : y === 152 ? styles.basePlane : undefined}>
            <use href="#sheet" y="5" fill="var(--night)" fillOpacity=".75" stroke="currentColor" strokeOpacity=".5" />
            <use href="#sheet" fill="url(#plane)" stroke="currentColor" strokeWidth="1.3" />
            {y === 152 ? <use href="#sheet" fill="url(#draft)" /> : y === 76 ? (
              <g stroke="currentColor" strokeWidth="1.5">
                <path d="M90 140 230 210 360 145 318 124 410 78M136 115l100 50 170-85" />
                <circle cx="230" cy="210" r="4" fill="currentColor" />
                <circle cx="236" cy="165" r="4" fill="currentColor" />
              </g>
            ) : (
              <image href="/assets/branding/logo.svg" x="168" y="53" width="184" height="158"
                transform="translate(0 44) scale(1 .68)" className={styles.mark} />
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}

export default async function WhyUsPage() {
  await enforcePageVisibility("whyUs");
  const config = await getSiteConfig();
  const { enableAcademicsPage, enableInquiryForm } = getTemplateFeatureFlags(config);
  return (
    <div>
      <Nav />
      <main className="container">
        <section className={styles.hero}>
          <div>
            <p className="eyebrow">Why WowMindz</p>
            <h1>What happens <em>after the click?</em></h1>
            <p className={styles.lead}>
              Your customer sends an enquiry. Who gets it, how quickly can they respond, and what does the customer see next?
              We design the website and the tools behind it together, so both sides of that exchange work.
            </p>
            {enableAcademicsPage && <Link href="/services#selected-work" className="text-link">See our work <Arrow /></Link>}
          </div>
          <ScrollArtwork><StudioLayers /></ScrollArtwork>
        </section>
        <section className={styles.reasons} aria-labelledby="why-heading">
          <div>
            <p className="eyebrow">Working together</p>
            <h2 id="why-heading">What that means for your project</h2>
          </div>
          <div>
            {principles.map((item, index) => (
              <article key={item.title} data-reveal="principle">
                <span aria-hidden="true">0{index + 1}</span>
                <div><h3>{item.title}</h3><p>{item.body}</p></div>
              </article>
            ))}
          </div>
        </section>
        <section className={styles.outro}>
          <h2>Where does your team lose time?</h2>
          <Link className="button" href={enableInquiryForm ? "/contact" : `mailto:${config.contactEmail}`}>
            Tell us about it <Arrow direction="up-right" />
          </Link>
        </section>
      </main>
      <Footer />
    </div>
  );
}
