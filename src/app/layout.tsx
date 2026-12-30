import type { Metadata } from "next";
import { Besley, Geist } from "next/font/google";
import { club } from "@/lib/club";
import { ClubSettingsProvider } from "@/components/club-settings-provider";
import { toClock } from "@/lib/club-settings";
import { getClubSettings } from "@/lib/club-settings-server";
import { formatPkr } from "@/lib/pricing";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

/** Headings and the logo: the lettering of old billiard hall signs. */
const besley = Besley({
  variable: "--font-besley",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { ratePerMinute } = await getClubSettings();
  return {
    metadataBase: getSiteUrl(),
    title: "Elite Break | Snooker Club in Karachi",
    description: `Snooker club at ${club.address}. Book a table online for ${formatPkr(ratePerMinute)} per minute and pay at the club.`,
    icons: { icon: "/elite-break.svg" },
    openGraph: { siteName: club.name, type: "website" },
  };
}

const localBusiness = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: club.name,
  email: club.email,
  telephone: club.phoneHref.replace("tel:", ""),
  address: {
    "@type": "PostalAddress",
    streetAddress: club.streetAddress,
    addressLocality: "Karachi",
    addressCountry: "PK",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const settings = await getClubSettings();
  const jsonLd = {
    ...localBusiness,
    priceRange: `${formatPkr(settings.ratePerMinute * 60)} per hour`,
    openingHours: `Mo-Su ${toClock(settings.openingMinute)}-${toClock(settings.closingMinute)}`,
  };

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${besley.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <ClubSettingsProvider settings={settings}>{children}</ClubSettingsProvider>
      </body>
    </html>
  );
}
