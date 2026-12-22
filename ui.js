document.getElementById("appRoot").innerHTML = `
<section id="view-map" class="view-section active">
  <div id="mapNotice" class="badge-guide" style="display:none;"></div>
  
  <div id="adminFilterBox" class="card" style="display:none; padding:12px;">
    <h4 style="margin:0 0 10px 0; color:var(--accent-gold);">👑 لوحة تحكم وتقارير المشرف</h4>
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
      <div>
        <label style="margin-bottom:4px;">المندوب</label>
        <select id="adminRepFilter" style="margin-bottom:8px; padding:8px;" onchange="renderMainMap()"><option value="ALL">جميع المندوبين</option></select>
      </div>
      <div>
        <label style="margin-bottom:4px;">المنطقة</label>
        <select id="adminAreaFilter" style="margin-bottom:8px; padding:8px;" onchange="renderMainMap()"><option value="ALL">جميع المناطق</option></select>
      </div>
    </div>
    <label style="margin-bottom:4px;">التاريخ (اتركه فارغاً لعرض الكل)</label>
    <div style="display:flex; gap:8px;">
      <input type="date" id="adminDateFilter" style="margin-bottom:0; padding:8px;" onchange="renderMainMap()">
      <button type="button" onclick="document.getElementById('adminDateFilter').value=''; renderMainMap();" style="background:var(--bg-input); border:1px solid var(--border); color:var(--accent-gold); border-radius:10px; padding:0 12px; font-weight:700; cursor:pointer;">الكل</button>
    </div>
  </div>

  <div id="mainMap"></div>

  <div class="stat-grid">
    <div class="stat-box"><span class="stat-num" id="mapNewShops">0</span><span class="stat-label">محلات جديدة مضافة</span></div>
    <div class="stat-box"><span class="stat-num" id="mapOldVisits">0</span><span class="stat-label">زيارات محلات قديمة</span></div>
  </div>

  <div id="adminReportSection" style="display:none;">
    <div class="card" style="overflow-x:auto;">
      <h4 style="margin:0 0 10px 0; color:var(--accent-gold);">📊 تقرير المندوبين (الألوان، الرموز، والإنجاز)</h4>
      <table style="width:100%; border-collapse:collapse; font-size:0.82rem; text-align:right;">
        <thead>
          <tr style="border-bottom:1px solid var(--accent-gold); color:var(--accent-gold);">
            <th style="padding:8px 4px;">اللون</th>
            <th style="padding:8px 4px;">المندوب</th>
            <th style="padding:8px 4px;">الرمز</th>
            <th style="padding:8px 4px;">محلات جديدة</th>
            <th style="padding:8px 4px;">زيارات قديمة</th>
          </tr>
        </thead>
        <tbody id="adminReportBody"></tbody>
      </table>
    </div>
  </div>
</section>

<section id="view-shops" class="view-section">
  <div class="badge-guide">📍 محلات المنطقة المختارة في الإعدادات. اضغط على المحل لتسجيل زيارة.</div>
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
    <div class="stat-box"><span class="stat-num" id="monthCount">0</span><span class="stat-label">إنجازي الشهري (للراتب)</span></div>
  </div>
  <div id="todayVisitsContainer"></div>
</section>

<section id="view-settings" class="view-section">
  <div class="card" style="text-align:center;">
    <img src="logo.png" alt="زهرة المدائن" style="width:90px; height:90px; border-radius:16px; border:2px solid var(--accent-gold); margin-bottom:8px;" onerror="this.style.display='none'">
    <h3 style="margin:0; color:var(--accent-gold);">شركة زهرة المدائن للتجارة والتوزيع</h3>
  </div>
  <div class="card">
    <label>الرمز السري للمندوب أو المدير (PIN)</label>
    <input type="text" id="setPin" placeholder="أدخل الرمز السري (مثلاً 101)">
    <label>منطقة اليوم (لقائمة محلات المنطقة)</label>
    <div class="dropdown-wrap">
      <input type="text" id="setArea" placeholder="اختر أو اكتب اسم الحي..." onfocus="filterAreas()" oninput="filterAreas()" autocomplete="off">
      <div class="area-list" id="areaDropdown"></div>
    </div>
    <label>يوم الجولة</label>
    <div class="btn-group" id="dayButtons"></div>
    <button class="btn-primary" type="button" onclick="saveSettings()">حفظ الإعدادات وعرض الخريطة</button>
  </div>
  <div class="card" id="repInfoCard" style="display:none;"><div style="font-size:0.9rem;">المستخدم النشط: <strong id="activeRepName" style="color:var(--accent-gold);"></strong></div></div>
</section>

<div class="modal" id="visitModal"><div class="modal-content">
  <div style="display:flex;justify-content:space-between;margin-bottom:12px;"><h3 id="modalShopTitle" style="margin:0;color:var(--accent-gold);">تسجيل زيارة</h3><button type="button" onclick="closeVisitModal()" style="background:none;border:none;color:#fff;font-size:1.2rem;">✖</button></div>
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
  <button class="nav-item active" type="button" onclick="switchTab('map',this)"><span class="nav-icon">🗺️</span>الخريطة</button>
  <button class="nav-item" type="button" onclick="switchTab('shops',this)"><span class="nav-icon">🏪</span>محلات المنطقة</button>
  <button class="nav-item center-add" type="button" onclick="switchTab('new',this)"><span class="nav-icon">➕</span>محل جديد</button>
  <button class="nav-item" type="button" onclick="switchTab('visits',this)"><span class="nav-icon">📋</span>زيارات اليوم</button>
  <button class="nav-item" type="button" onclick="switchTab('settings',this)"><span class="nav-icon">⚙️</span>الإعدادات</button>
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
  if(!state.pin) return alert("يرجى إدخال الرمز السري");
  localStorage.setItem("repPin", state.pin); localStorage.setItem("repArea", state.area); localStorage.setItem("repDay", state.day);
  updateRepBanner(); renderShops(); renderVisits();
  const btns = document.querySelectorAll(".nav-item");
  switchTab("map", btns.item(0));
}

function updateRepBanner() {
  const rep = state.reps.find(r => String(r["الرمز السري"]||r["رمز المندوب"]).trim()===state.pin);
  const card = document.getElementById("repInfoCard");
  if(state.pin==="9999") { card.style.display="block"; document.getElementById("activeRepName").textContent="المدير العام (صلاحية كاملة)"; }
  else if(rep) { card.style.display="block"; document.getElementById("activeRepName").textContent=rep["اسم المندوب"]; }
}

function switchTab(tab, btn) {
  document.querySelectorAll(".view-section").forEach(s=>s.classList.remove("active"));
document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
document.getElementById("view-"+tab).classList.add("active");
if(btn) btn.classList.add("active");
const t = {map:"خريطة الانتشار",shops:"محلات المنطقة",new:"إضافة محل جديد",visits:"زيارات اليوم",settings:"الإعدادات"};
document.getElementById("headerTitle").textContent = t[tab];
if(tab==="map") initMainMap();
if(tab==="shops") renderShops();
if(tab==="visits") renderVisits();
}
