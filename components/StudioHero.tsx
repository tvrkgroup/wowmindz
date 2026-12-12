"use client";

import Link from "next/link";
import { useState } from "react";
import { getTemplateFeatureFlags } from "@/config/template-config";
import { useSiteConfig } from "./SiteConfigProvider";
import Arrow from "./Arrow";
import styles from "./StudioHero.module.css";

const platform = "https://lms.wowmindz.com/";

export default function StudioHero() {
  const config = useSiteConfig();
  const { enableAcademicsPage: services, enableAboutPage: about } = getTemplateFeatureFlags(config);
  const [current, setCurrent] = useState(0);
  const slides = [
    {
      label: "Digital product studio",
      title: config.tagline,
      image: "summit",
      description: "We design and build websites, apps and management platforms that make everyday work simpler.",
      link: services ? "/services" : "#capabilities",
      action: "Explore Services",
      secondary: platform,
      secondaryAction: "Explore LexaMent",
    },
    {
      label: "LexaMent by WowMindz",
      title: "Manage. Teach. Assess.",
      image: "layers",
      description: "Meet EdLexa, the education division of LexaMent. Build courses and run assessments in one workspace.",
      action: "Explore LexaMent",
      link: platform,
      secondaryAction: "Discover EdLexa",
      secondary: platform + "edlexa",
    },
    {
      label: "Inside WowMindz",
      title: "Plan. Build. Launch.",
      image: "studio",
      description: "From a first sketch to a live website, see how we turn a business idea into a digital experience.",
      action: services ? "Selected Work" : "Our Approach",
      link: services ? "/services#selected-work" : "#capabilities",
      secondaryAction: about ? "About Us" : "Email Us",
      secondary: about ? "/about" : "mailto:" + config.contactEmail,
    },
  ];
  const slide = slides[current];
  const words = slide.title.trim().split(/\s+/);
  const stacked = words.length === 3 && words.every((word) => word.length <= 9);
  const move = (step: number) => setCurrent((index) => (index + step + slides.length) % slides.length);

  return (
    <section className={styles.hero} aria-label="Studio highlights" aria-roledescription="carousel">
      <div className={styles.scenery} aria-hidden="true">
        {slides.map(({ image }, i) => (
          <img key={image} src={`/images/${image}.webp`} alt="" width={1672} height={941}
            fetchPriority={i === 0 ? "high" : "low"} className={current === i ? styles.active : ""} />
        ))}
      </div>
      <div className={`container ${styles.inner}`}>
        <div aria-live="polite" aria-atomic="true">
          <div className={styles.copy} key={slide.image}>
            <p className="eyebrow">{slide.label}</p>
            <h1 className={stacked ? styles.title : styles.customTitle}>
              {stacked ? words.map((word, index) => <span key={index}>{word}{" "}</span>) : slide.title}
            </h1>
            <p className={styles.description}>{slide.description}</p>
            <div className={styles.actions}>
              <Link href={slide.link} className="button">
                {slide.action} <Arrow direction={slide.link.startsWith("https") ? "up-right" : "right"} />
              </Link>
              <Link href={slide.secondary} className="button secondary">
                {slide.secondaryAction} <Arrow direction="up-right" />
              </Link>
            </div>
          </div>
        </div>
        <div className={styles.controls}>
          <div className={styles.pagination}>
            <button type="button" onClick={() => move(-1)} aria-label="Previous slide"><Arrow direction="left" /></button>
            <button type="button" onClick={() => move(1)} aria-label="Next slide"><Arrow /></button>
            <span aria-live="polite" aria-label={`Slide ${current + 1} of ${slides.length}`}>0{current + 1}</span>
            <div className={styles.track} aria-hidden="true">
              <i style={{ transform: `translateX(${100 * current}%)`, width: `${100 / slides.length}%` }} />
            </div>
            <span>0{slides.length}</span>
          </div>
          <a href="#capabilities" className={styles.scroll} aria-label="Scroll to explore">
            <span>Scroll to explore</span> <Arrow direction="down" />
          </a>
        </div>
      </div>
    </section>
  );
}
