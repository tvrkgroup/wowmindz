import Link from "next/link";
import Arrow from "./Arrow";
import styles from "@/app/campuslexa/campus.module.css";

export default function CampusProduct({ className }: { className: string }) {
  return (
    <section id="campuslexa" data-flow className={`container ${className}`} aria-labelledby="campus-product">
      <div className={styles.feature}>
        <div>
          <p className="eyebrow">EdLexa by LexaMent</p>
          <h2 id="campus-product">Campus<span>Lexa</span></h2>
          <p>Our school and college ERP brings admissions, attendance, assignments, report cards and fee records together.</p>
          <Link className="button" href="/campuslexa">Explore CampusLexa <Arrow /></Link>
        </div>
        <div className={styles.campus} aria-hidden="true" />
      </div>
    </section>
  );
}
