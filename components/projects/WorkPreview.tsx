import Link from "next/link";
import type { PortfolioItem } from "@/content/portfolio";
import Arrow from "../Arrow";
import styles from "./work.module.css";

export function WorkImage({ item }: { item: PortfolioItem }) {
  return (
    <span className={styles.visual} aria-hidden="true">
      {item.image ? (
        <img width="1200" height="750" src={item.image} loading="lazy" decoding="async" alt="" />
      ) : (
        <span className={styles.art} data-art={item.artwork}>{item.title}</span>
      )}
    </span>
  );
}

export default function WorkPreview({ item }: { item: PortfolioItem }) {
  const action = item.concept ? "View concept" : item.website ? "Visit website" : "View project";
  const content = (
    <>
      <WorkImage item={item} />
      <span className={styles.caption}>
        <span><b>{item.title}</b>{item.type}</span>
        <strong>{action} <Arrow direction={item.website ? "up-right" : "right"} /></strong>
      </span>
    </>
  );
  const label = action + ": " + item.title;
  return item.website !== undefined ? (
    <a className={styles.preview} href={item.website} target="_blank" rel="noopener noreferrer"
      aria-label={label + " (opens in a new tab)"}>{content}</a>
  ) : (
    <Link className={styles.preview} href={item.details} aria-label={label}>{content}</Link>
  );
}
