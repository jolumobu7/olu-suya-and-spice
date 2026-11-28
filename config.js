// Settings for the Olu Suya and Spice site.
// Paste the Firebase web config here (Firebase console > Project settings > Your apps > Web app).
export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_PROJECT_ID",
  storageBucket: "PASTE_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "PASTE_SENDER_ID",
  appId: "PASTE_APP_ID"
};

// Google accounts allowed into the orders page (admin.html).
// Keep this list the same as the one in firestore.rules.
export const ADMIN_EMAILS = [
  "owolabi.oluwatoyin72@gmail.com"
];

// Optional: free Web3Forms key (web3forms.com) to email Olu every new order,
// even when the orders page is closed. Leave empty to skip.
export const WEB3FORMS_KEY = "";

export const BUSINESS = {
  name: "Olu Suya and Spice",
  phone: "+16466594509",
  phoneDisplay: "(646) 659-4509",
  email: "owolabi.oluwatoyin72@gmail.com"
};

export const isConfigured = !firebaseConfig.apiKey.startsWith("PASTE");
export const FIREBASE_VERSION = "10.12.2";
