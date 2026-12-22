```javascript
function sameDateStr(rawDate, targetYMD) {
  if(!targetYMD) return true;
  if(!rawDate) return false;
  const d = new Date(rawDate);
  if(isNaN(d.getTime())) return false;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` === targetYMD;
}

function getRepColor(pin, idx) {
  const num = parseInt(String(pin).replace(/\D/g, ""), 10);
  const index = isNaN(num) ? idx : num;
  return REP_COLORS.at(index % REP_COLORS.length);
}

async function fetchAllData() {
  document.getElementById("loader").style.display="flex";
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getData`);
    const json = await res.json();
    if(json.status==="success") {
      state.reps=json.reps||new Array();
      state.customers=json.customers||new Array();
      state.visits=json.visits||new Array();
      updateRepBanner();
      initMainMap();
      renderShops();
      renderVisits();
    }
  } catch(e) { console.error(e); }
  document.getElementById("loader").style.display="none";
}

function initMainMap() {
  const notice = document.getElementById("mapNotice");
  const adminBox = document.getElementById("adminFilterBox");
  const reportSec = document.getElementById("adminReportSection");

  if(!state.pin) {
    notice.style.display="block";
    notice.textContent="⚠️ يرجى إدخال الرمز السري من تبويب (الإعدادات) لعرض محلاتك على الخريطة.";
    adminBox.style.display="none";
    reportSec.style.display="none";
  } else if(state.pin==="9999") {
    notice.style.display="none";
    adminBox.style.display="block";
    reportSec.style.display="block";

    const repSel = document.getElementById("adminRepFilter");
    const curRep = repSel.value;
    repSel.innerHTML=`<option value="ALL">جميع المندوبين</option>`;
    state.reps.forEach(r => {
      let o=document.createElement("option");
      o.value=String(r["رمز المندوب"]||r["الرمز السري"]).trim();
      o.textContent=r["اسم المندوب"];
      repSel.appendChild(o);
    });
    if(curRep) repSel.value = curRep;

    const areaSel = document.getElementById("adminAreaFilter");
    const curArea = areaSel.value;
    areaSel.innerHTML=`<option value="ALL">جميع المناطق</option>`;
    AREAS.forEach(a => {
      let o=document.createElement("option");
      o.value=a; o.textContent=a;
      areaSel.appendChild(o);
    });
    if(curArea) areaSel.value = curArea;
  } else {
    notice.style.display="none";
    adminBox.style.display="none";
    reportSec.style.display="none";
  }

  setTimeout(()=>{
    if(!mapInstance && typeof L!=="undefined"){
      mapInstance=L.map('mainMap').setView(new Array(36.2021,37.1343),12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapInstance);
    }
    if(mapInstance){
      mapInstance.invalidateSize();
      renderMainMap();
    }
  }, 150);
}

function renderMainMap() {
  if(!mapInstance) return;
  mapInstance.eachLayer(l=>{ if(l instanceof L.CircleMarker) mapInstance.removeLayer(l); });

  const isAdmin = state.pin==="9999";
  const fpRep = isAdmin ? document.getElementById("adminRepFilter").value : state.pin;
  const fpArea = isAdmin ? document.getElementById("adminAreaFilter").value : "ALL";
  const fpDate = isAdmin ? document.getElementById("adminDateFilter").value : "";

  // خريطة لربط كل محل بمعلوماته وتاريخ إضافته
  const shopMap = {};
  state.customers.forEach(c => {
    const id = String(c["معرف الزيارة"]||c["معرف الزبون"]).trim();
    shopMap[id] = c;
  });

  let totalNewShops = 0;
  let totalOldVisits = 0;

  // 1. رسم المحلات وحساب المحلات الجديدة
  state.customers.forEach((c,i) => {
    const rp = String(c["رمز المندوب"]).trim();
    const area = String(c["المنطقة"]||"").trim();
    const createdDate = c["التاريخ والوقت"] || c["تاريخ الإضافة"];

    if(!state.pin) return;
    if(isAdmin) {
      if(fpRep!=="ALL" && rp!==fpRep) return;
      if(fpArea!=="ALL" && area!==fpArea) return;
    } else {
      if(rp !== state.pin) return;
    }

    const matchesDate = sameDateStr(createdDate, fpDate);
    if(matchesDate) totalNewShops++;

    const g = String(c["الموقع الجغرافي"]||"").split(",").map(Number);
    if(g.length===2 && !isNaN(g.at(0)) && !isNaN(g.at(1))) {
      // إذا اختار المشرف تاريخاً محدداً، نظهر على الخريطة المحلات المضافة أو المزارة في ذلك التاريخ
      const id = String(c["معرف الزيارة"]||c["معرف الزبون"]).trim();
      const visitedOnTargetDate = state.visits.some(v => String(v["معرف الزبون"]).trim()===id && (fpDate ? sameDateStr(v["التاريخ والوقت"], fpDate) : isToday(v["التاريخ والوقت"])));
      
      if(fpDate && !matchesDate && !visitedOnTargetDate) return;

      const pinColor = isAdmin ? getRepColor(rp, i) : (visitedOnTargetDate ? "#10B981" : "#E5B842");
      L.circleMarker(new Array(g.at(0),g.at(1)), {radius:8, fillColor:pinColor, color:"#FFFFFF", weight:2, fillOpacity:0.95})
       .bindPopup(`<b>${c["اسم المحل"]}</b><br>المندوب: ${c["اسم المندوب"]}<br>المنطقة: ${area}<br>الحالة: ${visitedOnTargetDate?"✔ تمت الزيارة":"⏳ بانتظار الزيارة"}`)
       .addTo(mapInstance);
    }
  });

  // 2. حساب زيارات المحلات القديمة (استثناء الزيارة التي تمت في نفس يوم إنشاء المحل الجديد)
  state.visits.forEach(v => {
    const rp = String(v["رمز المندوب"]).trim();
    const cId = String(v["معرف الزبون"]).trim();
    const shop = shopMap[cId];
    const area = shop ? String(shop["المنطقة"]||"").trim() : "";

    if(isAdmin) {
      if(fpRep!=="ALL" && rp!==fpRep) return;
      if(fpArea!=="ALL" && area!==fpArea) return;
    } else {
      if(rp !== state.pin) return;
    }

    const visitDate = v["التاريخ والوقت"];
    if(fpDate) {
      if(!sameDateStr(visitDate, fpDate)) return;
    } else if(!isAdmin) {
      if(!isToday(visitDate)) return;
    }

    const shopCreatedDate = shop ? (shop["التاريخ والوقت"] || shop["تاريخ الإضافة"]) : null;
    const isSameDayAsCreation = shopCreatedDate && visitDate && (new Date(shopCreatedDate).toDateString() === new Date(visitDate).toDateString());
    if(!isSameDayAsCreation) {
      totalOldVisits++;
    }
  });

  document.getElementById("mapNewShops").textContent = totalNewShops;
  document.getElementById("mapOldVisits").textContent = totalOldVisits;

  // 3. بناء جدول تقرير المشرف (الألوان، الأسماء، الرموز السرية، والإحصائيات)
  if(isAdmin) {
    const tbody = document.getElementById("adminReportBody");
    tbody.innerHTML = "";
    state.reps.forEach((r, idx) => {
      const rPin = String(r["رمز المندوب"]||r["الرمز السري"]).trim();
      if(fpRep!=="ALL" && rPin!==fpRep) return;
      const rName = r["اسم المندوب"];
      const color = getRepColor(rPin, idx);

      const repNewShops = state.customers.filter(c => {
        const matchPin = String(c["رمز المندوب"]).trim() === rPin;
        const matchArea = fpArea==="ALL" || String(c["المنطقة"]||"").trim()===fpArea;
        const matchDate = sameDateStr(c["التاريخ والوقت"] || c["تاريخ الإضافة"], fpDate);
        return matchPin && matchArea && matchDate;
      }).length;

      const repOldVisits = state.visits.filter(v => {
        if(String(v["رمز المندوب"]).trim() !== rPin) return false;
        const cId = String(v["معرف الزبون"]).trim();
        const shop = shopMap[cId];
        const area = shop ? String(shop["المنطقة"]||"").trim() : "";
        if(fpArea!=="ALL" && area!==fpArea) return false;
        if(fpDate && !sameDateStr(v["التاريخ والوقت"], fpDate)) return false;

        const shopCreatedDate = shop ? (shop["التاريخ والوقت"] || shop["تاريخ الإضافة"]) : null;
        const isSameDayAsCreation = shopCreatedDate && v["التاريخ والوقت"] && (new Date(shopCreatedDate).toDateString() === new Date(v["التاريخ والوقت"]).toDateString());
        return !isSameDayAsCreation;
      }).length;

      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--border)";
      tr.innerHTML = `
        <td style="padding:8px 4px;"><span style="display:inline-block; width:16px; height:16px; border-radius:50%; background:${color}; border:2px solid #fff;"></span></td>
        <td style="padding:8px 4px; font-weight:700;">${rName}</td>
        <td style="padding:8px 4px; color:var(--accent-gold); font-weight:700;">${rPin}</td>
        <td style="padding:8px 4px; text-align:center; font-weight:800;">${repNewShops}</td>
        <td style="padding:8px 4px; text-align:center; font-weight:800;">${repOldVisits}</td>
      `;
      tbody.appendChild(tr);
    });
  }
}

(function start() {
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
})();
