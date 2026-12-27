import Image from "next/image";
import Link from "next/link";
import Arrow from "@/components/Arrow";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { getTemplateFeatureFlags } from "@/config/template-config";
import { lexaMentUrl } from "@/content/portfolio";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { getSiteConfig } from "@/lib/site-config";
import styles from "./campus.module.css";

const campus = lexaMentUrl + "edlexa/campuslexa";
const description = "CampusLexa is a school and college ERP by WowMindz. Manage admissions, attendance, assignment submissions, exams, report cards and fee records in EdLexa.";
const meta = pageMetadata("/campuslexa", "CampusLexa | School & College ERP", description);
const dashboard = "/campuslexa/dashboard.png";
const image = SITE_URL + dashboard;
const alt = "CampusLexa owner dashboard showing the timetable, open assignments, notices and outstanding fees";

export const metadata = {
  ...meta,
  openGraph: { ...meta.openGraph, images: [{ url: image, width: 1440, height: 979, alt }] },
  twitter: { ...meta.twitter, images: [image] },
};

const software = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CampusLexa",
  description,
  url: SITE_URL + "/campuslexa",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  screenshot: image,
  publisher: { "@type": "Organization", name: "WowMindz Technologies", "@id": SITE_URL + "/#organization" },
};

const workflow = [
  ["Set the assignment", "Teachers attach the brief, set a deadline and show how each part will be marked. They can give an individual student extra time."],
  ["Submit from a phone", "Students can type an answer, share a link or upload a file. For handwritten work, they can arrange up to ten photos in order and submit them as one PDF."],
  ["Return feedback", "Teachers can mark against the rubric or ask for a revision. Students can read the feedback, resubmit and refer back to earlier attempts."],
];

const operations = [
  ["Admissions and enrolment", "Share an application link or enter applications at the office. Review them against class capacity, enrol students and issue ID cards."],
  ["Timetables and attendance", "Schedule lessons, exams and holidays, mark attendance and review leave requests against the same class list."],
  ["Fees and receipts", "Record fees and partial payments, issue receipts and see what each student still owes."],
  ["Campus services", "Track library loans and equipment, assign transport seats and manage hostel rooms."],
];

export default async function CampusLexaPage() {
  await enforcePageVisibility("academics");
  const config = await getSiteConfig();
  const contact = getTemplateFeatureFlags(config).enableInquiryForm
    ? "/contact?product=campuslexa"
    : `mailto:${config.contactEmail}?subject=CampusLexa%20enquiry`;

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(software) }} />
      <Nav />
      <main className={`container ${styles.page}`}>
        <section className={styles.hero} aria-labelledby="campus-title">
          <div>
            <p className="eyebrow">EdLexa by LexaMent</p>
            <h1 id="campus-title">Campus<span>Lexa</span></h1>
            <p className={styles.subtitle}>School and college ERP</p>
            <p className={styles.intro}>
              Manage admissions, attendance and fees in the same place where students submit assignments and teachers share results.
            </p>
            <div className={styles.actions}>
              <a className="button" href={campus}>Open CampusLexa <Arrow direction="up-right" /></a>
              <Link href={contact} className="text-link">Talk to WowMindz <Arrow /></Link>
            </div>
          </div>
          <div className={styles.campus} aria-hidden="true" />
        </section>

        <section data-flow className={styles.audiences} aria-label="Schools and colleges">
          <div>
            <h2>For schools</h2>
            <p>Organise classes and sections, take attendance and publish report cards. Linked parents and guardians can follow their child’s attendance and see released results.</p>
          </div>
          <div>
            <h2>For colleges</h2>
            <p>Set up semesters, offer electives and approve subject registrations. Track registered credits and keep academic records together across terms.</p>
          </div>
        </section>

        <section data-flow className={styles.assignments} aria-labelledby="assignments">
          <div>
            <p className="eyebrow">Assignments</p>
            <h2 id="assignments">From a notebook page to a graded submission.</h2>
            <ol className={styles.steps}>
              {workflow.map(([title, detail]) => (
                <li key={title}><h3>{title}</h3><p>{detail}</p></li>
              ))}
            </ol>
          </div>
          <figure>
            <Image unoptimized src={dashboard} width={1440} height={979} alt={alt} />
            <figcaption>Campus owner view with example records</figcaption>
          </figure>
        </section>

        <section data-flow className={styles.office} aria-labelledby="office">
          <div>
            <p className="eyebrow">Campus office</p>
            <h2 id="office">Beyond the classroom.</h2>
          </div>
          <div>
            {operations.map(([title, detail]) => (
              <details key={title}>
                <summary>{title}<Arrow direction="down" /></summary>
                <p>{detail}</p>
              </details>
            ))}
          </div>
        </section>

        <section data-flow className={styles.start} aria-labelledby="start">
          <h2 id="start">Set up or join a campus.</h2>
          <p>Sign in with your verified Lexa ID. Under My campuses, choose Create a campus or accept an invitation from your school or college.</p>
          <div className={styles.actions}>
            <a href={campus} className="button">Open CampusLexa <Arrow direction="up-right" /></a>
            <a href={lexaMentUrl + "help#campus-access"} className="text-link">Read the setup guide <Arrow direction="up-right" /></a>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
