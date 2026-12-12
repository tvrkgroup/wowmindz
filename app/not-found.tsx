import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import PageHero from "@/components/PageHero";

export default function NotFound() {
  return (
    <div>
      <Nav />
      <main className="missing-page">
        <PageHero
          eyebrow="Error 404"
          title="Page not found."
          description="This page may have moved or is no longer available."
          ctaLabel="Back to home"
          ctaHref="/"
        />
      </main>
      <Footer />
    </div>
  );
}
