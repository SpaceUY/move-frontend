export const LOCATION_SECTION_ID = "contacto";

export const CONTACT = {
  address: "Máximo Tajes 6397 esquina Beranger",
  hours: { days: "Lunes a viernes", morning: "7:00 – 11:00", afternoon: "15:00 – 20:00" },
  whatsapp: { label: "+598 99 140 299", href: "https://wa.me/59899140299" },
  instagram: [
    {
      title: "Instagram",
      label: "@move_strengthconditioning",
      href: "https://www.instagram.com/move_strengthconditioning/",
    },
    {
      title: "Instagram · Fisioterapia",
      label: "@pierinapaladini",
      href: "https://www.instagram.com/pierinapaladini/",
    },
    {
      title: "Instagram · Recovery Room",
      label: "@recoveryroom.move",
      href: "https://www.instagram.com/recoveryroom.move/",
    },
  ],
  mapsUrl:
    "https://www.google.com/maps/place/MOVE+Strength%26Conditioning/@-34.8773036,-56.0787995,17z/data=!4m6!3m5!1s0x959f8730c171b183:0x6e7a19d4869b4b26!8m2!3d-34.8773036!4d-56.0787995!16s%2Fg%2F11g22zyvcy",
} as const;
