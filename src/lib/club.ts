const streetAddress = "LNKDS49";
const address = `${streetAddress}, Karachi, Pakistan`;

// TODO: paste the club's Google Maps pin link here (Google Maps > Share > Copy link).
// The address could not be located on a map automatically, so no position is
// guessed. Until this is set, "Get directions" passes Google Maps the address text.
const googleMapsPinUrl: string | null = null;

export const club = {
  name: "Elite Break",
  email: "yasirshah7847@gmail.com",
  emailHref: "mailto:yasirshah7847@gmail.com",
  phone: "0316 2518471",
  phoneHref: "tel:+923162518471",
  whatsappHref: "https://wa.me/923162518471",
  streetAddress,
  address,
  directionsHref:
    googleMapsPinUrl ?? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`,
};
