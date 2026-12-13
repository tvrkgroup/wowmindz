import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Arrow from "@/components/Arrow";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { getSiteConfig } from "@/lib/site-config";
import { getTemplateFeatureFlags } from "@/config/template-config";
import { pageMetadata } from "@/lib/seo";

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
      <Nav />
      <main>
        <section className="container studio-intro">
          <div>
            <p className="eyebrow">About {config.schoolNameShort}</p>
            <h1>A studio for digital products.</h1>
            <p>
              <a className="studio-founder" href="https://thrivikram.in/">Thrivikram R Krishnaa</a>{" "}
              founded {config.schoolName}, a remote-first studio based in Coimbatore, India.
              He develops LexaMent, our suite of management tools. We also design websites,
              build apps and automate everyday work for businesses.
            </p>
            {flags.enableAcademicsPage && <Link href="/services" className="button">Explore Services <Arrow /></Link>}
          </div>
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
