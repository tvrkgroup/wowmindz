import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { RoadformPage, roadformMetadata } from "@/components/RoadformProduct";

export const metadata = roadformMetadata("garage");

export default function Page() {
  return <><Nav /><RoadformPage page="garage" /><Footer /></>;
}
