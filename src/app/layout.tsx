import Link from "next/link";
import type { Metadata } from "next";
import "mapbox-gl/dist/mapbox-gl.css";
import "./globals.css";
import "./product.css";
import { Shell } from "@/components/shell";
export const metadata: Metadata = {
  applicationName: "Community Plaza",
  icons: { icon: { url: "/images/brand/favicon.svg", type: "image/svg+xml", sizes: "any" } },
  title: { default: "Community Plaza | Explore", template: "Community Plaza | %s" },
  description:
    "Discover local volunteering opportunities and community events.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
        <footer className="image-credits-link"><Link href="/image-credits" target="_blank" rel="noopener">Photo credits and licenses</Link></footer>
      </body>
    </html>
  );
}
