import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { RoadformPage, roadformMetadata } from "@/components/RoadformProduct";

export const metadata = roadformMetadata("stories");

export default function Page() {
  return <><Nav /><RoadformPage page="stories" /><Footer /></>;
}
