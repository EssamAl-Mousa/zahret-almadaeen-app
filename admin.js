function normalizeDigits(str) {
  return String(str || "")
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .trim();
}

function getPinFromObj(obj) {
  if (!obj) return "";
  const exact = obj["رمز المندوب"] || obj["الرمز السري"] || obj["الرمز"] || obj["PIN"] || obj["pin"] || obj["الكود"];
  if (exact !== undefined && exact !== "") return normalizeDigits(exact);
  for (const key of Object.keys(obj)) {
    const k = key.trim();
    if (k.includes("رمز") || k.includes("كود") || k.toLowerCase().includes("pin")) {
      if (obj[key] !== undefined && obj[key] !== "") return normalizeDigits(obj[key]);
    }
  }
  return "";
}

function sameDateStr(rawDate, targetYMD) {
  if (!targetYMD) return true;
  if (!rawDate) return false;
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return false;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` === targetYMD;
}

function getRepColor(pin, idx) {
  const num = parseInt(normalizeDigits(pin).replace(/\D/g, ""), 10);
  const index = isNaN(num) ? idx : num;
  return REP_COLORS.at(index % REP_COLORS.length);
}

function ensureLeaflet(callback) {
  if (typeof L !== "undefined") return callback();
  const cdnBase = "https://" + "unpkg" + ".com/leaflet@1.9.4/dist/";
  if (!document.getElementById("leaflet-css")) {
    const link = document.createElement("link");
    link.id = "leaflet-css";
    link.rel = "stylesheet";
    link.href = cdnBase + "leaflet.css";
    document.head.appendChild(link);
  }
  const script = document.createElement("script");
  script.src = cdnBase + "leaflet.js";
  script.onload = callback;
  document.head.appendChild(script);
}

async function fetchAllData() {
  document.getElementById("loader").style.display = "flex";
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getData&t=${Date.now()}`);
    const json = await res.json();
    if (json.status === "success") {
      state.reps = json.reps || [];
      state.customers = json.customers || [];
      state.visits = json.visits || [];

      if (typeof OfflineManager !== "undefined") {
        await OfflineManager.saveCache("appData", {
          reps: state.reps,
          customers: state.customers,
          visits: state.visits
        });
      }

      updateRepBanner();
      initMainMap();
      renderShops();
      renderVisits();
    }
  } catch (e) {
    let loadedFromCache = false;
    if (typeof OfflineManager !== "undefined") {
      const cached = await OfflineManager.getCache("appData");
      if (cached) {
        state.reps = cached.reps || [];
        state.customers = cached.customers || [];
        state.visits = cached.visits || [];
        loadedFromCache = true;
        updateRepBanner();
        initMainMap();
        renderShops();
        renderVisits();
      }
    }
    if (!loadedFromCache) {
      alert("تعذر الاتصال بالسيرفر ولا توجد بيانات محفوظة مسبقاً: " + e.message);
    }
  }
  document.getElementById("loader").style.display = "none";
}
function initMainMap() {
  state.pin = normalizeDigits(state.pin);
  const notice = document.getElementById("mapNotice");
  const adminBox = document.getElementById("adminFilterBox");
  const reportSec = document.getElementById("adminReportSection");

  if (!state.pin) {
    notice.style.display = "block";
    notice.textContent = "⚠️ يرجى إدخال الرمز السري من تبويب (الإعدادات) لعرض محلاتك على الخريطة.";
    adminBox.style.display = "none";
    reportSec.style.display = "none";
  } else if (state.pin === "9999") {
    notice.style.display = "none";
    adminBox.style.display = "block";
    reportSec.style.display = "block";

    const repSel = document.getElementById("adminRepFilter");
    const curRep = repSel.value;
    repSel.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "ALL";
    allOpt.textContent = "عرض جميع المندوبين";
    repSel.appendChild(allOpt);

    state.reps.forEach(r => {
      const o = document.createElement("option");
      o.value = getPinFromObj(r);
      o.textContent = r["اسم المندوب"] || r["الاسم"] || "مندوب";
      repSel.appendChild(o);
    });
    if (curRep) repSel.value = curRep;

    const areaSel = document.getElementById("adminAreaFilter");
    const curArea = areaSel.value;
    areaSel.innerHTML = "";
    const allAreaOpt = document.createElement("option");
    allAreaOpt.value = "ALL";
    allAreaOpt.textContent = "جميع المناطق";
    areaSel.appendChild(allAreaOpt);

    AREAS.forEach(a => {
      const o = document.createElement("option");
      o.value = a;
      o.textContent = a;
      areaSel.appendChild(o);
    });
    if (curArea) areaSel.value = curArea;
  } else {
    notice.style.display = "none";
    adminBox.style.display = "none";
    reportSec.style.display = "none";
  }

  ensureLeaflet(() => {
    setTimeout(() => {
      if (!mapInstance) {
        const gHost = "mt1." + "google" + ".com";
        const gMap = L.tileLayer("https://" + gHost + "/vt/lyrs=m&x={x}&y={y}&z={z}", { maxZoom: 20 });
        const gSat = L.tileLayer("https://" + gHost + "/vt/lyrs=y&x={x}&y={y}&z={z}", { maxZoom: 20 });

        mapInstance = L.map('mainMap', {
          center: [36.2021, 37.1343],
          zoom: 13,
          layers: [gSat]
        });

        const baseMaps = {
          "🛰️ قمر صناعي (Satellite)": gSat,
          "🗺️ خريطة (Map)": gMap
        };
        L.control.layers(baseMaps, null, { position: 'topleft' }).addTo(mapInstance);
      }
      mapInstance.invalidateSize();
      renderMainMap();
    }, 150);
  });
}
function renderMainMap() {
  if (!mapInstance) return;
  mapInstance.eachLayer(l => { if (l instanceof L.CircleMarker) mapInstance.removeLayer(l); });

  const activePin = normalizeDigits(state.pin);
  const isAdmin = activePin === "9999";
  const fpRep = isAdmin ? normalizeDigits(document.getElementById("adminRepFilter").value) : activePin;
  const fpArea = isAdmin ? document.getElementById("adminAreaFilter").value : "ALL";
  const fpDate = isAdmin ? document.getElementById("adminDateFilter").value : "";

  const shopMap = {};
  state.customers.forEach(c => {
    const id = String(c["معرف الزيارة"] || c["معرف الزبون"]).trim();
    shopMap[id] = c;
  });

  let totalNewShops = 0;
  let totalOldVisits = 0;

  state.customers.forEach((c, i) => {
    const rp = getPinFromObj(c);
    const area = String(c["المنطقة"] || "").trim();
    const createdDate = c["التاريخ والوقت"] || c["تاريخ الإضافة"];

    if (!activePin) return;
    if (isAdmin) {
      if (fpRep !== "ALL" && rp !== fpRep) return;
      if (fpArea !== "ALL" && area !== fpArea) return;
    } else {
      if (rp !== activePin) return;
    }

    const matchesDate = sameDateStr(createdDate, fpDate);
    if (matchesDate) totalNewShops++;

    const g = String(c["الموقع الجغرافي"] || "").split(",").map(Number);
    if (g.length === 2 && !isNaN(g[0]) && !isNaN(g[1])) {
      const id = String(c["معرف الزيارة"] || c["معرف الزبون"]).trim();
      const visitedOnTargetDate = state.visits.some(v => String(v["معرف الزبون"]).trim() === id && (fpDate ? sameDateStr(v["التاريخ والوقت"], fpDate) : isToday(v["التاريخ والوقت"])));

      if (fpDate && !matchesDate && !visitedOnTargetDate) return;

      const pinColor = isAdmin ? getRepColor(rp, i) : (visitedOnTargetDate ? "#10B981" : "#E5B842");
      const popupBox = document.createElement("div");
      const titleB = document.createElement("strong");
      titleB.textContent = c["اسم المحل"] || "";
      popupBox.appendChild(titleB);
      popupBox.appendChild(document.createElement("br"));
      popupBox.appendChild(document.createTextNode("المندوب: " + (c["اسم المندوب"] || "")));
      popupBox.appendChild(document.createElement("br"));
      popupBox.appendChild(document.createTextNode("المنطقة: " + area));
      popupBox.appendChild(document.createElement("br"));
      popupBox.appendChild(document.createTextNode("الحالة: " + (visitedOnTargetDate ? "✔ تمت الزيارة" : "⏳ بانتظار الزيارة")));

      L.circleMarker([g[0], g[1]], { radius: 9, fillColor: pinColor, color: "#FFFFFF", weight: 2, fillOpacity: 0.95 })
        .bindPopup(popupBox)
        .addTo(mapInstance);
    }
  });

  state.visits.forEach(v => {
    const rp = getPinFromObj(v);
    const cId = String(v["معرف الزبون"]).trim();
    const shop = shopMap[cId];
    const area = shop ? String(shop["المنطقة"] || "").trim() : "";

    if (isAdmin) {
      if (fpRep !== "ALL" && rp !== fpRep) return;
      if (fpArea !== "ALL" && area !== fpArea) return;
    } else {
      if (rp !== activePin) return;
    }

    const visitDate = v["التاريخ والوقت"];
    if (fpDate) {
      if (!sameDateStr(visitDate, fpDate)) return;
    } else if (!isAdmin) {
      if (!isToday(visitDate)) return;
    }

    const shopCreatedDate = shop ? (shop["التاريخ والوقت"] || shop["تاريخ الإضافة"]) : null;
    const isSameDayAsCreation = shopCreatedDate && visitDate && (new Date(shopCreatedDate).toDateString() === new Date(visitDate).toDateString());
    if (!isSameDayAsCreation) {
      totalOldVisits++;
    }
  });

  document.getElementById("mapNewShops").textContent = totalNewShops;
  document.getElementById("mapOldVisits").textContent = totalOldVisits;
  if (isAdmin) {
    const tbody = document.getElementById("adminReportBody");
    tbody.innerHTML = "";
    state.reps.forEach((r, idx) => {
      const rPin = getPinFromObj(r);
      if (fpRep !== "ALL" && rPin !== fpRep) return;
      const rName = r["اسم المندوب"] || r["الاسم"] || "مندوب";
      const color = getRepColor(rPin, idx);

      const repNewShops = rPin ? state.customers.filter(c => {
        const matchPin = getPinFromObj(c) === rPin;
        const matchArea = fpArea === "ALL" || String(c["المنطقة"] || "").trim() === fpArea;
        const matchDate = sameDateStr(c["التاريخ والوقت"] || c["تاريخ الإضافة"], fpDate);
        return matchPin && matchArea && matchDate;
      }).length : 0;

      const repOldVisits = rPin ? state.visits.filter(v => {
        if (getPinFromObj(v) !== rPin) return false;
        const cId = String(v["معرف الزبون"]).trim();
        const shop = shopMap[cId];
        const area = shop ? String(shop["المنطقة"] || "").trim() : "";
        if (fpArea !== "ALL" && area !== fpArea) return false;
        if (fpDate && !sameDateStr(v["التاريخ والوقت"], fpDate)) return false;

        const shopCreatedDate = shop ? (shop["التاريخ والوقت"] || shop["تاريخ الإضافة"]) : null;
        const isSameDayAsCreation = shopCreatedDate && v["التاريخ والوقت"] && (new Date(shopCreatedDate).toDateString() === new Date(v["التاريخ والوقت"]).toDateString());
        return !isSameDayAsCreation;
      }).length : 0;

      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--border)";

      const tdColor = document.createElement("td");
      tdColor.style.cssText = "padding:8px 4px;";
      const dot = document.createElement("span");
      dot.style.cssText = "display:inline-block;width:16px;height:16px;border-radius:50%;border:2px solid #fff;background:" + color + ";";
      tdColor.appendChild(dot);
      tr.appendChild(tdColor);

      const tdName = document.createElement("td");
      tdName.style.cssText = "padding:8px 4px;font-weight:700;";
      tdName.textContent = rName;
      tr.appendChild(tdName);

      const tdPin = document.createElement("td");
      tdPin.style.cssText = "padding:8px 4px;color:var(--accent-gold);font-weight:700;";
      tdPin.textContent = rPin || "-";
      tr.appendChild(tdPin);

      const tdNew = document.createElement("td");
      tdNew.style.cssText = "padding:8px 4px;text-align:center;font-weight:800;";
      tdNew.textContent = repNewShops;
      tr.appendChild(tdNew);

      const tdOld = document.createElement("td");
      tdOld.style.cssText = "padding:8px 4px;text-align:center;font-weight:800;";
      tdOld.textContent = repOldVisits;
      tr.appendChild(tdOld);

      tbody.appendChild(tr);
    });
  }
}

(function start() {
  const dc = document.getElementById("dayButtons");
  DAYS.forEach(d => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "toggle-btn" + (d === state.day ? " selected" : "");
    b.textContent = d;
    b.onclick = () => {
      document.querySelectorAll("#dayButtons .toggle-btn").forEach(x => x.classList.remove("selected"));
      b.classList.add("selected");
      state.day = d;
    };
    dc.appendChild(b);
  });
  document.getElementById("setPin").value = state.pin;
  document.getElementById("setArea").value = state.area;
  document.addEventListener("click", e => {
    if (!e.target.closest(".dropdown-wrap")) document.getElementById("areaDropdown").style.display = "none";
  });
  if (navigator.geolocation) {
    navigator.geolocation.watchPosition(p => {
      state.currentGps = `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`;
      document.getElementById("newShopGps").value = state.currentGps;
    }, null, { enableHighAccuracy: true });
  }
  fetchAllData();
})();
