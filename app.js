const SCRIPT_URL = "https://google.com";
const AREAS = new Array("حمدانية (مشاريع)","حمدانية (احياء)","حلب جديدة جنوبي","حلب جديدة شمالي","جمعية الزهراء","ميدان","سليمانية","ميسلون","شارع النيل","خالدية","جميلية","سماعيلية","فيض","سيف الدولة","إذاعة","جب الحلبي","زبدية","شعار","كرم الجبل","طريق الباب","حلوانية","سكري","وكالات","انصاري","تل الزرازير","فردوس","مساكن الفردوس","مرجة","شيخ سعيد","صالحين","بستان القصر","الشهباء","موغامبو","نيرب","جبرين","صلاح الدين","مشهد","عامرية","ميسر","جزماتي","كلاسة","حوض القلعة","معادي","هنانو","حيدرية","صاخور","بستان الباشا","هلك","اعظمية","اكرمية","فرقان","اشرفية","سريان الجديدة","بني زيد","شيخ مقصود شرقي","شيخ مقصود غربي","مرديان","مارتيني","محافظة","سريان قديمة","محطة","شيخ طه","عزيزية");
const DAYS = new Array("السبت","الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس");
const REP_COLORS = new Array("#EF4444","#3B82F6","#10B981","#F59E0B","#8B5CF6","#EC4899","#14B8A6");

document.getElementById("appRoot").innerHTML = `
<section id="view-settings" class="view-section active">
  <div class="card">
    <h3 style="margin-top:0;color:var(--accent-mint);">إعدادات الجولة اليومية</h3>
    <label>الرمز السري للمندوب (PIN)</label>
    <input type="text" id="setPin" placeholder="أدخل الرمز السري (مثلاً 101)">
    <label>منطقة اليوم (اضغط للاختيار أو اكتب للبحث)</label>
    <div class="dropdown-wrap">
      <input type="text" id="setArea" placeholder="اختر أو اكتب اسم الحي..." onfocus="filterAreas()" oninput="filterAreas()" autocomplete="off">
      <div class="area-list" id="areaDropdown"></div>
    </div>
    <label>يوم الجولة</label>
    <div class="btn-group" id="dayButtons"></div>
    <button class="btn-primary" type="button" onclick="saveSettings()">حفظ الإعدادات وبدء العمل</button>
  </div>
  <div class="card" id="repInfoCard" style="display:none;"><div style="font-size:0.9rem;">المندوب النشط: <strong id="activeRepName" style="color:var(--accent-mint);"></strong></div></div>
</section>
<section id="view-shops" class="view-section">
  <div class="badge-guide">📍 محلات المنطقة المختارة فقط. اضغط على المحل لتسجيل زيارة جديدة له.</div>
  <input type="text" id="searchShop" placeholder="🔍 بحث باسم المحل..." oninput="renderShops()">
  <div id="shopsContainer"></div>
</section>
<section id="view-new" class="view-section">
  <div class="badge-warn">⚠️ لإضافة محل جديد لأول مرة فقط. المحلات المسجلة مسبقاً تُسجل زيارتها من "محلات المنطقة".</div>
  <div class="card">
    <label>اسم المحل *</label><input type="text" id="newShopName" placeholder="اسم المحل التجاري">
    <label>رقم الهاتف (اختياري)</label><input type="tel" id="newShopPhone" placeholder="09xxxxxxxx">
    <label>صورة واجهة المحل (كاميرا مباشرة) *</label><input type="file" id="newShopPhoto" accept="image/*" capture="environment">
    <label>الموقع الجغرافي (GPS)</label><input type="text" id="newShopGps" readonly placeholder="جاري التقاط الإحداثيات...">
    <label>ملاحظات</label><input type="text" id="newShopNotes" placeholder="ملاحظات...">
    <button class="btn-primary" type="button" onclick="submitNewCustomer()">حفظ المحل والانتقال لتسجيل الزيارة</button>
  </div>
</section>
<section id="view-visits" class="view-section">
  <div class="stat-grid">
    <div class="stat-box"><span class="stat-num" id="todayCount">0</span><span class="stat-label">زيارات اليوم</span></div>
    <div class="stat-box"><span class="stat-num" id="monthCount">0</span><span class="stat-label">إنجازي الشهري</span></div>
  </div>
  <div id="todayVisitsContainer"></div>
</section>
<section id="view-admin" class="view-section">
  <div id="adminLockMsg" class="badge-warn">🔒 مخصصة للمدير (أدخل 9999 في الإعدادات).</div>
  <div id="adminContent" style="display:none;">
    <div id="map"></div>
    <div class="card"><label>تصفية حسب المندوب</label><select id="adminRepFilter" onchange="renderAdminMap()"><option value="ALL">جميع المندوبين</option></select></div>
    <div class="stat-grid">
      <div class="stat-box"><span class="stat-num" id="admTotalShops">0</span><span class="stat-label">إجمالي المحلات</span></div>
      <div class="stat-box"><span class="stat-num" id="admTodayVisits">0</span><span class="stat-label">زيارات اليوم</span></div>
    </div>
  </div>
</section>
<div class="modal" id="visitModal"><div class="modal-content">
  <div style="display:flex;justify-content:space-between;margin-bottom:12px;"><h3 id="modalShopTitle" style="margin:0;color:var(--accent-mint);">تسجيل زيارة</h3><button type="button" onclick="closeVisitModal()" style="background:none;border:none;color:#fff;font-size:1.2rem;">✖</button></div>
  <div id="distanceStatus" class="badge-guide">📡 جاري التحقق من المسافة...</div>
  <label>تصنيف الزبون *</label>
  <div class="btn-group"><button type="button" class="toggle-btn" onclick="selectStatus('زبون متعامل',this)">زبون متعامل</button><button type="button" class="toggle-btn" onclick="selectStatus('زبون غير متعامل',this)">زبون غير متعامل</button></div>
  <div id="activeCustomerFields" style="display:none;">
    <label>نوع العملية *</label>
    <div class="btn-group"><button type="button" class="toggle-btn" onclick="selectTrans('فاتورة',this)">فاتورة</button><button type="button" class="toggle-btn" onclick="selectTrans('سند دفع',this)">سند دفع</button><button type="button" class="toggle-btn" onclick="selectTrans('طلبية مؤجلة',this)">طلبية مؤجلة</button></div>
    <label id="amountLabel">المبلغ *</label><input type="number" id="visitAmount" placeholder="المبلغ">
    <div id="receiptPhotoBox"><label>صورة الفاتورة/السند</label><input type="file" id="visitPhoto" accept="image/*" capture="environment"></div>
  </div>
  <div id="nonActiveFields" style="display:none;">
    <label>سبب عدم التعامل *</label>
    <div class="btn-group"><button type="button" class="toggle-btn" onclick="selectReason('السعر مرتفع',this)">السعر مرتفع</button><button type="button" class="toggle-btn" onclick="selectReason('البضاعة متوفرة',this)">البضاعة متوفرة</button><button type="button" class="toggle-btn" onclick="selectReason('مغلق أو غير موجود',this)">مغلق / غير موجود</button><button type="button" class="toggle-btn" onclick="selectReason('عدم توفر سيولة',this)">عدم توفر سيولة</button><button type="button" class="toggle-btn" onclick="selectReason('زيارة قادمة',this)">زيارة قادمة</button></div>
  </div>
  <label>ملاحظات</label><input type="text" id="visitNotes" placeholder="ملاحظات...">
  <button class="btn-primary" type="button" onclick="submitVisit()">حفظ الزيارة</button>
</div></div>
<nav class="bottom-nav">
  <button class="nav-item active" type="button" onclick="switchTab('settings',this)"><span class="nav-icon">⚙️</span>الإعدادات</button>
  <button class="nav-item" type="button" onclick="switchTab('shops',this)"><span class="nav-icon">🏪</span>محلات المنطقة</button>
  <button class="nav-item center-add" type="button" onclick="switchTab('new',this)"><span class="nav-icon">➕</span>محل جديد</button>
  <button class="nav-item" type="button" onclick="switchTab('visits',this)"><span class="nav-icon">📋</span>زيارات اليوم</button>
  <button class="nav-item" type="button" onclick="switchTab('admin',this)"><span class="nav-icon">🗺️</span>المدير</button>
</nav>`;

let state = { pin:localStorage.getItem("repPin")||"", area:localStorage.getItem("repArea")||"", day:localStorage.getItem("repDay")||"السبت", reps:new Array(), customers:new Array(), visits:new Array(), currentGps:null, selectedShop:null, visitStatus:"", transType:"", nonReason:"" };
let mapInstance = null;

function initApp() {
  const dc = document.getElementById("dayButtons");
  DAYS.forEach(d => {
    let b = document.createElement("button"); b.type="button"; b.className="toggle-btn"+(d===state.day?" selected":""); b.textContent=d;
    b.onclick = () => { document.querySelectorAll("#dayButtons .toggle-btn").forEach(x=>x.classList.remove("selected")); b.classList.add("selected"); state.day=d; };
    dc.appendChild(b);
  });
  document.getElementById("setPin").value = state.pin;
  document.getElementById("setArea").value = state.area;
  document.addEventListener("click", e => { if(!e.target.closest(".dropdown-wrap")) document.getElementById("areaDropdown").style.display="none"; });
  if(navigator.geolocation) navigator.geolocation.watchPosition(p=>{ state.currentGps=`${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`; document.getElementById("newShopGps").value=state.currentGps; }, null, {enableHighAccuracy:true});
  fetchAllData();
}

function filterAreas() {
  const inp = document.getElementById("setArea"), list = document.getElementById("areaDropdown"), val = inp.value.trim();
  const matches = AREAS.filter(a => a.includes(val));
  list.innerHTML = "";
  if(!matches.length) { list.style.display="none"; return; }
  matches.forEach(a => {
    let div = document.createElement("div"); div.className="area-item"; div.textContent=a;
    div.onclick = () => { inp.value=a; state.area=a; list.style.display="none"; };
    list.appendChild(div);
  });
  list.style.display="block";
}

function saveSettings() {
  state.pin = document.getElementById("setPin").value.trim();
  state.area = document.getElementById("setArea").value.trim();
  if(!state.pin) return alert("أدخل الرمز السري");
  localStorage.setItem("repPin", state.pin); localStorage.setItem("repArea", state.area); localStorage.setItem("repDay", state.day);
  updateRepBanner(); renderShops(); renderVisits(); alert("تم الحفظ");
  const btns = document.querySelectorAll(".nav-item");
  switchTab(state.pin==="9999"?"admin":"shops", btns.item(state.pin==="9999"?4:1));
}

function updateRepBanner() {
  const rep = state.reps.find(r => String(r["الرمز السري"]||r["رمز المندوب"]).trim()===state.pin);
  const card = document.getElementById("repInfoCard");
  if(state.pin==="9999") { card.style.display="block"; document.getElementById("activeRepName").textContent="المدير العام"; }
else if(rep) { card.style.display="block"; document.getElementById("activeRepName").textContent=rep["اسم المندوب"]; }
}
async function fetchAllData() {
document.getElementById("loader").style.display="flex";
try {
const res = await fetch(${SCRIPT_URL}?action=getData);
const json = await res.json();
if(json.status==="success") { state.reps=json.reps||new Array(); state.customers=json.customers||new Array(); state.visits=json.visits||new Array(); updateRepBanner(); renderShops(); renderVisits(); if(state.pin==="9999") renderAdminMap(); }
} catch(e) { console.error(e); }
document.getElementById("loader").style.display="none";
}
function switchTab(tab, btn) {
document.querySelectorAll(".view-section").forEach(s=>s.classList.remove("active"));
document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
document.getElementById("view-"+tab).classList.add("active");
if(btn) btn.classList.add("active");
const t = {settings:"الإعدادات",shops:"محلات المنطقة",new:"محل جديد",visits:"زيارات اليوم",admin:"لوحة المدير"};
document.getElementById("headerTitle").textContent = t[tab];
if(tab==="shops") renderShops(); if(tab==="visits") renderVisits(); if(tab==="admin") initAdminView();
}
function isToday(ds) { if(!ds) return false; const d=new Date(ds), t=new Date(); return d.getDate()===t.getDate()&&d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear(); }
function isMonth(ds) { if(!ds) return false; const d=new Date(ds), t=new Date(); return d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear(); }
function renderShops() {
const c = document.getElementById("shopsContainer"), q = document.getElementById("searchShop").value.trim().toLowerCase();
const list = state.customers.filter(x => (state.pin==="9999"||String(x["رمز المندوب"]).trim()===state.pin) && (!state.area||String(x["المنطقة"]).trim()===state.area) && (!q||String(x["اسم المحل"]).toLowerCase().includes(q)));
document.getElementById("headerTitle").textContent = محلات المنطقة (${list.length});
c.innerHTML = list.length ? "" : <div class="card" style="text-align:center;color:var(--text-muted);">لا توجد محلات في هذه المنطقة</div>;
list.forEach(s => {
const id = s["معرف الزيارة"]||s["معرف الزبون"];
const done = state.visits.some(v => String(v["معرف الزبون"])===String(id) && isToday(v["التاريخ والوقت"]));
const ph = String(s["رقم الهاتف"]||"").replace(/\s+/g,"").slice(-9);
const gps = String(s["الموقع الجغرافي"]||"").replace(/\s+/g,"");
const div = document.createElement("div"); div.className="shop-card"+(done?" visited":"");
const waHtml = ph ? <a class="act-link" href="https://wa.me{ph}" target="_blank">💬 واتساب</a> : <span class="act-link" style="opacity:0.4;">واتساب</span>;
const mapHtml = gps ? <a class="act-link" href="https://google.com{encodeURIComponent(gps)}" target="_blank">🧭 المسار</a> : <span class="act-link" style="opacity:0.4;">المسار</span>;
div.innerHTML = <div class="shop-header"><h4 class="shop-title">${s["اسم المحل"]}</h4><span class="status-pill ${done?'pill-done':'pill-pending'}">${done?'✔ تمت الزيارة':'⏳ بانتظار الزيارة'}</span></div><div class="shop-meta">📍 ${s["المنطقة"]||""} | 📞 ${s["رقم الهاتف"]||"بدون رقم"}</div><div class="shop-actions"><button class="act-visit" type="button">📝 تسجيل زيارة</button>${waHtml}${mapHtml}</div>;
div.querySelector(".act-visit").onclick = () => openVisitModal(s);
c.appendChild(div);
});
}
function calcDist(g1, g2) {
if(!g1||!g2) return 0;
const p1=String(g1).split(",").map(Number), p2=String(g2).split(",").map(Number);
if(p1.length<2||p2.length<2||isNaN(p1.at(0))||isNaN(p2.at(0))) return 0;
const R=6371000, dLa=(p2.at(0)-p1.at(0))*Math.PI/180, dLo=(p2.at(1)-p1.at(1))*Math.PI/180;
const a=Math.sin(dLa/2)**2+Math.cos(p1.at(0)*Math.PI/180)*Math.cos(p2.at(0)Math.PI/180)Math.sin(dLo/2)**2; return R2Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function openVisitModal(s) {
const id = s["معرف الزيارة"]||s["معرف الزبون"];
if(state.visits.some(v=>String(v["معرف الزبون"])===String(id)&&isToday(v["التاريخ والوقت"]))) return alert("تم تسجيل زيارة لهذا المحل اليوم بالفعل!");
state.selectedShop=s; state.visitStatus=""; state.transType=""; state.nonReason="";
document.querySelectorAll("#visitModal .toggle-btn").forEach(b=>b.classList.remove("selected"));
document.getElementById("activeCustomerFields").style.display="none"; document.getElementById("nonActiveFields").style.display="none";
document.getElementById("modalShopTitle").textContent="زيارة: "+s["اسم المحل"];
const d = calcDist(state.currentGps, s["الموقع الجغرافي"]), box = document.getElementById("distanceStatus");
if(d>250 && state.pin!=="9999") { box.className="badge-warn"; box.textContent=⚠️ أنت بعيد بمسافة ${Math.round(d)} متر (الحد 250م).; }
else { box.className="badge-guide"; box.textContent=✅ موقعك مطابق (${Math.round(d)} متر).; }
document.getElementById("visitModal").style.display="block";
}
function closeVisitModal() { document.getElementById("visitModal").style.display="none"; }
function selectStatus(v,b) { state.visitStatus=v; b.parentElement.querySelectorAll(".toggle-btn").forEach(x=>x.classList.remove("selected")); b.classList.add("selected"); document.getElementById("activeCustomerFields").style.display=v==="زبون متعامل"?"block":"none"; document.getElementById("nonActiveFields").style.display=v==="زبون غير متعامل"?"block":"none"; }
function selectTrans(v,b) { state.transType=v; b.parentElement.querySelectorAll(".toggle-btn").forEach(x=>x.classList.remove("selected")); b.classList.add("selected"); document.getElementById("amountLabel").textContent=v==="طلبية مؤجلة"?"قيمة الطلبية (اختياري)":"المبلغ *"; document.getElementById("receiptPhotoBox").style.display=v==="طلبية مؤجلة"?"none":"block"; }
function selectReason(v,b) { state.nonReason=v; b.parentElement.querySelectorAll(".toggle-btn").forEach(x=>x.classList.remove("selected")); b.classList.add("selected"); }
function toB64(f) { return new Promise(r=>{ if(!f)return r(""); const rd=new FileReader(); rd.onload=()=>r(rd.result); rd.readAsDataURL(f); }); }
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
if(j.status==="success") { document.getElementById("newShopName").value=""; document.getElementById("newShopPhone").value=""; document.getElementById("newShopPhoto").value=""; await fetchAllData(); openVisitModal({"معرف الزيارة":j.customerId,"اسم المحل":name,"الموقع الجغرافي":state.currentGps||""}); }
} catch(e) { alert("خطأ في الحفظ"); }
document.getElementById("loader").style.display="none";
}
async function submitVisit() {
if(!state.visitStatus) return alert("اختر تصنيف الزبون");
if(calcDist(state.currentGps, state.selectedShop["الموقع الجغرافي"])>250 && state.pin!=="9999") return alert("يجب التواجد ضمن 250 متر من المحل");
const amt=document.getElementById("visitAmount").value;
if(state.visitStatus==="زبون متعامل" && (!state.transType || (state.transType!=="طلبية مؤجلة"&&!amt))) return alert("أكمل بيانات العملية والمبلغ");
if(state.visitStatus==="زبون غير متعامل" && !state.nonReason) return alert("اختر سبب عدم التعامل");
const rep=state.reps.find(r=>String(r["الرمز السري"]||r["رمز المندوب"]).trim()===state.pin);
document.getElementById("loader").style.display="flex";
const b64 = await toB64(document.getElementById("visitPhoto").files.item(0));
try {
const res = await fetch(SCRIPT_URL, {method:"POST", body:JSON.stringify({type:"newVisit", customerId:state.selectedShop["معرف الزيارة"]||state.selectedShop["معرف الزبون"], status:state.visitStatus, transactionType:state.transType, amount:amt, reason:state.nonReason, gps:state.currentGps||"", notes:document.getElementById("visitNotes").value, repPin:state.pin, repName:rep?rep["اسم المندوب"]:"مندوب "+state.pin, photoBase64:b64})});
const j = await res.json();
if(j.status==="success") { closeVisitModal(); await fetchAllData(); alert("تم حفظ الزيارة!"); }
} catch(e) { alert("خطأ في الحفظ"); }
document.getElementById("loader").style.display="none";
}
function renderVisits() {
const my = state.visits.filter(v=>state.pin==="9999"||String(v["رمز المندوب"]).trim()===state.pin);
const td = my.filter(v=>isToday(v["التاريخ والوقت"])), mn = my.filter(v=>isMonth(v["التاريخ والوقت"]));
document.getElementById("todayCount").textContent=td.length; document.getElementById("monthCount").textContent=mn.length;
const c = document.getElementById("todayVisitsContainer");
c.innerHTML = td.length ? "" : <div class="card" style="text-align:center;color:var(--text-muted);">لا توجد زيارات اليوم</div>;
td.forEach(v => {
const s = state.customers.find(x=>String(x["معرف الزيارة"]||x["معرف الزبون"])===String(v["معرف الزبون"]));
const div = document.createElement("div"); div.className="card";
div.innerHTML = <div style="display:flex;justify-content:space-between;"><strong>${s?s["اسم المحل"]:"محل"}</strong><span style="color:var(--accent-mint);font-size:0.8rem;">${v["تصنيف الزبون"]}</span></div><div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">${v["تصنيف الزبون"]==="زبون متعامل"?v["نوع العملية"]+" ("+(v["المبلغ"]||0)+")":v["سبب عدم التعامل"]}</div>;
c.appendChild(div);
});
}
function initAdminView() {
if(state.pin!=="9999") { document.getElementById("adminLockMsg").style.display="block"; document.getElementById("adminContent").style.display="none"; return; }
document.getElementById("adminLockMsg").style.display="none"; document.getElementById("adminContent").style.display="block";
const sel = document.getElementById("adminRepFilter"); sel.innerHTML=<option value="ALL">جميع المندوبين</option>;
state.reps.forEach(r => { let o=document.createElement("option"); o.value=r["رمز المندوب"]||r["الرمز السري"]; o.textContent=r["اسم المندوب"]; sel.appendChild(o); });
document.getElementById("admTotalShops").textContent=state.customers.length; document.getElementById("admTodayVisits").textContent=state.visits.filter(v=>isToday(v["التاريخ والوقت"])).length;
setTimeout(()=>{ if(!mapInstance && typeof L!=="undefined"){ mapInstance=L.map('map').setView(new Array(36.2021,37.1343),12); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapInstance); } if(mapInstance){ mapInstance.invalidateSize(); renderAdminMap(); } }, 200);
}
function renderAdminMap() {
if(!mapInstance) return;
mapInstance.eachLayer(l=>{ if(l instanceof L.CircleMarker) mapInstance.removeLayer(l); });
const fp = document.getElementById("adminRepFilter").value;
state.customers.forEach((c,i) => {
const rp = String(c["رمز المندوب"]).trim();
if(fp!=="ALL" && rp!==String(fp).trim()) return;
const g = String(c["الموقع الجغرافي"]||"").split(",").map(Number);
if(g.length===2 && !isNaN(g.at(0)) && !isNaN(g.at(1))) {
L.circleMarker(new Array(g.at(0),g.at(1)), {radius:8, fillColor:REP_COLORS.at(parseInt(rp||i)%REP_COLORS.length), color:"#fff", weight:2, fillOpacity:0.9})
.bindPopup(<b>${c["اسم المحل"]}</b><br>المندوب: ${c["اسم المندوب"]}<br>المنطقة: ${c["المنطقة"]}).addTo(mapInstance);
}
});
}
initApp();
