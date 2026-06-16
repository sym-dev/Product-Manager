/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const DEFAULT_SERVICES = [
  {
    id: "print_bw",
    name: "A4 Black & White Printing",
    description: "High-quality monochrome laser printing on standard 80gsm A4 paper.",
    priceType: "per_page" as const,
    price: 10, // KSH/currency units per page
    category: "Printing",
    ownerId: "system"
  },
  {
    id: "print_color",
    name: "A4 Color Printing",
    description: "Vibrant color laser printing, ideal for resume prints, graphics, and letterheads.",
    priceType: "per_page" as const,
    price: 30,
    category: "Printing",
    ownerId: "system"
  },
  {
    id: "photocopy_bw",
    name: "Photocopy (B&W)",
    description: "Quick black and white photocopy for books, IDs, and certificates.",
    priceType: "per_page" as const,
    price: 5,
    category: "Photocopy",
    ownerId: "system"
  },
  {
    id: "ecitizen_passport",
    name: "E-Citizen Passport Application Assistant",
    description: "Guidance, form filing, and appointment slot booking assistance for Kenyan passport portal.",
    priceType: "fixed" as const,
    price: 500,
    category: "E-Citizen Assistance",
    ownerId: "system"
  },
  {
    id: "ecitizen_good_conduct",
    name: "Police Clearance / Good Conduct application",
    description: "Full service filing on e-citizen, generation of biometric booking forms, and download.",
    priceType: "fixed" as const,
    price: 300,
    category: "E-Citizen Assistance",
    ownerId: "system"
  },
  {
    id: "ecitizen_kra",
    name: "KRA Pin Registration & Filing",
    description: "New PIN generation, tax details update, or nil income tax return filing.",
    priceType: "range" as const,
    price: 150,
    category: "E-Citizen Assistance",
    ownerId: "system"
  }
];

export const DEFAULT_PRODUCTS = [
  {
    id: "book_exercise_a5",
    name: "Ruled Exercise Book A5 - 120 Pages",
    description: "Durable school exercise notebook with standard wide ruling.",
    price: 60,
    stock: 250,
    category: "Books",
    imageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=400&q=80",
    ownerId: "system"
  },
  {
    id: "pen_bic_blue",
    name: "BIC Orange Fine Blue Ballpoint Pen",
    description: "Classic blue ink pen with long-lasting ink, fine point execution.",
    price: 15,
    stock: 500,
    category: "Stationery",
    imageUrl: "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?auto=format&fit=crop&w=400&q=80",
    ownerId: "system"
  },
  {
    id: "manila_mix",
    name: "Assorted Color Manila Papers (A1)",
    description: "Thick, high-quality Manila card sheet. Available in Green, Yellow, Blue, Pink and White.",
    price: 50,
    stock: 120,
    category: "Manila Papers",
    imageUrl: "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?auto=format&fit=crop&w=400&q=80",
    ownerId: "system"
  },
  {
    id: "envelope_printed_a4",
    name: "Printed Envelope Khaki (A4)",
    description: "Includes custom business name, logo, or return address printing directly onto standard khaki envelope.",
    price: 35,
    stock: 400,
    category: "Envelopes",
    imageUrl: "https://images.unsplash.com/photo-1512418490979-91795993396f?auto=format&fit=crop&w=400&q=80",
    ownerId: "system"
  },
  {
    id: "envelope_normal_dl",
    name: "Standard DL Envelopes (Plain White)",
    description: "Office DL letter envelopes, secure peel-and-seal.",
    price: 10,
    stock: 800,
    category: "Envelopes",
    imageUrl: "https://images.unsplash.com/photo-1595079676339-1534801ad6cf?auto=format&fit=crop&w=400&q=80",
    ownerId: "system"
  },
  {
    id: "pencil_staedtler_hb",
    name: "Staedtler Tradition HB Pencil",
    description: "Premium drawing or writing graphite pencils, high breaking strength.",
    price: 25,
    stock: 300,
    category: "Stationery",
    imageUrl: "https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=400&q=80",
    ownerId: "system"
  }
];
