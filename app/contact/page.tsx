import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import InquiryForm from "@/components/InquiryForm";
import { inquirySiteKey } from "@/lib/inquiry-protection";
import { enforcePageVisibility } from "@/lib/page-visibility";
import { contactPageContent } from "@/content/page-content";
import { getSiteConfig } from "@/lib/site-config";
import Arrow from "@/components/Arrow";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/contact",
  "Contact",
  "Talk to WowMindz Technologies in Coimbatore about a website, app, automation project or the LexaMent platform.",
);

export default async function ContactPage() {
  await enforcePageVisibility("contact");
  const config = await getSiteConfig();
  return (
    <div>
      <Nav />
      <main className="container contact-layout">
        <section className="contact-info">
          <div className="contact-intro">
            <p className="eyebrow">Contact us</p>
            <h1>Let&apos;s talk.</h1>
            <p>Planning a website, building an app or looking to automate a workflow? Tell us what you have in mind.</p>
          </div>
          <div className="contact-methods">
            <a href={`mailto:${config.contactEmail}`}>{config.contactEmail} <Arrow direction="up-right" /></a>
            <a href={`tel:${config.contactPhone.replace(/[^\d+]/g, "")}`}>{config.contactPhone} <Arrow direction="up-right" /></a>
          </div>
          <h2>Working hours</h2>
          {contactPageContent.visitHours.map((slot) => <p key={slot}>{slot} IST</p>)}
          {config.address && (
            <p>{contactPageContent.mapLink ? <a href={contactPageContent.mapLink}>{config.address}</a> : config.address}</p>
          )}
          {contactPageContent.mapEmbedUrl && (
            <iframe src={contactPageContent.mapEmbedUrl} width="100%" height="300"
              loading="lazy" referrerPolicy="no-referrer-when-downgrade" title="Office location" />
          )}
        </section>
        <section className="card contact-form-card" id="inquiry">
          <h2>Send a message</h2>
          <InquiryForm siteKey={inquirySiteKey()} />
        </section>
      </main>
      <Footer />
    </div>
  );
}
