import Arrow from "./Arrow";
import styles from "./DonnaProduct.module.css";

export default function DonnaProduct({ className = "" }: { className?: string }) {
  return (
    <section
      id="donna-desk"
      data-flow
      className={`container ${className}`}
      aria-labelledby="donna-title"
    >
      <div className={styles.panel}>
        <div className={styles.copy}>
          <p className="eyebrow">Our products</p>
          <h2 id="donna-title">Donna Desk</h2>
          <p className={styles.description}>
            Switch between Iron Man and Dr Doom, with your name on the reactor.
            Dictate a note, draft a reply or start a focus session with Donna Voice on your device.
          </p>
          <a className="button" href="/donna-desk">
            Download Donna Desk <Arrow direction="up-right" />
          </a>
          <p className={styles.detail}>Preview for Mac with Apple silicon and Windows 11</p>
        </div>
        <div className={styles.preview}>
          <img
            src="/images/donna-desk.webp"
            alt="Donna Desk showing pinned apps, a shared file tray and a focus timer in the Iron Man theme"
            width="1300"
            height="850"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
}
