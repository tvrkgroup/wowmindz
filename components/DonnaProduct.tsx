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
            Drop a file into the tray on one screen and pick it up on the other.
            Keep notes, favourite apps and a focus timer within reach on both.
          </p>
          <a className="button" href="/donna-desk">
            Download Donna Desk <Arrow direction="up-right" />
          </a>
          <p className={styles.detail}>Windows 11 preview for x64 and Arm64</p>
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
