// The menu, shared by the website, the order form and the orders page.
// To change a price, edit it here. Each dish has one or more sizes, each with a price in dollars.
window.OLU_MENU = [
  { group: "From the grill", note: "Hot off the fire, spiced with yaji", items: [
    { name: "Beef suya", desc: "Thin-sliced beef on skewers in suya spice, with onions and peppers", img: "suya.jpg", sizes: [{ label: "", price: 25 }] },
    { name: "Gizzard suya", desc: "Chicken gizzards grilled with smoky suya pepper", img: "gizzard.jpg", sizes: [{ label: "", price: 20 }] },
    { name: "Asun", desc: "Spicy peppered goat meat, smoked and tossed with onions", img: "asun.jpg", sizes: [{ label: "", price: 25 }] },
    { name: "Grilled fish and plantain", desc: "Grilled fish with fried plantain, served with coleslaw", sizes: [{ label: "", price: 40 }] }
  ]},
  { group: "Rice", note: "Party favorites, by the tray", items: [
    { name: "Jollof rice", desc: "Smoky tomato-pepper party jollof", img: "jollof.jpg", sizes: [{ label: "Half tray", price: 50 }, { label: "Full tray", price: 90 }] },
    { name: "Fried rice", desc: "Nigerian-style fried rice with mixed vegetables", sizes: [{ label: "Half tray", price: 50 }, { label: "Full tray", price: 90 }] },
    { name: "Ofada sauce", desc: "Spicy ofada pepper sauce", sizes: [{ label: "", price: 25 }] }
  ]},
  { group: "Soups and swallow", note: "Home cooking from the pot", items: [
    { name: "Efo riro", desc: "Rich Yoruba spinach stew", sizes: [{ label: "Half tray", price: 140 }, { label: "Full tray", price: 250 }] },
    { name: "Seafood okro", desc: "Okra soup loaded with seafood", sizes: [{ label: "", price: 40 }] },
    { name: "Pepper soup", desc: "Hot, peppery broth with spices", sizes: [{ label: "", price: 40 }] },
    { name: "Iyan", desc: "Smooth pounded yam, made for soups", sizes: [{ label: "Per wrap", price: 3 }] },
    { name: "Asaro", desc: "Yam porridge cooked in palm oil and pepper", sizes: [{ label: "Half tray", price: 250 }, { label: "Full tray", price: 400 }] }
  ]}
];

// Delivery fee by driving distance from the kitchen.
// Set kitchen to the pickup address's coordinates to turn on automatic delivery pricing.
window.OLU_DELIVERY = {
  kitchen: { lat: 40.70, lng: -73.76 },  // St. Albans, Queens area (rounded on purpose, not the exact address)
  base: 5,                  // dollars
  perMile: 1.5,             // dollars per mile
  maxMiles: 25              // farther than this: call to arrange
};
