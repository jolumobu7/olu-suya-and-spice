# Olu Suya and Spice

Website and order system for Olu Suya and Spice (Nigerian food, party and church catering).

- `index.html`: the public site with the menu and an order form
- `track.html?id=...`: the customer's live order-status page
- `admin.html`: Olu's orders page (sign in with Google): confirm, decline, mark ready, mark done
- `config.js`: Firebase settings, admin emails, optional Web3Forms key for email alerts
- `firestore.rules`: database security rules (paste into Firebase console)

Hosted free on GitHub Pages. Orders are stored in Firebase Firestore (free Spark plan).
Until `config.js` has Firebase settings, the order form falls back to texting or emailing the order.
