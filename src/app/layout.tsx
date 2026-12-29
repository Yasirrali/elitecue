import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { club } from "@/lib/club";
import { RATE_PER_HOUR, RATE_PER_MINUTE, formatPkr } from "@/lib/pricing";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Elite Break | Premium Snooker Club",
  description: `Snooker club at ${club.address}. Book a table online for ${formatPkr(RATE_PER_MINUTE)} per minute and pay at the club.`,
  icons: { icon: "/elite-break.svg" },
};

const localBusiness = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: club.name,
  email: club.email,
  telephone: club.phoneHref.replace("tel:", ""),
  address: {
    "@type": "PostalAddress",
    streetAddress: "House No. R-49, Shair Muhammad Palari Goth",
    addressLocality: "Karachi",
    addressCountry: "PK",
  },
  priceRange: `${formatPkr(RATE_PER_HOUR)} per hour`,
  openingHours: "Mo-Su 10:00-02:00",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
