import { firebaseConfig, isConfigured, WEB3FORMS_KEY, BUSINESS, FIREBASE_VERSION } from "./config.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const f = $("f"), out = $("out"), msgEl = $("msg"), err = $("err"), btns = $("outBtns"), note = $("outNote"), send = $("send");
const menu = window.OLU_MENU || [];
const qty = {};   // dish name -> count
const MAX = 500;

/* ---------- food picker ---------- */
let n = 0;
$("picker").innerHTML = menu.map(g => `<fieldset class="pick-g"><legend>${esc(g.group)}</legend>${g.items.map(it => {
  const i = n++;
  return `<div class="pick" id="p${i}" data-name="${esc(it.name)}">
    ${it.img ? `<img class="th" src="${esc(it.img)}" alt="" loading="lazy">` : `<div class="th" aria-hidden="true">${esc(it.name[0])}</div>`}
    <div><b id="pn${i}">${esc(it.name)}</b><small>${esc(it.desc)}</small></div>
    <div class="step" role="group" aria-labelledby="pn${i}">
      <button type="button" class="minus" data-d="-1" aria-label="Remove one ${esc(it.name)}" disabled>&minus;</button>
      <output aria-live="polite" aria-label="${esc(it.name)} quantity">0</output>
      <button type="button" class="plus" data-d="1" aria-label="Add one ${esc(it.name)}">+</button>
    </div></div>`;
}).join("")}</fieldset>`).join("");

$("picker").addEventListener("click", e => {
  const b = e.target.closest("button[data-d]"); if (!b) return;
  const row = b.closest(".pick"), name = row.dataset.name;
  qty[name] = Math.max(0, Math.min(MAX, (qty[name] || 0) + Number(b.dataset.d)));
  if (!qty[name]) delete qty[name];
  paintRow(row); paintSummary();
});
function paintRow(row) {
  const q = qty[row.dataset.name] || 0;
  row.querySelector("output").textContent = q;
  row.querySelector(".minus").disabled = !q;
  row.classList.toggle("has", q > 0);
}
const items = () => Object.entries(qty).map(([name, q]) => ({ name, qty: q }));
const count = () => items().reduce((a, b) => a + b.qty, 0);
function paintSummary() {
  const list = items(), c = count();
  $("summary").innerHTML = list.length
    ? `<b>Your food (${c} ${c === 1 ? "item" : "items"})</b><ul>${list.map(i => `<li>${i.qty} &times; ${esc(i.name)}</li>`).join("")}</ul>`
    : `<b>Your food</b><span class="none">Nothing yet. Tap + next to any dish.</span>`;
  const bar = $("bar");
  bar.hidden = !c; $("barTxt").textContent = `${c} ${c === 1 ? "item" : "items"} picked`;
}
paintSummary();

/* delivery vs pickup */
const adWrap = $("adWrap");
for (const r of document.querySelectorAll("input[name=method]"))
  r.addEventListener("change", () => { adWrap.hidden = $("mPick").checked; });
// no past dates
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
  const method = $("mPick").checked ? "pickup" : "delivery";
  return {
    name: v("nm"), phone: v("ph"), email: v("em"), date: v("dt"), time: v("tm"),
    people: v("ppl") ? Math.min(5000, Math.max(1, parseInt(v("ppl"), 10) || 1)) : 0,
    method, address: method === "delivery" ? v("ad") : "", items: items(), notes: v("nt")
  };
}
const fmtTime = t => { const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
function summary(o) {
  const lines = [`Name: ${o.name}`, `Phone: ${o.phone}`];
  if (o.email) lines.push(`Email: ${o.email}`);
  lines.push("Food:", ...o.items.map(i => `  ${i.qty} x ${i.name}`));
  if (o.date) lines.push(`When: ${new Date(o.date + "T12:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${o.time ? " at " + fmtTime(o.time) : ""}`);
  if (o.people) lines.push(`People: ${o.people}`);
  lines.push(o.method === "pickup" ? "Pickup" : `Uber delivery to ${o.address}`);
  if (o.notes) lines.push(`Notes: ${o.notes}`);
  return lines.join("\n");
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
    body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: `New order from ${o.name}`, from_name: "Olu Suya and Spice website",
      message: summary(o) + `\n\nOrder #${id.slice(0, 6).toUpperCase()}\nConfirm it here: ${new URL("admin.html", location.href)}\nCustomer's status page: ${link}` })
  }).catch(() => {});
}

f.addEventListener("submit", async e => {
  e.preventDefault();
  const o = readForm();
  if (!o.items.length) return fail("Pick at least one dish. Tap + next to the food you want.", null), $("picker").querySelector(".plus").focus();
  if (o.method === "delivery" && !o.address) return fail("Add the delivery address, or choose Pickup.", "ad");
  if (!o.name) return fail("Add your name.", "nm");
  if (o.phone.replace(/\D/g, "").length < 7) return fail("Add a phone number so Olu can confirm with you.", "ph");
  err.textContent = "";
  if (!isConfigured) return showFallback(o);

  send.disabled = true; send.textContent = "Sending...";
  try {
    const d = await getDb();
    const ref = fs.doc(fs.collection(d, "orders"));
    const batch = fs.writeBatch(d);
    batch.set(ref, { ...o, status: "pending", price: "", adminNote: "", createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
    batch.set(fs.doc(d, "status", ref.id), {
      status: "pending", firstName: o.name.split(" ")[0], items: o.items, date: o.date, time: o.time,
      method: o.method, message: "", price: "", createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp()
    });
    await batch.commit();
    const link = new URL(`track.html?id=${ref.id}`, location.href).href;
    notifyByEmail(o, ref.id, link);
    try { localStorage.setItem("olu-last-order", ref.id); } catch {}
    msgEl.textContent = `Order sent! Your order number is ${ref.id.slice(0, 6).toUpperCase()}.\n\n${summary(o)}`;
    btns.innerHTML = `<a class="btn y" href="${esc(link)}">See my order status</a>`;
    note.textContent = `Olu will text you to confirm. Save this link to check on your order: ${link}`;
    out.classList.add("on"); out.focus();
    for (const k in qty) delete qty[k];
    document.querySelectorAll(".pick").forEach(paintRow); paintSummary();
    f.querySelectorAll("input:not([type=radio]), textarea").forEach(i => i.value = "");
  } catch (ex) {
    console.error(ex);
    fail("Online ordering hit a problem. Use the buttons below to text or email your order instead.");
    showFallback(o);
  } finally {
    send.disabled = false; send.textContent = "Send my order";
  }
});
