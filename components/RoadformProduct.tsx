import Link from "next/link";
import type { Metadata } from "next";
import Arrow from "./Arrow";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import s from "./RoadformProduct.module.css";

const sections = {
  overview: {
    name: "Overview", href: "/roadform", heading: "Roadform",
    title: "Roadform for iPhone | A private driving logbook",
    lead: "A private logbook for every car you drive. Replay a favourite road, follow the cost of ownership and make a story from the journey.",
    screen: "drive", alt: "Roadform on iPhone showing a silver Aster GT, the drive map and automatic recording settings",
    intro: "One garage. Every drive.",
    paragraphs: [
      ["Start when you set off", "Turn on drive detection once. When you park, pick the car you drove, save the decision for later or discard a passenger trip."],
      ["Remember the road", "Follow the route point by point. Check elevation and speed, revisit a saved spot or compare a familiar journey with earlier drives."],
      ["Keep the keys to your data", "Your logbook lives on your iPhone. You choose when to share a story, a workshop request or a protected backup."],
    ],
    second: "review", secondary: "After parking, Roadform asks which saved car to assign to the drive.",
  },
  drives: {
    name: "Drives & maps", href: "/roadform/drives", heading: "Back to that bend.",
    title: "Roadform drive tracking, maps and route replay",
    lead: "Find a stop before you leave. After the drive, scrub through the route to see exactly where you slowed down, climbed or stopped.",
    screen: "analysis", alt: "A sample drive with a replay slider and a breakdown of distance, time and peak speed",
    intro: "From the first turn to the last stop",
    paragraphs: [
      ["Plan while parked", "Search for fuel, charging, parking or coffee. Save a private pin, preview available driving routes and open Apple Maps for guidance. Search, map tiles and directions depend on connectivity and local coverage."],
      ["Let the phone keep the log", "Optional drive detection uses Always and Precise Location plus Motion & Fitness. It can miss a short trip or its first stretch. For a more complete route, tap Start drive before leaving."],
      ["Read the route", "Compare speed with elevation, replay the GPS trace and review stops. A gap in reception stays visible. Speed is an estimate. Review it when parked."],
      ["Keep the dashboard simple", "On supported CarPlay systems, Trip glance shows a time-stamped reading. A small Live Activity can show trip progress. CarPlay availability varies by vehicle and iOS version."],
    ],
    second: "drive", secondary: "Start a drive, open the map or check automatic recording from one screen.",
  },
  garage: {
    name: "Garage & care", href: "/roadform/garage", heading: "Know each car.",
    title: "Roadform 3D garage, running costs and service history",
    lead: "Give each car its own logbook. See how far it has travelled, what it costs to run and which service is coming up next.",
    screen: "garage", alt: "Roadform garage with a rotatable concept car and ownership tools",
    intro: "A history that stays with the car",
    paragraphs: [
      ["Bring your car into view", "Follow eight camera guides for a photo spin and an approximate 3D shape. A more detailed scan uses overlapping photos on supported devices. The starting model is an original concept car."],
      ["Plan for the next service", "Set mileage and date reminders. Check whether a road trip crosses a service interval. Scan a receipt and review the figures before adding fuel or charging costs."],
      ["Work with a mechanic", "Share a job file, compare a revised quote and record the final bill. The workshop can use the offline Mechanic Desk. You decide who gets each file and arrange payment directly."],
      ["Ask about your vehicle", "Search an imported handbook for the relevant page. Roadform offers guidance for common questions and can use on-device intelligence where available. Have a professional inspect safety concerns."],
    ],
    second: "service", secondary: "Review a workshop request, its status and the car’s maintenance record.",
  },
  stories: {
    name: "Stories & clans", href: "/roadform/stories", heading: "Tell the drive.",
    title: "Roadform driving stories, recaps and car clubs",
    lead: "Turn a memorable drive into a portrait film or a sticker for your own photo. Pick the numbers, crop the route and send it to the people you choose.",
    screen: "story", alt: "A vertical Roadform story with the car, route and selected drive statistics",
    intro: "Make the edit yours",
    paragraphs: [
      ["Pick your highlights", "Choose up to three metrics, change the palette and add a caption. Export a vertical image, a transparent sticker or an eight-second film for Instagram and other apps."],
      ["Share less of the map", "Hide both ends of the route or remove the path entirely. Check for familiar landmarks, faces and number plates before sharing."],
      ["Look back together", "Make a monthly or annual recap. Create a model-based clan and exchange meet invitations through a private shared folder. Only the members you invite need the details."],
    ],
    second: "studio", secondary: "Choose a theme, route visibility and which numbers appear on the final image.",
  },
} as const;
type Page = keyof typeof sections;
const pages = Object.keys(sections) as Page[];

function Mark() {
  return <svg viewBox="0 0 45 24" width="41" height="22" aria-hidden="true">
    <path d="M1 23 12 1h8L9 23zm12 0L24 1h8L21 23zm12 0L36 1h8L33 23z" fill="currentColor" />
  </svg>;
}
function Phone({ file, alt, lazy = false }: { file: string; alt: string; lazy?: boolean }) {
  return <div className={s.device}>
    <img width="690" height="1495" src={"/roadform/" + file + ".webp"} alt={alt} decoding="async" loading={lazy ? "lazy" : "eager"} />
  </div>;
}
export default function RoadformProduct({ className = "" }: { className?: string }) {
  return <section id="roadform" className={`container ${className} ${s.feature}`} aria-labelledby="roadform-title">
    <div className={s.promo}>
      <div className={s.copy}>
        <p className={s.tag}><Mark /> iPhone app</p>
        <h2 id="roadform-title">Roadform</h2>
        <p className={s.lead}>Replay your drives, track service for each car and turn a favourite route into a story.</p>
        <Link href="/roadform" className={s.action}>Explore Roadform <Arrow /></Link>
        <p className={s.note}>Private preview for iPhone</p>
      </div>
      <div className={s.pair}>
        <Phone file="analysis" alt={sections.drives.alt} lazy />
        <Phone file="drive" alt={sections.overview.alt} lazy />
      </div>
    </div>
  </section>;
}

export function roadformMetadata(page:Page):Metadata {
  const info=sections[page];
  const meta=pageMetadata(info.href,info.title,info.lead);
  const url=SITE_URL + "/roadform/" + info.screen + ".webp";
  return {...meta,openGraph:{...meta.openGraph,images:[{url,alt:info.alt}]},twitter:{...meta.twitter,images:[url]}};
}

export function RoadformPage({ page }:{ page:Page }) {
  const info=sections[page];
  const next=sections[pages[(pages.indexOf(page)+1)%pages.length]];
  const data={"@context":"https://schema.org","@type":"MobileApplication",name:"Roadform",operatingSystem:"iOS 18 or later",
    applicationCategory:"TravelApplication",url:SITE_URL+"/roadform",description:sections.overview.lead,
    author:{"@type":"Organization",name:"WowMindz Technologies",url:SITE_URL},screenshot:SITE_URL+"/roadform/drive.webp"};
  return <main className={s.root}>
    {page==="overview" && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,"\\u003c")}} />}
    <nav className={`container ${s.nav}`} aria-label="Roadform">
      <Link href="/roadform" className={s.brand}><Mark /> Roadform</Link>
      <div>{pages.map(key=><Link key={key} href={sections[key].href} aria-current={key===page ? "page":undefined}>{sections[key].name}</Link>)}</div>
    </nav>
    <section className={`container ${s.hero}`}>
      <div className={s.copy}>
        <p className={s.tag}>Private preview for iPhone</p>
        <h1>{info.heading}</h1>
        <p className={s.lead}>{info.lead}</p>
        <a className={s.action} href="#details">{page==="overview"?"See how it works":"Explore features"} <Arrow direction="down"/></a>
        <p className={s.note}>iOS 18 or later. Public release is in development.</p>
      </div>
      <div className={s.focus}><Phone file={info.screen} alt={info.alt} /></div>
    </section>
    <section id="details" className={`container ${s.details}`}>
      <div className={s.secondary}><Phone file={info.second} alt={info.secondary} lazy /></div>
      <div>
        <h2>{info.intro}</h2>
        {info.paragraphs.map(([title,body],i)=><div className={s.fact} key={title}>
          <span aria-hidden="true">0{i+1}</span><div><h3>{title}</h3><p>{body}</p></div>
        </div>)}
        <p className={s.note}>Screens show example vehicles and journeys.</p>
      </div>
    </section>
    <nav className={`container ${s.links}`} aria-label="More about Roadform">
      {pages.filter(k=>k!==page).map(k=><Link href={sections[k].href} key={k}><span>{sections[k].name}</span><Arrow direction="up-right"/></Link>)}
    </nav>
    <div className={`container ${s.end}`}>
      <p>Interested in the Roadform preview?</p>
      <Link className={s.action} href="/contact?product=roadform">Contact WowMindz <Arrow /></Link>
      <Link href={next.href}>Next · {next.name} <Arrow /></Link>
    </div>
  </main>;
}
