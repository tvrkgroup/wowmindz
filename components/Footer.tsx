import Link from "next/link";
import { getSiteConfig } from "@/lib/site-config";
import { getPrimaryNavigation, getFooterQuickLinks } from "@/config/page-registry";
import { brandLogo } from "@/config/template-config";
import { templateFooterHours } from "@/content/page-content";
import { capabilities } from "@/content/home-content";
import Arrow from "./Arrow";
import { LINKEDIN_URL } from "@/lib/seo";

export default async function Footer() {
  const config = await getSiteConfig();
  const links = Array.from(new Set([...getPrimaryNavigation(config), ...getFooterQuickLinks(config)]));
  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link href="/" className="footer-brand">
              <img className="logo-image" src={brandLogo(config.logoPath)} alt="" />
              {config.schoolName}
            </Link>
            {config.address && (templateFooterHours.mapLink ?
              <a href={templateFooterHours.mapLink}>{config.address}</a> : <p>{config.address}</p>)}
            <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
            <a href={`tel:${config.contactPhone.replace(/[^\d+]/g, "")}`}>{config.contactPhone}</a>
          </div>
          <div>
            <h4>Studio</h4>
            {links.map((link) => <Link key={link.key} href={link.href}>{link.label}</Link>)}
            <a href="/lexa">Lexa for Mac and Windows</a>
            <a href="/donna-desk">Donna Desk for Mac and Windows</a>
            <a href="/roadform">Roadform for iPhone</a>
            <a href={LINKEDIN_URL}>LinkedIn</a>
          </div>
          {links.some((link) => link.key === "academics") && (
            <div>
              <h4>Services</h4>
              <Link href="/campuslexa">CampusLexa school and college ERP</Link>
              {capabilities.map((item) => (
                <Link key={item.anchor} href={`/services#${item.anchor}`}>{item.title}</Link>
              ))}
              <Link href="/lexament">LexaMent management software</Link>
            </div>
          )}
          <div>
            <h4>Working hours</h4>
            {templateFooterHours.hours.map((slot) => <p key={slot}>{slot}</p>)}
          </div>
        </div>
        <div className="footer-bottom">
          <span>{templateFooterHours.copyright}</span>
          <Link href="/workplace-policy">Workplace policy</Link>
          <a href="#top" aria-label="Back to top">Back to top <Arrow direction="up" /></a>
        </div>
      </div>
    </footer>
  );
}
