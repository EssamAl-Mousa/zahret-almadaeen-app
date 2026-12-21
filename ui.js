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

function switchTab(tab, btn) {
  document.querySelectorAll(".view-section").forEach(s=>s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
  document.getElementById("view-"+tab).classList.add("active");
  if(btn) btn.classList.add("active");
  const t = {settings:"الإعدادات",shops:"محلات المنطقة",new:"محل جديد",visits:"زيارات اليوم",admin:"لوحة المدير"};
  document.getElementById("headerTitle").textContent = t[tab];
  if(tab==="shops") renderShops(); if(tab==="visits") renderVisits(); if(tab==="admin") initAdminView();
}
