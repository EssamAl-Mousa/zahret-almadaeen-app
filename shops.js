function renderShops() {
  const c = document.getElementById("shopsContainer"), q = document.getElementById("searchShop").value.trim().toLowerCase();
  const list = state.customers.filter(x => (state.pin==="9999"||String(x["رمز المندوب"]).trim()===state.pin) && (!state.area||String(x["المنطقة"]).trim()===state.area) && (!q||String(x["اسم المحل"]).toLowerCase().includes(q)));
  document.getElementById("headerTitle").textContent = `محلات المنطقة (${list.length})`;
  c.innerHTML = list.length ? "" : `<div class="card" style="text-align:center;color:var(--text-muted);">لا توجد محلات في هذه المنطقة</div>`;
  list.forEach(s => {
    const id = s["معرف الزيارة"]||s["معرف الزبون"];
    const done = state.visits.some(v => String(v["معرف الزبون"])===String(id) && isToday(v["التاريخ والوقت"]));
    const ph = String(s["رقم الهاتف"]||"").replace(/\s+/g,"").slice(-9);
    const gps = String(s["الموقع الجغرافي"]||"").replace(/\s+/g,"");
    const div = document.createElement("div"); div.className="shop-card"+(done?" visited":"");
    const waHtml = ph ? `<a class="act-link" href="https://wa.me{ph}" target="_blank">💬 واتساب</a>` : `<span class="act-link" style="opacity:0.4;">واتساب</span>`;
    const mapHtml = gps ? `<a class="act-link" href="https://google.com{encodeURIComponent(gps)}" target="_blank">🧭 المسار</a>` : `<span class="act-link" style="opacity:0.4;">المسار</span>`;
    div.innerHTML = `<div class="shop-header"><h4 class="shop-title">${s["اسم المحل"]}</h4><span class="status-pill ${done?'pill-done':'pill-pending'}">${done?'✔ تمت الزيارة':'⏳ بانتظار الزيارة'}</span></div><div class="shop-meta">📍 ${s["المنطقة"]||""} | 📞 ${s["رقم الهاتف"]||"بدون رقم"}</div><div class="shop-actions"><button class="act-visit" type="button">📝 تسجيل زيارة</button>${waHtml}${mapHtml}</div>`;
    div.querySelector(".act-visit").onclick = () => openVisitModal(s);
    c.appendChild(div);
  });
}

async function submitNewCustomer() {
  const name=document.getElementById("newShopName").value.trim(), phone=document.getElementById("newShopPhone").value.trim(), file=document.getElementById("newShopPhoto").files.item(0);
  if(!state.pin||!state.area) return alert("اضبط الرمز والمنطقة من الإعدادات");
  if(!name||!file) return alert("أدخل اسم المحل والتقط صورة الواجهة");
  if(phone && state.customers.some(c=>String(c["رقم الهاتف"]).trim()===phone)) return alert("رقم الهاتف مسجل مسبقاً!");
  const rep=state.reps.find(r=>String(r["الرمز السري"]||r["رمز المندوب"]).trim()===state.pin);
  document.getElementById("loader").style.display="flex";
  const b64 = await toB64(file);
  try {
    const res = await fetch(SCRIPT_URL, {method:"POST", body:JSON.stringify({type:"newCustomer", repPin:state.pin, repName:rep?rep["اسم المندوب"]:"مندوب "+state.pin, shopName:name, phone:phone, area:state.area, visitDay:state.day, gps:state.currentGps||"", notes:document.getElementById("newShopNotes").value, photoBase64:b64})});
    const j = await res.json();
    if(j.status==="success") {
      document.getElementById("newShopName").value=""; document.getElementById("newShopPhone").value=""; document.getElementById("newShopPhoto").value="";
      await fetchAllData();
      openVisitModal({"معرف الزيارة":j.customerId,"اسم المحل":name,"الموقع الجغرافي":state.currentGps||""});
    }
  } catch(e) { alert("خطأ في الحفظ"); }
  document.getElementById("loader").style.display="none";
}
