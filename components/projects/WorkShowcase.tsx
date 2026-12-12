import Link from "next/link";
import type { PortfolioItem } from "@/content/portfolio";
import Arrow from "../Arrow";
import styles from "./work.module.css";

export default function WorkShowcase({ items, list = false }: { items: PortfolioItem[]; list?: boolean }) {
  return (
    <ul className={list ? styles.list : styles.showcase}>
      {items.map((item) => {
        const content = (
          <>
            <span className={styles.identity}>
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
                <path d={item.icon} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.55" />
              </svg>
              <strong>{item.title}</strong>
            </span>
            <span className={styles.type}>{item.type}</span>
            <span className={styles.action}>
              {item.inProgress ? "In development" : item.website ? "Visit website" : "View details"}
              {(item.website || item.details) && <Arrow direction={item.website ? "up-right" : "right"} />}
            </span>
          </>
        );
        return (
          <li key={item.website ?? item.details ?? item.title}>
            {item.website ? (
              <a className={styles.item} href={item.website} target="_blank" rel="noopener noreferrer">{content}</a>
            ) : item.details ? (
              <Link className={styles.item} href={item.details}>{content}</Link>
            ) : (
              <div className={styles.item}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
