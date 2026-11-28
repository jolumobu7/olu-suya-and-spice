import { firebaseConfig, isConfigured, WEB3FORMS_KEY, BUSINESS, FIREBASE_VERSION } from "./config.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const f = $("f"), out = $("out"), msgEl = $("msg"), err = $("err"), btns = $("outBtns"), note = $("outNote"), send = $("send");
const menu = window.OLU_MENU || [], DEL = window.OLU_DELIVERY || {};
const MAX = 500;

/* every sellable line: one per dish size */
const lines = [];
menu.forEach(g => g.items.forEach(it => it.sizes.forEach(z => lines.push({
  key: lines.length, dish: it.name, size: z.label, price: z.price, group: g.group, img: it.img, desc: it.desc,
  label: z.label ? `${it.name} (${z.label.toLowerCase()})` : it.name
}))));
const qty = {}; // line key -> count

/* ---------- food picker ---------- */
$("picker").innerHTML = menu.map(g => `<fieldset class="pick-g"><legend>${esc(g.group)}</legend>${g.items.map(it => {
  const ls = lines.filter(l => l.dish === it.name);
  return `<div class="pick" data-dish="${esc(it.name)}">
    ${it.img ? `<img class="th" src="${esc(it.img)}" alt="" loading="lazy">` : `<div class="th" aria-hidden="true">${esc(it.name[0])}</div>`}
    <div><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></div>
    <div class="sizes">${ls.map(l => `<div class="sz" data-k="${l.key}">
      <span class="szl" id="sl${l.key}">${l.size ? esc(l.size) + " " : ""}<strong>${money(l.price)}</strong></span>
      <div class="step" role="group" aria-label="${esc(l.label)}, ${money(l.price)} each">
        <button type="button" class="minus" data-d="-1" aria-label="Remove one ${esc(l.label)}" disabled>&minus;</button>
        <output aria-live="polite" aria-label="${esc(l.label)} quantity">0</output>
        <button type="button" class="plus" data-d="1" aria-label="Add one ${esc(l.label)}">+</button>
      </div></div>`).join("")}</div>
  </div>`;
}).join("")}</fieldset>`).join("");

$("picker").addEventListener("click", e => {
  const b = e.target.closest("button[data-d]"); if (!b) return;
  const row = b.closest(".sz"), k = row.dataset.k;
  qty[k] = Math.max(0, Math.min(MAX, (qty[k] || 0) + Number(b.dataset.d)));
  if (!qty[k]) delete qty[k];
  paintRow(row); paintSummary();
});
function paintRow(row) {
  const q = qty[row.dataset.k] || 0;
  row.querySelector("output").textContent = q;
  row.querySelector(".minus").disabled = !q;
  row.classList.toggle("has", q > 0);
  const card = row.closest(".pick");
  card.classList.toggle("has", [...card.querySelectorAll(".sz")].some(r => qty[r.dataset.k]));
}
const items = () => Object.entries(qty).map(([k, q]) => { const l = lines[k]; return { name: l.label, dish: l.dish, size: l.size, price: l.price, qty: q }; });
const count = () => items().reduce((a, b) => a + b.qty, 0);
const subtotal = () => items().reduce((a, b) => a + b.qty * b.price, 0);

/* ---------- delivery fee ---------- */
const del = { status: "idle", miles: null, fee: null, addr: "" }; // idle | checking | ok | far | fail | off
const isDelivery = () => !$("mPick").checked;
function deliveryFee() { return isDelivery() && del.status === "ok" ? del.fee : 0; }

let delTimer = null, delSeq = 0;
function queueDelivery() {
  clearTimeout(delTimer);
  const a = $("ad").value.trim();
  if (!isDelivery()) { paintSummary(); return; }
  if (!DEL.kitchen) { del.status = "off"; paintSummary(); return; }
  if (a.length < 8) { del.status = "idle"; paintSummary(); return; }
  if (a === del.addr && (del.status === "ok" || del.status === "far")) { paintSummary(); return; }
  del.status = "checking"; paintSummary();
  delTimer = setTimeout(() => calcDelivery(a), 900);
}
async function calcDelivery(a) {
  const seq = ++delSeq;
  try {
    const g = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(a)}`, { headers: { Accept: "application/json" } }).then(r => r.json());
    if (seq !== delSeq) return;
    if (!g.length) throw new Error("not found");
    const to = { lat: +g[0].lat, lng: +g[0].lon }, k = DEL.kitchen;
    let miles;
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${k.lng},${k.lat};${to.lng},${to.lat}?overview=false`).then(r => r.json());
      miles = r.routes[0].distance / 1609.34;
    } catch {
      const R = 3958.8, dLat = (to.lat - k.lat) * Math.PI / 180, dLng = (to.lng - k.lng) * Math.PI / 180;
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(k.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
      miles = 2 * R * Math.asin(Math.sqrt(h)) * 1.3; // straight line, padded for roads
    }
    if (seq !== delSeq) return;
    del.addr = a; del.miles = Math.round(miles * 10) / 10;
    if (miles > DEL.maxMiles) { del.status = "far"; del.fee = null; }
    else { del.status = "ok"; del.fee = Math.ceil((DEL.base + DEL.perMile * miles) * 2) / 2; }
  } catch { if (seq === delSeq) { del.status = "fail"; del.fee = null; } }
  paintSummary();
}

function paintSummary() {
  const list = items(), c = count(), sub = subtotal(), fee = deliveryFee();
  let delLine = "";
  if (isDelivery()) {
    delLine = {
      idle: `<tr><td>Uber delivery</td><td class="mute">add your address</td></tr>`,
      off: `<tr><td>Uber delivery</td><td class="mute">Olu adds the Uber price when she confirms</td></tr>`,
      checking: `<tr><td>Uber delivery</td><td class="mute">working it out...</td></tr>`,
      ok: `<tr><td>Uber delivery, estimated (${del.miles} mi)</td><td>about ${money(fee)}</td></tr>`,
      far: `<tr><td>Uber delivery</td><td class="warn">${del.miles} mi is past our ${DEL.maxMiles}-mile area. Choose pickup or call.</td></tr>`,
      fail: `<tr><td>Uber delivery</td><td class="mute">couldn't find that address, Olu will add the fee</td></tr>`
    }[del.status];
  }
  $("summary").innerHTML = list.length
    ? `<b>Your order</b><table class="tot"><tbody>
        ${list.map(i => `<tr><td>${i.qty} &times; ${esc(i.name)}</td><td>${money(i.qty * i.price)}</td></tr>`).join("")}
        <tr class="sub"><td>Food</td><td>${money(sub)}</td></tr>${delLine}
        <tr class="grand"><td>${isDelivery() ? "Estimated total" : "Total"}</td><td>${money(sub + fee)}</td></tr></tbody></table>
       <p class="hint">${isDelivery() ? "Delivery is by Uber, so Olu checks the exact Uber price and confirms your final total before you pay." : "You won't be charged until Olu confirms your order."}</p>`
    : `<b>Your order</b><span class="none">Nothing yet. Tap + next to any dish.</span>`;
  const bar = $("bar");
  bar.hidden = !c; $("barTxt").textContent = `${c} ${c === 1 ? "item" : "items"} · ${money(sub + fee)}`;
}
paintSummary();

for (const r of document.querySelectorAll("input[name=method]"))
  r.addEventListener("change", () => { $("adWrap").hidden = !isDelivery(); queueDelivery(); });
$("ad").addEventListener("input", queueDelivery);
$("ad").addEventListener("change", queueDelivery);
try { $("dt").min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); } catch {}

/* ---------- send ---------- */
let db = null, fs = null;
async function getDb() {
  if (db) return db;
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const { initializeApp } = await import(`${base}/firebase-app.js`);
  fs = await import(`${base}/firebase-firestore.js`);
  db = fs.getFirestore(initializeApp(firebaseConfig));
  return db;
}

function readForm() {
  const v = id => $(id).value.trim();
  const method = isDelivery() ? "delivery" : "pickup";
  const sub = subtotal(), fee = deliveryFee();
  return {
    name: v("nm"), phone: v("ph"), email: v("em"), date: v("dt"), time: v("tm"),
    people: v("ppl") ? Math.min(5000, Math.max(1, parseInt(v("ppl"), 10) || 1)) : 0,
    method, address: method === "delivery" ? v("ad") : "", items: items(), notes: v("nt"),
    subtotal: sub, deliveryFee: fee, deliveryMiles: method === "delivery" && del.status === "ok" ? del.miles : 0, estTotal: sub + fee
  };
}
const fmtTime = t => { const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
function summary(o) {
  const out = [`Name: ${o.name}`, `Phone: ${o.phone}`];
  if (o.email) out.push(`Email: ${o.email}`);
  out.push("Food:", ...o.items.map(i => `  ${i.qty} x ${i.name} = ${money(i.qty * i.price)}`));
  out.push(`Food total: ${money(o.subtotal)}`);
  if (o.method === "delivery") out.push(o.deliveryFee ? `Uber delivery estimate (${o.deliveryMiles} mi): about ${money(o.deliveryFee)}` : "Uber delivery: fee to be added by Olu");
  out.push(`Estimated total: ${money(o.estTotal)}`);
  if (o.date) out.push(`When: ${new Date(o.date + "T12:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${o.time ? " at " + fmtTime(o.time) : ""}`);
  if (o.people) out.push(`People: ${o.people}`);
  out.push(o.method === "pickup" ? "Pickup" : `Deliver to: ${o.address}`);
  if (o.notes) out.push(`Notes: ${o.notes}`);
  return out.join("\n");
}
function fail(msg, focusId) { err.textContent = msg; if (focusId) $(focusId).focus(); }

function showFallback(o) {
  const text = "Hi Olu, I'd like to place an order.\n" + summary(o);
  msgEl.textContent = text;
  btns.innerHTML = `<a class="btn y" href="sms:${BUSINESS.phone}?body=${encodeURIComponent(text)}">Text it to Olu</a>
    <a class="btn o" href="mailto:${BUSINESS.email}?subject=${encodeURIComponent("Order from " + o.name)}&body=${encodeURIComponent(text)}">Email it</a>
    <button class="btn o" type="button" id="cp">Copy</button>`;
  note.textContent = `If the buttons don't open your apps, copy this and send it to ${BUSINESS.phoneDisplay}.`;
  $("cp").onclick = async e => { try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied"; } catch { e.target.textContent = "Select the text to copy"; } };
  out.classList.add("on"); out.focus();
}

function notifyByEmail(o, id, link) {
  if (!WEB3FORMS_KEY) return;
  fetch("https://api.web3forms.com/submit", {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: `New order from ${o.name} (${money(o.estTotal)})`, from_name: "Olu Suya and Spice website",
      message: summary(o) + `\n\nOrder #${id.slice(0, 6).toUpperCase()}\nConfirm it here: ${new URL("admin.html", location.href)}\nCustomer's status page: ${link}` })
  }).catch(() => {});
}

f.addEventListener("submit", async e => {
  e.preventDefault();
  const o = readForm();
  if (!o.items.length) { fail("Pick at least one dish. Tap + next to the food you want."); $("picker").querySelector(".plus").focus(); return; }
  if (o.method === "delivery" && !o.address) return fail("Add the delivery address, or choose Pickup.", "ad");
  if (o.method === "delivery" && del.status === "far") return fail(`That address is past our ${DEL.maxMiles}-mile delivery area. Choose Pickup or call ${BUSINESS.phoneDisplay}.`, "ad");
  if (!o.name) return fail("Add your name.", "nm");
  if (o.phone.replace(/\D/g, "").length < 7) return fail("Add a phone number so Olu can confirm with you.", "ph");
  err.textContent = "";
  if (!isConfigured) return showFallback(o);

  send.disabled = true; send.textContent = "Sending...";
  try {
    const d = await getDb();
    const ref = fs.doc(fs.collection(d, "orders"));
    const write = async full => {
      const batch = fs.writeBatch(d);
      const data = { ...o };
      if (!full) { delete data.subtotal; delete data.deliveryFee; delete data.deliveryMiles; delete data.estTotal;
        if (o.deliveryFee) data.items = [...o.items, { name: `Uber delivery (${o.deliveryMiles} mi)`, qty: 1, price: o.deliveryFee, delivery: true }]; }
      batch.set(ref, { ...data, status: "pending", price: "", adminNote: "", createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
      batch.set(fs.doc(d, "status", ref.id), {
        status: "pending", firstName: o.name.split(" ")[0], items: data.items, date: o.date, time: o.time,
        method: o.method, message: "", price: "", createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp()
      });
      await batch.commit();
    };
    try { await write(true); } catch (ex) { if (ex.code !== "permission-denied") throw ex; await write(false); }
    const link = new URL(`track.html?id=${ref.id}`, location.href).href;
    notifyByEmail(o, ref.id, link);
    try { localStorage.setItem("olu-last-order", ref.id); } catch {}
    msgEl.textContent = `Order sent! Your order number is ${ref.id.slice(0, 6).toUpperCase()}.\n\n${summary(o)}`;
    btns.innerHTML = `<a class="btn y" href="${esc(link)}">See my order status</a>`;
    note.textContent = `Olu will text you to confirm. Save this link to check on your order: ${link}`;
    out.classList.add("on"); out.focus();
    for (const k in qty) delete qty[k];
    document.querySelectorAll(".sz").forEach(paintRow); paintSummary();
    f.querySelectorAll("input:not([type=radio]), textarea").forEach(i => i.value = "");
    del.status = "idle"; del.addr = "";
  } catch (ex) {
    console.error(ex);
    fail("Online ordering hit a problem. Use the buttons below to text or email your order instead.");
    showFallback(o);
  } finally {
    send.disabled = false; send.textContent = "Send my order";
  }
});
