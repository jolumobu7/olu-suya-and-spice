import { firebaseConfig, isConfigured, WEB3FORMS_KEY, BUSINESS, FIREBASE_VERSION } from "./config.js";

const $ = id => document.getElementById(id);
const f = $("f"), out = $("out"), msgEl = $("msg"), err = $("err"), btns = $("outBtns"), note = $("outNote"), send = $("send");
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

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
    name: v("nm"), phone: v("ph"), email: v("em"),
    date: v("dt"), time: v("tm"),
    people: v("ppl") ? Math.min(5000, Math.max(1, parseInt(v("ppl"), 10) || 1)) : 0,
    method, address: method === "delivery" ? v("ad") : "",
    items: [...document.querySelectorAll("#chips input:checked")].map(i => i.value),
    notes: v("nt")
  };
}

function summary(o) {
  const lines = [`Name: ${o.name}`, `Phone: ${o.phone}`];
  if (o.email) lines.push(`Email: ${o.email}`);
  if (o.date) lines.push(`Date: ${new Date(o.date + "T12:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${o.time ? " at " + fmtTime(o.time) : ""}`);
  if (o.people) lines.push(`People: ${o.people}`);
  lines.push(`Food: ${o.items.length ? o.items.join(", ") : "Not sure yet, please suggest"}`);
  lines.push(o.method === "pickup" ? "Pickup" : `Uber delivery${o.address ? " to " + o.address : ""}`);
  if (o.notes) lines.push(`Notes: ${o.notes}`);
  return lines.join("\n");
}
function fmtTime(t) { const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; }

function showFallback(o) {
  const text = "Hi Olu, I'd like to place an order.\n" + summary(o);
  msgEl.textContent = text;
  btns.innerHTML = `<a class="btn y" href="sms:${BUSINESS.phone}?body=${encodeURIComponent(text)}">Text it</a>
    <a class="btn o" href="mailto:${BUSINESS.email}?subject=${encodeURIComponent("Order request from " + o.name)}&body=${encodeURIComponent(text)}">Email it</a>
    <button class="btn o" type="button" id="cp">Copy</button>`;
  note.textContent = `If the buttons don't open your apps, copy the message and send it to ${BUSINESS.phoneDisplay} or ${BUSINESS.email}.`;
  $("cp").onclick = async e => {
    try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied"; }
    catch { e.target.textContent = "Select the text above to copy"; }
  };
  out.classList.add("on"); out.scrollIntoView({ block: "nearest" });
}

function notifyByEmail(o, id, link) {
  if (!WEB3FORMS_KEY) return;
  fetch("https://api.web3forms.com/submit", {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: `New order from ${o.name}`, from_name: "Olu Suya and Spice website",
      message: summary(o) + `\n\nOrder #${id.slice(0, 6).toUpperCase()}\nOpen the orders page to confirm: ${new URL("admin.html", location.href)}\nCustomer's status page: ${link}` })
  }).catch(() => {});
}

f.addEventListener("submit", async e => {
  e.preventDefault();
  const o = readForm();
  if (!o.name || !o.phone) { err.textContent = "Please add your name and phone number."; out.classList.remove("on"); return; }
  if (o.method === "delivery" && !o.address) { err.textContent = "Please add the delivery address, or choose pickup."; return; }
  err.textContent = "";
  if (!isConfigured) { showFallback(o); return; }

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
    msgEl.textContent = `Order sent! Order #${ref.id.slice(0, 6).toUpperCase()}\n\n${summary(o)}`;
    btns.innerHTML = `<a class="btn y" href="${esc(link)}">Track my order</a>`;
    note.textContent = `Olu will confirm your order soon. Save this link to check on it: ${link}`;
    out.classList.add("on"); out.scrollIntoView({ block: "nearest" });
    f.querySelectorAll("input:not([type=radio]):not([type=checkbox]), textarea").forEach(i => i.value = "");
    f.querySelectorAll("#chips input").forEach(i => i.checked = false);
  } catch (ex) {
    console.error(ex);
    err.textContent = "We couldn't send that online. Use one of the buttons below to text or email it instead.";
    showFallback(o);
  } finally {
    send.disabled = false; send.textContent = "Send my order";
  }
});
