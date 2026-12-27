import Image from "next/image";
import Arrow from "./Arrow";
import styles from "./LexaDesktopProduct.module.css";

export default function LexaDesktopProduct({ className = "" }: { className?: string }) {
  return (
    <section
      id="lexa"
      data-flow
      className={`container ${className}`}
      aria-labelledby="lexa-desktop-title"
    >
      <div className={styles.panel}>
        <div className={styles.copy}>
          <p className="eyebrow">Our products</p>
          <h2 id="lexa-desktop-title">Lexa</h2>
          <p className={styles.description}>
            Speak a rough draft, proofread it offline and plan your day on one desktop.
            Pair your own devices to check progress while you’re away.
          </p>
          <a className="button" href="/lexa">
            Explore Lexa <Arrow direction="up-right" />
          </a>
          <p className={styles.detail}>Private preview for Apple silicon Mac and Windows 11</p>
        </div>
        <div className={styles.preview}>
          <Image
            unoptimized
            src="/lexa/home.webp"
            alt="Lexa Desk in the Sovereign theme with a focus timer, a daily task and the file shelf"
            width="1640"
            height="1034"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
}
