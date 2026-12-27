/* Uzanova app mockup: example data only, runs entirely in the browser. */
(function () {
  "use strict";
  // ---------- helpers
  const $ = (s, el = document) => el.querySelector(s);
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-KE", { minimumFractionDigits: d, maximumFractionDigits: d });
  const kes = (n) => "KES " + fmt(Math.round(n));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const store = {
    get(k, d) { try { const v = localStorage.getItem("uz2_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("uz2_" + k, JSON.stringify(v)); } catch (e) { /* storage blocked: keep in memory */ } },
  };

  // ---------- settings and state
  const S = store.get("settings", { limit: 13.5, price: 44, tarePerBag: 0.5, milkPrice: 50, minDensity: 1.026 });
  const st = { mode: store.get("mode", "grain"), gatelock: store.get("gatelock", false), role: store.get("role", "clerk"),
               view: "gate", kraImported: store.get("kraImported", false), payoutsImported: store.get("payoutsImported", false),
               scaleRead: null, ticket: 4812 };

  // ---------- example data
  const NAMES = ["Wanjiru N.", "Kiprono J.", "Atieno M.", "Mwangi P.", "Chebet L.", "Otieno S.", "Njeri K.", "Kamau D.", "Wafula B.", "Rotich E.",
                 "Akinyi R.", "Kariuki T.", "Jepkoech A.", "Omondi F.", "Muthoni W.", "Kipkemboi G.", "Nyambura C.", "Barasa H.", "Cherono V.", "Mutua Z."];
  function pin(i) { const ok = i % 7 !== 3; return ok ? "A00" + String(1000000 + i * 7919).slice(-6) + String.fromCharCode(65 + (i % 26)) : ""; }
  let farmers = store.get("farmers", null);
  if (!farmers) {
    farmers = NAMES.map((n, i) => ({ id: "F-" + String(190 + i).padStart(4, "0"), name: n, pin: pin(i), phone: "07" + String(10000000 + i * 3571).slice(-8), notice: true }));
  }
  const CLERKS = ["J.K.", "M.W.", "P.O."];
  const hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  let deliveries = store.get("deliveries", null);
  if (!deliveries) {
    deliveries = []; let no = 300;
    for (let day = 1; day <= 27; day++) {
      const n = 6 + Math.floor(rnd() * 5);
      for (let k = 0; k < n; k++) {
        const f = farmers[Math.floor(rnd() * farmers.length)];
        const bags = 2 + Math.floor(rnd() * 10), gross = bags * (88 + rnd() * 6) + bags * S.tarePerBag;
        const moist = Math.round((12.5 + rnd() * 2) * 10) / 10;
        const clerk = CLERKS[Math.floor(rnd() * 3)], mins = 6 * 60 + Math.floor(rnd() * 12 * 60);
        let m2 = moist, g2 = Math.round(gross * 10) / 10;
        if (clerk === "M.W." && rnd() < 0.5) m2 = Math.round((S.limit - 0.1 - rnd() * 0.1) * 10) / 10;   // planted: readings bunched just under the limit
        if (clerk === "P.O." && rnd() < 0.35) g2 = Math.round(gross / 10) * 10;                            // planted: round-number weights
        deliveries.push(mkDelivery({ no: ++no, day, time: hm(mins), clerk, device: "TAB-0" + (CLERKS.indexOf(clerk) + 1), farmer: f.id, crop: rnd() < 0.85 ? "Maize, white" : "Beans", bags, gross: g2, moist: m2, source: "typed" }));
      }
    }
  }
  if (!store.get("planted", false)) {
    const f = farmers[4], base = deliveries.find((d) => d.day === 19);
    if (base) {
      deliveries.push(mkDelivery({ no: 900, day: 19, time: "14:06", clerk: "P.O.", device: "TAB-03", farmer: f.id, crop: "Maize, white", bags: 6, gross: 553, moist: 13.4, source: "typed" }));
      deliveries.push(mkDelivery({ no: 901, day: 19, time: "14:09", clerk: "P.O.", device: "TAB-03", farmer: f.id, crop: "Maize, white", bags: 6, gross: 553, moist: 13.4, source: "typed" }));
      deliveries.push(mkDelivery({ no: 902, day: 22, time: "21:47", clerk: "P.O.", device: "TAB-03", farmer: farmers[13].id, crop: "Maize, white", bags: 9, gross: 830, moist: 13.4, source: "typed" }));
      deliveries.push(mkDelivery({ no: 903, day: 24, time: "05:12", clerk: "M.W.", device: "TAB-02", farmer: farmers[2].id, crop: "Maize, white", bags: 8, gross: 740, moist: 13.4, source: "typed" }));
    }
    store.set("planted", true);
  }
  let audit = store.get("audit", [
    { when: "27 Dec 09:14", who: "Clerk J.K.", what: "Correction requested on #D-000412: gross 583.0 → 553.0 kg (farmer query)", status: "approved by supervisor A. Kemboi" },
    { when: "26 Dec 15:40", who: "Clerk J.K.", what: "Correction requested on #D-000398: bags 7 → 6 (typing error)", status: "approved by supervisor A. Kemboi" },
  ]);
  let pending = store.get("pending", []);
  function save() { store.set("farmers", farmers); store.set("deliveries", deliveries); store.set("audit", audit); store.set("pending", pending); store.set("settings", S); }

  function calc(gross, bags, moist) {
    const tare = bags * S.tarePerBag, net = Math.max(0, gross - tare);
    const over = Math.max(0, moist - S.limit);
    const deduct = over > 0 ? net * over / (100 - S.limit) : 0;      // standard water-loss rule; the buyer sets the limit
    const paid = net - deduct;
    return { tare, net, deduct, paid, amount: paid * S.price };
  }
  function mkDelivery(o) { const c = calc(o.gross, o.bags, o.moist); return Object.assign({ id: "D-" + String(o.no).padStart(6, "0") }, o, c); }
  const farmerBy = (id) => farmers.find((f) => f.id === id);

  // ---------- navigation
  const NAV = {
    grain: [["Gate", [["gate", "New delivery"], ["deliveries", "Deliveries"], ["farmers", "Farmers"]]],
            ["Owner", [["controls", "Controls and flags"], ["recon", "Daily reconciliation"], ["clerks", "Clerk accountability"]]],
            ["Month end", [["month", "Month at a glance"], ["statements", "Farmer statements"], ["accountant", "Accountant pack"], ["books", "Books (Lite + Books)"]]],
            ["Set-up", [["settings", "Settings"], ["about", "About this mockup"]]]],
    dairy: [["Gate", [["gate", "Milk intake"], ["deliveries", "Intake records"], ["farmers", "Members"]]],
            ["Owner", [["controls", "Controls and flags"], ["recon", "Daily reconciliation"], ["clerks", "Clerk accountability"]]],
            ["Month end", [["month", "Month at a glance"], ["statements", "Member statements"], ["accountant", "Accountant pack"]]],
            ["Set-up", [["settings", "Settings"], ["about", "About this mockup"]]]],
    pro: [["Processor", [["pro", "All sites"], ["controls", "Controls and flags"], ["month", "Acceptance and PINs"], ["accountant", "Reconciliation"], ["erp", "ERP posting"]]],
          ["Set-up", [["settings", "Settings"], ["about", "About this mockup"]]]],
  };
  function renderNav() {
    $("#nav").innerHTML = NAV[st.mode].map(([sect, items]) => `<div class="sect">${sect}</div>` +
      items.map(([k, lab]) => `<button data-v="${k}" class="${st.view === k ? "active" : ""}">${lab}</button>`).join("")).join("");
    $("#nav").querySelectorAll("button").forEach((b) => b.onclick = () => go(b.dataset.v));
  }
  function go(v) { st.view = v; renderNav(); VIEWS[v](); $("#view").focus(); window.scrollTo(0, 0); }

  function modal(html) { $("#modalBody").innerHTML = html; $("#modal").hidden = false; }
  $("#modalClose").onclick = () => $("#modal").hidden = true;
  $("#modal").onclick = (e) => { if (e.target.id === "modal") $("#modal").hidden = true; };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#modal").hidden = true; });

  // ---------- views
  const V = $("#view");
  const VIEWS = {};

  VIEWS.gate = function () {
    if (st.mode === "dairy") return dairyGate();
    const L = st.gatelock;
    V.innerHTML = `<h1>New delivery</h1><p class="sub">One entry per delivery. Works offline; saved on the tablet and synced when there is signal.${L ? " <span class='tag lock'>Gate Lock: weight and moisture read from the instrument</span>" : ""}</p>
    <div class="grid g2">
      <div class="card"><div class="grid g2">
        <div><label class="f">Farmer</label><select class="in" id="fFarmer">${farmers.map((f) => `<option value="${f.id}">${esc(f.name)} (${f.id})</option>`).join("")}</select></div>
        <div><label class="f">KRA PIN</label><div id="fPin" style="padding-top:8px"></div></div>
        <div><label class="f">Crop</label><select class="in" id="fCrop"><option>Maize, white</option><option>Maize, yellow</option><option>Beans</option><option>Sorghum</option></select></div>
        <div><label class="f">Bags</label><input id="fBags" type="number" min="1" value="6"></div>
        <div><label class="f">Gross (kg) ${L ? "<span class='tag'>from scale</span>" : ""}</label><input id="fGross" type="number" step="0.1" value="${L ? "" : "553.0"}" ${L ? "readonly class='locked' placeholder='Press Read from scale'" : ""}></div>
        <div><label class="f">Tare (kg)</label><input id="fTare" readonly></div>
        <div><label class="f">Moisture (%) ${L ? "<span class='tag'>from meter</span>" : ""}</label><input id="fMoist" type="number" step="0.1" value="${L ? "" : "14.0"}" ${L ? "readonly class='locked'" : ""}></div>
        <div><label class="f">Price per kg (KES)</label><input id="fPrice" readonly value="${fmt(S.price, 2)}"></div>
      </div>${L ? `<div class="row" style="margin-top:12px"><button class="btn sec" id="readScale">Read from scale</button><span class="note" id="tick"></span></div>` : ""}</div>
      <div class="card"><h3>This delivery</h3><div class="sum" id="fSum"></div>
        <div class="row" style="margin-top:16px"><button class="btn" id="savePrint">Save + print receipt</button><button class="btn sec" id="saveOnly">Save</button></div>
        <p class="note" style="margin-top:12px">The farmer gets a printed receipt and an SMS copy. Corrections later need a supervisor and are kept in the log.</p>
        <p class="note">Today: <b>${deliveries.filter((d) => d.day === 27).length}</b> deliveries · ${audit.length} corrections this month, all approved.</p>
        <div class="card" style="background:var(--chalk);margin-top:10px;padding:10px"><div class="note"><b>Captured with this entry:</b> clerk J.K. (logged in) · device TAB-01 · time stamp · next number in sequence #D-${String(300 + deliveries.length + 1).padStart(6, "0")} · ${L ? "signed scale ticket" : "marked as typed"}</div>
        <div class="row" style="margin-top:6px"><button class="btn sec small" id="photo">Photo of scale display (optional)</button><span class="note" id="photoMsg"></span></div>
        <div class="note" style="margin-top:4px">No delete button: changes go through a supervisor. The farmer gets the weight by SMS within seconds.</div></div></div>
    </div>`;
    const upd = () => {
      const f = farmerBy($("#fFarmer").value);
      $("#fPin").innerHTML = f.pin ? `<span class="mono">${f.pin.slice(0, 3)}•••••${f.pin.slice(-2)}</span> <span class="tag">format OK</span>` : `<span class="tag warn">PIN missing: cannot be invoiced yet</span>`;
      const bags = +$("#fBags").value || 0, gross = +$("#fGross").value || 0, moist = +$("#fMoist").value || 0;
      $("#fTare").value = fmt(bags * S.tarePerBag, 1) + "  (" + bags + " bags × " + S.tarePerBag + ")";
      const c = calc(gross, bags, moist);
      $("#fSum").innerHTML = `<span>Net</span><span class="v">${fmt(c.net, 1)} kg</span><span>Moisture deduction${moist > S.limit ? ` (${fmt(moist, 1)}% vs ${S.limit}%)` : ""}</span><span class="v">− ${fmt(c.deduct, 1)} kg</span>
        <span class="tot">Paid weight</span><span class="v tot">${fmt(c.paid, 1)} kg</span><span class="tot">Amount</span><span class="v tot">${kes(c.amount)}</span>`;
      const ok = gross > 0 && moist > 0; $("#savePrint").disabled = !ok; $("#saveOnly").disabled = !ok;
    };
    ["fFarmer", "fBags", "fGross", "fMoist"].forEach((id) => $("#" + id).addEventListener("input", upd));
    if (L) $("#readScale").onclick = () => { $("#fGross").value = (540 + Math.round(rnd() * 400) / 10).toFixed(1); $("#fMoist").value = (13 + Math.round(rnd() * 15) / 10).toFixed(1); st.ticket++; $("#tick").textContent = "Signed ticket #GL-1-00" + st.ticket + " · changes are added as new signed entries"; upd(); };
    const doSave = (print) => {
      const f = farmerBy($("#fFarmer").value);
      const d = mkDelivery({ no: 300 + deliveries.length + 1, day: 27, time: new Date().toTimeString().slice(0, 5), clerk: "J.K.", device: "TAB-01", farmer: f.id, crop: $("#fCrop").value, bags: +$("#fBags").value, gross: +$("#fGross").value, moist: +$("#fMoist").value, source: L ? "scale" : "typed" });
      deliveries.push(d); save();
      if (print) showReceipt(d); else modal(`<h3>Saved</h3><p>Delivery ${d.id} saved on the tablet. It will sync when there is signal.</p>`);
    };
    $("#savePrint").onclick = () => doSave(true); $("#saveOnly").onclick = () => doSave(false);
    $("#photo").onclick = () => { $("#photoMsg").textContent = "Photo attached (sample): shows the scale reading only, no farmer details."; };
    upd();
  };

  function monthTotal(fid) { return deliveries.filter((d) => d.farmer === fid).reduce((a, d) => a + d.paid, 0); }
  function showReceipt(d) {
    const f = farmerBy(d.farmer);
    const lines = [st.mode === "dairy" ? "SAMPLE DAIRY CO-OP" : "SAMPLE MILL (example)", "Delivery #" + d.id, "27-12-2026  " + new Date().toTimeString().slice(0, 5), "-".repeat(26),
      "Farmer  " + f.name, "PIN     " + (f.pin ? "format OK" : "MISSING"), d.crop + "  " + d.bags + " bags", "Gross   " + fmt(d.gross, 1) + " kg", "Tare    " + fmt(d.tare, 1) + " kg",
      "Moist.  " + fmt(d.moist, 1) + "% (" + S.limit + ")", "Deduct. " + fmt(d.deduct, 1) + " kg", "Paid wt " + fmt(d.paid, 1) + " kg", "KES " + fmt(S.price, 2) + " / kg",
      "Amount  " + kes(d.amount), "-".repeat(26), "Dec total " + fmt(monthTotal(f.id), 0) + " kg", "Payment due 5 Jan", "-".repeat(26), "Your buyer raises a KRA", "invoice monthly; accept it", "within 30 days."];
    modal(`<h3>Receipt printed (58 mm Bluetooth printer)</h3><div class="receipt">${lines.map(esc).join("\n")}</div>
      <h3 style="margin-top:16px">SMS copy to ${esc(f.phone)}</h3><div class="sms">Uzanova: ${esc(f.name)}, delivery ${d.id}: ${fmt(d.paid, 1)} kg paid weight, ${kes(d.amount)}. Dec total ${fmt(monthTotal(f.id), 0)} kg. Payment due 5 Jan.</div>`);
  }

  function dairyGate() {
    V.innerHTML = `<h1>Milk intake</h1><p class="sub">One entry per can or member delivery. Works offline.</p>
    <div class="grid g2"><div class="card"><div class="grid g2">
      <div><label class="f">Member</label><select class="in" id="mMem">${farmers.map((f, i) => `<option value="${f.id}">M-${String(400 + i).padStart(4, "0")} ${esc(f.name)}</option>`).join("")}</select></div>
      <div><label class="f">Route</label><select class="in"><option>Route 3 · Kipkemboi</option><option>Route 1 · Barasa</option></select></div>
      <div><label class="f">Litres</label><input id="mL" type="number" step="0.5" value="38.5"></div>
      <div><label class="f">Density</label><input id="mD" type="number" step="0.001" value="1.028"></div>
      <div><label class="f">Alcohol test</label><select class="in" id="mA"><option>pass</option><option>fail</option></select></div>
      <div><label class="f">Fat %</label><input id="mF" type="number" step="0.1" value="3.6"></div>
    </div></div>
    <div class="card"><h3>This delivery</h3><div class="sum" id="mSum"></div><div class="row" style="margin-top:16px"><button class="btn" id="mSave">Save + print slip</button></div>
    <p class="note">Rejected milk is recorded with the reason, so members can see why.</p></div></div>`;
    const upd = () => {
      const L = +$("#mL").value || 0, dens = +$("#mD").value || 0, pass = $("#mA").value === "pass" && dens >= S.minDensity;
      $("#mSum").innerHTML = `<span>Test</span><span class="v">${pass ? "<span class='tag'>accepted</span>" : "<span class='tag warn'>rejected: " + (dens < S.minDensity ? "density below " + S.minDensity : "alcohol test") + "</span>"}</span>
        <span>Accepted litres</span><span class="v">${pass ? fmt(L, 1) : "0.0"} L</span><span>Price per litre</span><span class="v">${kes(S.milkPrice)}</span>
        <span class="tot">Amount today</span><span class="v tot">${kes(pass ? L * S.milkPrice : 0)}</span><span>Member deductions this month (feeds, AI)</span><span class="v">KES 3,400</span>`;
    };
    ["mL", "mD", "mA", "mF"].forEach((id) => $("#" + id).addEventListener("input", upd));
    $("#mSave").onclick = () => { const f = farmerBy($("#mMem").value); modal(`<h3>Slip printed and SMS sent</h3><div class="sms">Uzanova: ${esc(f.name)}, ${fmt(+$("#mL").value, 1)} L accepted today. Month to date 612.0 L. Payment due 5 Jan.</div>`); };
    upd();
  }

  VIEWS.deliveries = function () {
    const rows = deliveries.slice(-40).reverse();
    V.innerHTML = `<h1>${st.mode === "dairy" ? "Intake records" : "Deliveries"}</h1><p class="sub">Showing the latest 40 of ${fmt(deliveries.length)} this month. Corrections are requested here and approved by a supervisor; the original stays in the log.</p>
    ${pending.length ? `<div class="card" style="margin-bottom:14px"><h3>Waiting for supervisor approval (${pending.length})</h3>${pending.map((p, i) => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0"><span>${esc(p.what)}</span>${st.role !== "clerk" ? `<button class="btn small" data-ok="${i}">Approve</button>` : `<span class="tag warn">needs supervisor</span>`}</div>`).join("")}</div>` : ""}
    <div class="card"><table><thead><tr><th>#</th><th>Day</th><th>Time</th><th>Clerk</th><th>Farmer</th><th class="num">Paid kg</th><th class="num">KES</th><th>Source</th><th></th></tr></thead><tbody>
    ${rows.map((d) => `<tr><td class="mono">${d.id}</td><td>${d.day} Dec</td><td class="mono">${d.time || ""}</td><td>${esc(d.clerk || "")}</td><td>${esc(farmerBy(d.farmer).name)}</td><td class="num">${fmt(d.paid, 1)}</td><td class="num">${fmt(d.amount)}</td><td>${d.source === "scale" ? "<span class='tag lock'>scale</span>" : "typed"}</td><td><button class="btn sec small" data-c="${d.id}">Correct</button></td></tr>`).join("")}
    </tbody></table></div>
    <div class="card" style="margin-top:14px"><h3>Corrections log</h3><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>Status</th></tr></thead><tbody>${audit.map((a) => `<tr><td>${esc(a.when)}</td><td>${esc(a.who)}</td><td>${esc(a.what)}</td><td>${esc(a.status)}</td></tr>`).join("")}</tbody></table>
    <p class="note">This protects the clerk as much as the owner: every change has a reason and an approver.</p></div>`;
    V.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => {
      const d = deliveries.find((x) => x.id === b.dataset.c);
      modal(`<h3>Request a correction: ${d.id}</h3><label class="f">Field</label><select class="in" id="cF"><option value="gross">Gross (kg)</option><option value="bags">Bags</option></select>
        <label class="f" style="margin-top:10px">New value</label><input id="cV" type="number" step="0.1" value="${d.gross}"><label class="f" style="margin-top:10px">Reason</label>
        <select class="in" id="cR"><option>farmer query</option><option>typing error</option><option>scale re-weigh</option></select><div class="row" style="margin-top:14px"><button class="btn" id="cGo">Send for approval</button></div>`);
      $("#cGo").onclick = () => { pending.push({ id: d.id, field: $("#cF").value, value: +$("#cV").value, reason: $("#cR").value, what: `#${d.id}: ${$("#cF").value} ${d[$("#cF").value]} → ${$("#cV").value} (${$("#cR").value})` }); save(); $("#modal").hidden = true; VIEWS.deliveries(); };
    });
    V.querySelectorAll("[data-ok]").forEach((b) => b.onclick = () => {
      const p = pending.splice(+b.dataset.ok, 1)[0], i = deliveries.findIndex((x) => x.id === p.id), d = deliveries[i];
      const nd = mkDelivery(Object.assign({}, d, { no: +d.id.slice(2), [p.field]: p.value })); deliveries[i] = nd;
      audit.unshift({ when: "27 Dec " + new Date().toTimeString().slice(0, 5), who: "Clerk J.K.", what: "Correction on " + p.what, status: "approved by " + (st.role === "owner" ? "owner" : "supervisor") });
      save(); VIEWS.deliveries();
    });
  };

  VIEWS.farmers = function () {
    const missing = farmers.filter((f) => !f.pin);
    V.innerHTML = `<h1>${st.mode === "dairy" ? "Members" : "Farmers"}</h1><p class="sub">Farmer register. Each farmer gets a data notice when their details are collected; the buyer owns the data.</p>
    <div class="grid g3" style="margin-bottom:14px"><div class="card tile"><div class="big">${farmers.length}</div><div class="lab">farmers on the register</div></div>
      <div class="card tile"><div class="big" style="color:var(--sorghum)">${missing.length}</div><div class="lab">missing a KRA PIN: their purchases cannot be invoiced yet</div></div>
      <div class="card tile"><div class="big">${kes(missing.reduce((a, f) => a + deliveries.filter((d) => d.farmer === f.id).reduce((x, d) => x + d.amount, 0), 0))}</div><div class="lab">bought from them this month</div></div></div>
    <div class="card"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="margin:0">Register</h3><button class="btn small" id="addF">Add farmer</button></div>
    <table><thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>KRA PIN</th><th class="num">Paid kg (Dec)</th></tr></thead><tbody>
    ${farmers.map((f) => `<tr><td class="mono">${f.id}</td><td>${esc(f.name)}</td><td class="mono">${esc(f.phone)}</td><td>${f.pin ? `<span class="mono">${f.pin.slice(0, 3)}•••••${f.pin.slice(-2)}</span> <span class="tag">format OK</span>` : `<span class="tag warn">missing</span>`}</td><td class="num">${fmt(monthTotal(f.id), 1)}</td></tr>`).join("")}
    </tbody></table><p class="note">"Format OK" means the PIN has the right shape. Checking it against KRA is done by the buyer on KRA's public PIN checker; we never log in to KRA.</p></div>`;
    $("#addF").onclick = () => {
      modal(`<h3>Add farmer</h3><label class="f">Name</label><input id="nN"><label class="f" style="margin-top:10px">Phone</label><input id="nP" placeholder="07XXXXXXXX">
        <label class="f" style="margin-top:10px">KRA PIN (optional now)</label><input id="nK" placeholder="A012345678Z"><p class="note" id="nMsg"></p>
        <label class="row" style="margin-top:8px"><input type="checkbox" id="nC" style="width:auto"> Farmer has been given the data notice</label><div class="row" style="margin-top:12px"><button class="btn" id="nGo">Save</button></div>`);
      $("#nGo").onclick = () => {
        const p = $("#nK").value.trim().toUpperCase();
        if (!$("#nN").value.trim()) return ($("#nMsg").textContent = "Name is required.");
        if (p && !/^[AP]\d{9}[A-Z]$/.test(p)) return ($("#nMsg").textContent = "PIN format looks wrong: one letter, nine digits, one letter.");
        if (!$("#nC").checked) return ($("#nMsg").textContent = "Give the farmer the data notice first.");
        farmers.push({ id: "F-" + String(190 + farmers.length).padStart(4, "0"), name: $("#nN").value.trim(), phone: $("#nP").value.trim(), pin: p, notice: true }); save(); $("#modal").hidden = true; VIEWS.farmers();
      };
    };
  };

  function acceptanceBands() {
    // status comes from the KRA export the buyer imports; days left = 30 - days since invoice date (invoices raised 1 Dec for November purchases in this sample)
    const fs = farmers.filter((f) => f.pin);
    const bands = [{ lab: "0-7 days left", n: 0, kes: 0 }, { lab: "8-14 days", n: 0, kes: 0 }, { lab: "15-30 days", n: 0, kes: 0 }];
    let accepted = 0, waiting = [];
    fs.forEach((f, i) => {
      const amt = deliveries.filter((d) => d.farmer === f.id).reduce((a, d) => a + d.amount, 0);
      if (i % 4 === 0) { const left = [3, 9, 18, 6, 12][i % 5]; const b = left <= 7 ? 0 : left <= 14 ? 1 : 2; bands[b].n++; bands[b].kes += amt; waiting.push({ f, left, amt }); }
      else accepted++;
    });
    return { bands, accepted, waiting: waiting.sort((a, b) => a.left - b.left) };
  }

  VIEWS.month = function () {
    if (st.mode === "pro") return proAcceptance();
    const n = deliveries.length, hours = n * 1 / 60, ab = acceptanceBands(), missing = farmers.filter((f) => !f.pin);
    const tot = deliveries.reduce((a, d) => a + d.amount, 0);
    V.innerHTML = `<h1>December at a glance</h1><p class="sub">Everything for month end in one place. Figures below are calculated from this sample's records.</p>
    <div class="card value" style="margin-bottom:14px"><h3>This month (example)</h3><div class="grid g4">
      <div class="tile"><div class="big">~${fmt(hours, 0)} h</div><div class="lab">retyping avoided (${fmt(n)} lines × 1 min)</div></div>
      <div class="tile"><div class="big">${fmt(n)}</div><div class="lab">receipts printed at the gate</div></div>
      <div class="tile"><div class="big">${st.payoutsImported ? "18/20" : "–"}</div><div class="lab">farmers paid by the 5th${st.payoutsImported ? "" : " (import payouts)"}</div></div>
      <div class="tile"><div class="big">${audit.filter((a) => /farmer query/.test(a.what)).length}</div><div class="lab">disputes settled from the record</div></div></div></div>
    <div class="grid g2">
      <div class="card"><h3>Invoices waiting for farmer acceptance</h3>${st.kraImported ? `
        <table><thead><tr><th>Days left</th><th class="num">Farmers</th><th class="num">KES</th></tr></thead><tbody>${ab.bands.map((b, i) => `<tr><td${i === 0 ? " style='color:var(--sorghum);font-weight:700'" : ""}>${b.lab}</td><td class="num">${b.n}</td><td class="num">${fmt(b.kes)}</td></tr>`).join("")}</tbody></table>
        <p class="note">Accepted: ${ab.accepted} farmers · auto-rejected so far: 0 · status from the KRA export imported 27 Dec.</p>
        <div class="row"><button class="btn small" id="notify">Notify waiting farmers by SMS</button></div>` :
        `<p>Import the invoice-status list you download from your eTIMS account to see who has accepted.</p><button class="btn small" id="imp">Import KRA status file (sample)</button><p class="note">We never log in to KRA; you download the list and import it here.</p>`}</div>
      <div class="card"><h3>Farmers missing a KRA PIN</h3><div class="tile"><div class="big" style="color:var(--sorghum)">${missing.length}</div><div class="lab">${kes(missing.reduce((a, f) => a + deliveries.filter((d) => d.farmer === f.id).reduce((x, d) => x + d.amount, 0), 0))} bought from them cannot be invoiced yet</div></div>
        <p class="note">${missing.map((f) => esc(f.name)).join(", ")}</p><button class="btn sec small" id="toF">Open the register</button></div>
      <div class="card"><h3>Payouts vs deliveries</h3>${st.payoutsImported ? `<p><b>2 farmers unmatched</b>, KES 3,840 difference. Everyone else's payout matches their deliveries.</p><table><thead><tr><th>Farmer</th><th class="num">Delivered KES</th><th class="num">Paid KES</th></tr></thead><tbody><tr><td>Otieno S.</td><td class="num">${fmt(18480)}</td><td class="num">${fmt(16200)}</td></tr><tr><td>Kamau D.</td><td class="num">${fmt(9860)}</td><td class="num">${fmt(8300)}</td></tr></tbody></table>` :
        `<p>Import your M-Pesa or bank payout file to check every farmer was paid what they delivered.</p><button class="btn small" id="pay">Import payout file (sample)</button>`}</div>
      <div class="card"><h3>Month-end files</h3><p>Purchases this month: <b>${kes(tot)}</b> across ${fmt(n)} deliveries.</p>
        <div class="row"><button class="btn" id="kra">Download KRA purchase file (CSV)</button><button class="btn sec" id="acc">Accountant pack</button></div>
        <p class="note">You upload the file to KRA's buyer-initiated invoicing with your own login; your tax agent reviews it first. Column order follows KRA's sample template (to be confirmed before launch).</p></div>
    </div>`;
    if ($("#imp")) $("#imp").onclick = () => { st.kraImported = true; store.set("kraImported", true); VIEWS.month(); };
    if ($("#pay")) $("#pay").onclick = () => { st.payoutsImported = true; store.set("payoutsImported", true); VIEWS.month(); };
    if ($("#notify")) $("#notify").onclick = () => modal(`<h3>SMS to ${ab.waiting.length} farmers</h3>${ab.waiting.slice(0, 3).map((w) => `<div class="sms" style="margin-bottom:8px">Uzanova for Sample Mill: ${esc(w.f.name)}, an invoice for your November deliveries is waiting on *222#. ${w.left} days left to accept or reject it.</div>`).join("")}<p class="note">Kiswahili and English. Farmers can reply STOP to opt out.</p>`);
    $("#toF").onclick = () => go("farmers");
    $("#acc").onclick = () => go("accountant");
    $("#kra").onclick = () => {
      const rows = [["Purchase date", "Supplier PIN", "Supplier name", "Item", "Quantity (kg)", "Unit price (KES)", "Amount (KES)"]].concat(
        deliveries.filter((d) => farmerBy(d.farmer).pin).map((d) => [`2026-12-${String(d.day).padStart(2, "0")}`, farmerBy(d.farmer).pin, farmerBy(d.farmer).name, d.crop, d.paid.toFixed(1), S.price.toFixed(2), d.amount.toFixed(2)]));
      download("sample_kra_purchase_file_dec.csv", rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n"));
    };
  };

  function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click(); }

  VIEWS.statements = function () {
    V.innerHTML = `<h1>${st.mode === "dairy" ? "Member" : "Farmer"} statements</h1><p class="sub">Sent by SMS on the 1st of each month, in Kiswahili or English.</p>
    <div class="card"><div class="row"><select class="in" id="sF" style="max-width:320px">${farmers.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select>
    <select class="in" id="sL" style="max-width:160px"><option value="en">English</option><option value="sw">Kiswahili</option></select></div><div id="sOut" style="margin-top:14px"></div></div>`;
    const upd = () => {
      const f = farmerBy($("#sF").value), ds = deliveries.filter((d) => d.farmer === f.id), kg = ds.reduce((a, d) => a + d.paid, 0), amt = ds.reduce((a, d) => a + d.amount, 0);
      $("#sOut").innerHTML = $("#sL").value === "en" ? `<div class="sms">Uzanova for Sample Mill: ${esc(f.name)}, December: ${ds.length} deliveries, ${fmt(kg, 1)} kg paid weight, ${kes(amt)}. Payment due 5 Jan. Questions? Call the mill.</div>`
        : `<div class="sms">Uzanova kwa Sample Mill: ${esc(f.name)}, Desemba: mizigo ${ds.length}, kilo ${fmt(kg, 1)}, ${kes(amt)}. Malipo tarehe 5 Jan. Maswali? Piga simu kwa kinu.</div>`;
    };
    $("#sF").oninput = upd; $("#sL").oninput = upd; upd();
  };

  VIEWS.accountant = function () {
    const n = deliveries.length, tot = deliveries.reduce((a, d) => a + d.amount, 0);
    const inv = deliveries.filter((d) => farmerBy(d.farmer).pin), invTot = inv.reduce((a, d) => a + d.amount, 0);
    const rows = [["Deliveries recorded", n, tot], ["Purchases in the KRA file (farmers with a PIN)", inv.length, invTot], ["Purchases without a farmer PIN", n - inv.length, tot - invTot],
                  ["Payouts made", st.payoutsImported ? n - 2 : "import", st.payoutsImported ? tot - 3840 : "–"], ["Exceptions to review", st.payoutsImported ? 2 : "–", st.payoutsImported ? 3840 : "–"]];
    V.innerHTML = `<h1>Accountant pack: December</h1><p class="sub">Prepared from the buyer's records. Filing and advice stay with the buyer's accountant or licensed tax agent.</p>
    <div class="card"><table><thead><tr><th>Line</th><th class="num">Count</th><th class="num">KES</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td class="num">${typeof r[1] === "number" ? fmt(r[1]) : r[1]}</td><td class="num">${typeof r[2] === "number" ? fmt(r[2]) : r[2]}</td></tr>`).join("")}</tbody></table>
    <div class="row" style="margin-top:14px"><button class="btn" id="accDl">Download pack (CSV)</button></div><p class="note">Every line links back to the delivery, the receipt and the payout.</p></div>`;
    $("#accDl").onclick = () => download("sample_accountant_pack_dec.csv", rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n"));
  };

  VIEWS.books = function () {
    const ds = deliveries.slice(-12).reverse(), maize = deliveries.filter((d) => /Maize/.test(d.crop)).reduce((a, d) => a + d.paid, 0) / 1000;
    V.innerHTML = `<h1>Books (Lite + Books)</h1><p class="sub">For buyers with no accounting system: hosted ERPNext or Odoo. Every Uzanova delivery is posted as a purchase receipt automatically.</p>
    <div class="grid g3" style="margin-bottom:14px"><div class="card tile value"><div class="big">${fmt(deliveries.length)}</div><div class="lab">purchases posted</div></div><div class="card tile value"><div class="big">0</div><div class="lab">lines typed by hand</div></div>
    <div class="card tile"><div class="big">${fmt(maize, 1)} t</div><div class="lab">maize recorded in · compare with your store count <input id="cnt" type="number" step="0.1" placeholder="counted t" style="margin-top:6px"></div><div class="note" id="gap"></div></div></div>
    <div class="card"><table><thead><tr><th>Date</th><th>Supplier (farmer)</th><th>Item</th><th class="num">Kg</th><th class="num">KES</th><th>Status</th></tr></thead><tbody>${ds.map((d) => `<tr><td>${d.day} Dec</td><td>${esc(farmerBy(d.farmer).name)}</td><td>${esc(d.crop)}</td><td class="num">${fmt(d.paid, 1)}</td><td class="num">${fmt(d.amount)}</td><td><span class="tag">posted</span></td></tr>`).join("")}</tbody></table></div>`;
    $("#cnt").oninput = () => { const c = +$("#cnt").value; $("#gap").textContent = c ? `Gap: ${fmt(maize - c, 1)} t to explain` : ""; };
  };

  VIEWS.pro = function () {
    const sites = [["Site A", 612.0, 611.4, 4, 1, 93], ["Site B", 318.0, 318.0, 0, 0, 90], ["Site C", 201.0, 200.6, 2, 1, 88]];
    V.innerHTML = `<h1>All intake sites (Pro)</h1><p class="sub">Sample processor with three intake sites, posting into its own ERP. Reverse invoices go through the buyer's approved integrator.</p>
    <div class="grid g4" style="margin-bottom:14px"><div class="card tile"><div class="big">3 of 3</div><div class="lab">sites with payouts matched to deliveries</div></div><div class="card tile"><div class="big" style="color:var(--sorghum)">112</div><div class="lab">invoices due within 7 days</div></div>
    <div class="card tile"><div class="big" style="color:var(--sorghum)">38</div><div class="lab">farmers missing a PIN (list for follow-up)</div></div><div class="card tile value"><div class="big">0</div><div class="lab">ERP lines typed by hand</div></div></div>
    <div class="card"><table><thead><tr><th>Site</th><th class="num">Tonnes received</th><th class="num">Tonnes paid</th><th class="num">Unmatched lines</th><th class="num">Disputes</th><th class="num">Accepted</th><th>ERP</th></tr></thead><tbody>
    ${sites.map((s) => `<tr><td>${s[0]}</td><td class="num">${fmt(s[1], 1)}</td><td class="num">${fmt(s[2], 1)}</td><td class="num">${s[3]}</td><td class="num">${s[4]}</td><td class="num">${s[5]}%</td><td><span class="tag">posted</span></td></tr>`).join("")}</tbody></table>
    <p class="note">Acceptance status comes from the integrator, if it returns it; otherwise from the buyer's KRA export.</p></div>`;
  };
  function proAcceptance() {
    V.innerHTML = `<h1>Acceptance and PINs</h1><p class="sub">Across all sites.</p><div class="grid g3">${[["0-7 days left", 112, "KES 2.1M"], ["8-14 days", 240, "KES 4.6M"], ["15-30 days", 310, "KES 5.9M"]].map((b, i) => `<div class="card tile"><div class="big"${i === 0 ? " style='color:var(--sorghum)'" : ""}>${b[1]}</div><div class="lab">invoices, ${b[0]} · ${b[2]}</div></div>`).join("")}</div>
    <div class="card" style="margin-top:14px"><h3>Missing PINs by site</h3><table><thead><tr><th>Site</th><th class="num">Farmers</th><th class="num">KES not invoiceable</th></tr></thead><tbody><tr><td>Site A</td><td class="num">21</td><td class="num">${fmt(640000)}</td></tr><tr><td>Site B</td><td class="num">9</td><td class="num">${fmt(290000)}</td></tr><tr><td>Site C</td><td class="num">8</td><td class="num">${fmt(270000)}</td></tr></tbody></table></div>`;
  }
  VIEWS.erp = function () {
    V.innerHTML = `<h1>ERP posting</h1><p class="sub">Uzanova connects to the system the processor already uses. It never replaces it.</p>
    <div class="grid g3">${[["Sage 200", "connected", "goods-received notes + purchase invoices"], ["Tally", "connector planned", "CSV import until then"], ["QuickBooks / Zoho / Odoo", "available", "API"]].map((e) => `<div class="card"><h3>${e[0]}</h3><span class="tag">${e[1]}</span><p class="note">${e[2]}</p></div>`).join("")}</div>
    <div class="card" style="margin-top:14px"><h3>Last postings</h3><table><thead><tr><th>Time</th><th>Site</th><th>Document</th><th class="num">Lines</th><th>Status</th></tr></thead><tbody><tr><td>08:40</td><td>Site A</td><td>GRN batch 27 Dec</td><td class="num">96</td><td><span class="tag">posted</span></td></tr><tr><td>08:41</td><td>Site B</td><td>GRN batch 27 Dec</td><td class="num">51</td><td><span class="tag">posted</span></td></tr><tr><td>08:41</td><td>Site C</td><td>GRN batch 27 Dec</td><td class="num">33</td><td><span class="tag warn">1 line failed: supplier code missing</span></td></tr></tbody></table></div>`;
  };

  function flags() {
    const out = [], byFD = {};
    deliveries.forEach((d) => { const k = d.farmer + "|" + d.day; (byFD[k] = byFD[k] || []).push(d); });
    const toMin = (t) => t ? (+t.slice(0, 2)) * 60 + (+t.slice(3, 5)) : 0;
    Object.values(byFD).forEach((list) => { list.sort((a, b) => toMin(a.time) - toMin(b.time)); for (let i = 1; i < list.length; i++) if (toMin(list[i].time) - toMin(list[i - 1].time) <= 10) out.push({ sev: "high", type: "Same farmer twice within 10 minutes", detail: `${farmerBy(list[i].farmer).name}: ${list[i - 1].id} at ${list[i - 1].time} and ${list[i].id} at ${list[i].time} (${list[i].day} Dec, clerk ${list[i].clerk})`, clerk: list[i].clerk }); });
    deliveries.filter((d) => d.time && (toMin(d.time) < 6 * 60 || toMin(d.time) > 19 * 60)).forEach((d) => out.push({ sev: "medium", type: "Outside working hours (06:00-19:00)", detail: `${d.id} at ${d.time} on ${d.day} Dec, clerk ${d.clerk}`, clerk: d.clerk }));
    CLERKS.forEach((c) => {
      const mine = deliveries.filter((d) => d.clerk === c);
      const near = mine.filter((d) => d.moist <= S.limit && d.moist >= S.limit - 0.2).length / Math.max(1, mine.length);
      if (near > 0.3) out.push({ sev: "medium", type: "Moisture readings bunched just under the limit", detail: `Clerk ${c}: ${Math.round(near * 100)}% of readings within 0.2 of ${S.limit}% (others about 10%)`, clerk: c });
      const round = mine.filter((d) => d.source === "typed" && d.gross % 10 === 0).length / Math.max(1, mine.length);
      if (round > 0.2) out.push({ sev: "medium", type: "Too many round-number weights (typed)", detail: `Clerk ${c}: ${Math.round(round * 100)}% of typed weights end in 0 (expected about 10%)`, clerk: c });
    });
    farmers.filter((f) => !f.pin).forEach((f) => { const kg = monthTotal(f.id); if (kg > 8000) out.push({ sev: "low", type: "Large volume from a farmer with no PIN", detail: `${f.name}: ${fmt(kg, 0)} kg this month`, clerk: "" }); });
    return out;
  }

  VIEWS.controls = function () {
    if (st.mode === "pro") {
      V.innerHTML = `<h1>Controls and flags (all sites)</h1><p class="sub">Patterns worth a look, across intake sites. Flags are prompts to check, not proof of wrongdoing.</p>
      <div class="card"><table><thead><tr><th>Site</th><th class="num">Typed weights</th><th class="num">Day gaps vs store</th><th class="num">Flags open</th></tr></thead><tbody>
      <tr><td>Site A</td><td class="num">2%</td><td class="num">0.6 t</td><td class="num">3</td></tr><tr><td>Site B</td><td class="num">0%</td><td class="num">0.0 t</td><td class="num">0</td></tr><tr><td>Site C</td><td class="num">31%</td><td class="num">0.4 t</td><td class="num">5</td></tr></tbody></table>
      <p class="note">Site C has no Gate Lock yet: its weights are typed, so it gets more flags. Example data.</p></div>`; return;
    }
    const fl = flags();
    V.innerHTML = `<h1>Controls and flags</h1><p class="sub">The app cannot stop every trick, but it makes them hard to do, easy to spot and traceable to a person. Flags are prompts to check, not proof of wrongdoing.</p>
    <div class="grid g4" style="margin-bottom:14px">
      <div class="card tile"><div class="big">${fl.filter((f) => f.sev === "high").length}</div><div class="lab">high flags</div></div>
      <div class="card tile"><div class="big">${fl.length}</div><div class="lab">flags this month</div></div>
      <div class="card tile"><div class="big">${Math.round(100 * deliveries.filter((d) => d.source === "typed").length / deliveries.length)}%</div><div class="lab">weights typed by hand (Gate Lock makes this 0%)</div></div>
      <div class="card tile value"><div class="big">0</div><div class="lab">deleted entries (there is no delete)</div></div></div>
    <div class="card"><h3>Flags</h3><table><thead><tr><th>Level</th><th>What</th><th>Detail</th></tr></thead><tbody>${fl.map((f) => `<tr><td>${f.sev === "high" ? "<span class='tag warn'>high</span>" : f.sev === "medium" ? "<span class='tag lock'>medium</span>" : "<span class='tag'>low</span>"}</td><td>${esc(f.type)}</td><td>${esc(f.detail)}</td></tr>`).join("")}</tbody></table></div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3>Built-in controls</h3><ul><li>Farmer picked from the register; the supervisor, not the clerk, adds farmers.</li><li>Every entry carries clerk, device, time and a sequence number; gaps are flagged.</li><li>Instant SMS and printed receipt: the farmer checks the weight.</li><li>No delete; corrections need a supervisor and a reason.</li><li>Payouts go from the recorded figures to M-Pesa or bank.</li><li>Gate Lock: weight read from the instrument, signed ticket.</li></ul></div>
      <div class="card"><h3>What the app cannot stop on its own</h3><ul><li>Water added to milk, or chemicals that fool a moisture meter.</li><li>Swapped vehicle tare.</li><li>A clerk and farmer agreeing a false figure on a typed site.</li></ul><p class="note">The answers are Gate Lock, the daily reconciliation and these flags. We say this plainly to buyers.</p></div></div>`;
  };

  VIEWS.recon = function () {
    const days = [21, 22, 23, 24, 25, 26, 27];
    const store_ = { 21: 0, 22: 0.4, 23: 0, 24: 0.7, 25: 0, 26: 0.1, 27: 0 };
    const unit = st.mode === "dairy" ? "L (tank dip)" : "kg (store intake)";
    V.innerHTML = `<h1>Daily reconciliation</h1><p class="sub">Every morning: what the gate recorded yesterday vs what reached the store${st.mode === "dairy" ? " or the tank" : ""}. A gap shows up the next day, not at month end.</p>
    <div class="card"><table><thead><tr><th>Day</th><th class="num">Recorded at the gate (kg)</th><th class="num">Counted in ${unit}</th><th class="num">Gap</th><th>Status</th></tr></thead><tbody>
    ${days.map((d) => { const rec = deliveries.filter((x) => x.day === d).reduce((a, x) => a + x.paid, 0); const cnt = rec * (1 - store_[d] / 100); const gap = rec - cnt;
      return `<tr><td>${d} Dec</td><td class="num">${fmt(rec, 1)}</td><td class="num">${fmt(cnt, 1)}</td><td class="num">${fmt(gap, 1)}</td><td>${gap > 20 ? "<span class='tag warn'>check</span>" : "<span class='tag'>ok</span>"}</td></tr>`; }).join("")}
    </tbody></table>
    <div class="row" style="margin-top:12px"><label class="f" style="margin:0">Enter today's store count (kg)</label><input id="rc" type="number" style="max-width:180px"><span class="note" id="rcMsg"></span></div>
    <p class="note">Store or tank counts are entered by someone other than the gate clerk. Example data.</p></div>`;
    $("#rc").oninput = () => { const rec = deliveries.filter((x) => x.day === 27).reduce((a, x) => a + x.paid, 0), c = +$("#rc").value; $("#rcMsg").textContent = c ? `Recorded today ${fmt(rec, 1)} kg · gap ${fmt(rec - c, 1)} kg` : ""; };
  };

  VIEWS.clerks = function () {
    const fl = flags();
    V.innerHTML = `<h1>Clerk accountability</h1><p class="sub">Per clerk, this month. This protects honest clerks as much as it exposes problems: every number has a name, a time and a reason.</p>
    <div class="card"><table><thead><tr><th>Clerk</th><th>Device</th><th class="num">Deliveries</th><th class="num">Typed weights</th><th class="num">Corrections</th><th class="num">Flags</th><th class="num">Avg moisture</th></tr></thead><tbody>
    ${CLERKS.map((c) => { const mine = deliveries.filter((d) => d.clerk === c); const corr = audit.filter((a) => a.who.indexOf(c) >= 0).length + (c === "J.K." ? 0 : 0);
      return `<tr><td>${c}</td><td class="mono">TAB-0${CLERKS.indexOf(c) + 1}</td><td class="num">${mine.length}</td><td class="num">${Math.round(100 * mine.filter((d) => d.source === "typed").length / Math.max(1, mine.length))}%</td><td class="num">${corr}</td><td class="num">${fl.filter((f) => f.clerk === c).length}</td><td class="num">${fmt(mine.reduce((a, d) => a + d.moist, 0) / Math.max(1, mine.length), 2)}%</td></tr>`; }).join("")}
    </tbody></table><p class="note">Look at the flags behind any high number before drawing conclusions. Example data with planted patterns to show how flags work.</p></div>`;
  };

  VIEWS.settings = function () {
    V.innerHTML = `<h1>Settings</h1><p class="sub">Set by the buyer. The rules are the buyer's; Uzanova only applies them consistently.</p>
    <div class="card"><div class="grid g3">
      <div><label class="f">Moisture limit (%)</label><input id="sLim" type="number" step="0.1" value="${S.limit}"></div>
      <div><label class="f">Price per kg (KES)</label><input id="sPr" type="number" step="0.5" value="${S.price}"></div>
      <div><label class="f">Tare per bag (kg)</label><input id="sTa" type="number" step="0.1" value="${S.tarePerBag}"></div>
      <div><label class="f">Milk price per litre (KES)</label><input id="sMp" type="number" step="0.5" value="${S.milkPrice}"></div>
      <div><label class="f">Minimum milk density</label><input id="sMd" type="number" step="0.001" value="${S.minDensity}"></div>
    </div><p class="note">Moisture deduction = net × (reading − limit) ÷ (100 − limit). Roles: clerks record, supervisors approve corrections, owners see everything.</p>
    <div class="row"><button class="btn" id="sSave">Save settings</button><button class="btn sec" id="sReset">Reset sample data</button></div></div>`;
    $("#sSave").onclick = () => { S.limit = +$("#sLim").value; S.price = +$("#sPr").value; S.tarePerBag = +$("#sTa").value; S.milkPrice = +$("#sMp").value; S.minDensity = +$("#sMd").value; save(); modal("<h3>Saved</h3><p>New deliveries use these settings.</p>"); };
    $("#sReset").onclick = () => { try { Object.keys(localStorage).filter((k) => k.startsWith("uz2_")).forEach((k) => localStorage.removeItem(k)); } catch (e) { } location.reload(); };
  };

  VIEWS.about = function () {
    V.innerHTML = `<h1>About this mockup</h1><p class="sub">A clickable sample of the Uzanova app. Everything here runs in your browser with made-up data.</p>
    <div class="grid g2"><div class="card"><h3>What the app does</h3><ul>
      <li>Records each delivery once at the gate, works offline, prints the farmer's receipt and sends an SMS copy.</li>
      <li>Works out tare and the moisture deduction from the buyer's own rules.</li>
      <li>Keeps a farmer register, flags missing KRA PINs, and logs every correction with an approver.</li>
      <li>At month end: builds the KRA purchase file for the buyer to upload, shows who still has to accept, matches payouts to deliveries, sends statements, and prepares the accountant pack.</li></ul></div>
    <div class="card"><h3>Packages</h3><ul><li><b>Lite</b>: everything on the left, for small mills, aggregators and co-ops.</li><li><b>Lite + Books</b>: adds hosted books (ERPNext or Odoo) for buyers with no accounting system.</li>
      <li><b>Pro</b>: several intake sites, posting into the processor's own ERP, reverse invoices through an approved integrator.</li><li><b>Gate Lock</b>: add-on that reads weight (and moisture where the meter allows) straight from the instrument.</li></ul></div>
    <div class="card"><h3>What we never do</h3><ul><li>Log in to KRA or upload for the buyer.</li><li>Give tax advice or promise tax outcomes (the buyer's tax agent advises).</li><li>Open, adjust or touch the seal of a stamped scale.</li></ul></div>
    <div class="card"><h3>Try it</h3><ol><li>Record a delivery on <b>New delivery</b> and print the receipt.</li><li>Switch on <b>Gate Lock</b> at the top and press <b>Read from scale</b>.</li><li>Request a correction on <b>Deliveries</b>, then switch role to <b>Supervisor</b> and approve it.</li><li>On <b>Month at a glance</b>, import the sample KRA status and payout files, then download the KRA file.</li><li>Switch the workspace to the dairy co-op or the processor.</li></ol></div></div>`;
  };

  // ---------- top bar
  $("#mode").value = st.mode; $("#gatelock").checked = st.gatelock; $("#role").value = st.role;
  $("#mode").onchange = (e) => { st.mode = e.target.value; store.set("mode", st.mode); st.view = st.mode === "pro" ? "pro" : "gate"; renderNav(); VIEWS[st.view](); };
  $("#gatelock").onchange = (e) => { st.gatelock = e.target.checked; store.set("gatelock", st.gatelock); if (st.view === "gate") VIEWS.gate(); };
  $("#role").onchange = (e) => { st.role = e.target.value; store.set("role", st.role); if (st.view === "deliveries") VIEWS.deliveries(); };
  window.addEventListener("offline", () => $("#sync").textContent = "Offline · saving on this device");
  window.addEventListener("online", () => $("#sync").textContent = "Online · synced");

  save();
  st.view = st.mode === "pro" ? "pro" : "gate";
  renderNav(); VIEWS[st.view]();
})();
