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

async function sendLiveLocation() {
  const activePin = normalizeDigits(state.pin);
  if (!activePin || activePin === "9999" || !state.currentGps || !navigator.onLine) return;
  try {
    await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify({
        type: "updateLocation",
        repPin: activePin,
        gps: state.currentGps,
        dateTime: new Date().toLocaleString("sv-SE")
      })
    });
  } catch (e) {}
}

function checkIncomingMessages(messages) {
  const activePin = normalizeDigits(state.pin);
  if (!activePin || activePin === "9999" || !Array.isArray(messages)) return;

  const seenIds = JSON.parse(localStorage.getItem("seenMsgIds") || "[]");
  const myUnread = messages.filter(m => {
    const mId = String(m["معرف الرسالة"] || "").trim();
    const target = normalizeDigits(m["رمز المندوب"]);
    const isForMe = target === "ALL" || target.toUpperCase() === "ALL" || target === activePin;
    return mId && isForMe && !seenIds.includes(mId);
  });

  const existingBanner = document.getElementById("repMsgBanner");
  if (existingBanner) existingBanner.remove();
  if (!myUnread.length) return;

  const latest = myUnread[myUnread.length - 1];
  const mId = String(latest["معرف الرسالة"]).trim();

  const banner = document.createElement("div");
  banner.id = "repMsgBanner";
  banner.style.cssText = "background:#0B63B2;border:2px solid #E5B842;color:#fff;padding:12px;margin:10px;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.4);direction:rtl;";

  const title = document.createElement("div");
  title.style.cssText = "font-weight:bold;color:#E5B842;margin-bottom:6px;font-size:0.95rem;";
  title.textContent = "📢 رسالة جديدة من الإدارة:";
  banner.appendChild(title);

  const body = document.createElement("div");
  body.style.cssText = "font-size:0.9rem;line-height:1.5;margin-bottom:10px;";
  body.textContent = latest["نص الرسالة"] || "";
  banner.appendChild(body);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.style.cssText = "background:#E5B842;color:#071A2F;border:none;padding:6px 14px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:0.85rem;";
  btn.textContent = "✔ تم الاطلاع";
  btn.onclick = () => {
    const updated = JSON.parse(localStorage.getItem("seenMsgIds") || "[]");
    if (!updated.includes(mId)) updated.push(mId);
    localStorage.setItem("seenMsgIds", JSON.stringify(updated));
    banner.remove();
  };
  banner.appendChild(btn);

  const root = document.getElementById("appRoot");
  if (root) root.prepend(banner);
}

async function fetchAllData(silent = false) {
  if (!silent) document.getElementById("loader").style.display = "flex";
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getData&t=${Date.now()}`);
    const json = await res.json();
    if (json.status === "success") {
      state.reps = json.reps || [];
      state.customers = json.customers || [];
      state.visits = json.visits || [];
      state.messages = json.messages || [];

      if (typeof OfflineManager !== "undefined") {
        await OfflineManager.saveCache("appData", {
          reps: state.reps,
          customers: state.customers,
          visits: state.visits,
          messages: state.messages
        });
      }

      checkIncomingMessages(state.messages);
      if (!silent) {
        updateRepBanner();
        initMainMap();
        renderShops();
        renderVisits();
      } else if (mapInstance) {
        renderMainMap();
      }
    }
  } catch (e) {
    if (!silent) {
      let loadedFromCache = false;
      if (typeof OfflineManager !== "undefined") {
        const cached = await OfflineManager.getCache("appData");
        if (cached) {
          state.reps = cached.reps || [];
          state.customers = cached.customers || [];
          state.visits = cached.visits || [];
          state.messages = cached.messages || [];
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
  }
  if (!silent) document.getElementById("loader").style.display = "none";
}
function buildAdminMessageBox() {
  if (document.getElementById("adminMsgBox")) return;
  const filterBox = document.getElementById("adminFilterBox");
  if (!filterBox) return;

  const box = document.createElement("div");
  box.id = "adminMsgBox";
  box.className = "card";
  box.style.cssText = "padding:12px;margin-top:10px;border:1px solid var(--accent-gold);";

  const heading = document.createElement("h4");
  heading.style.cssText = "margin:0 0 8px 0;color:var(--accent-gold);";
  heading.textContent = "📢 إرسال رسالة مباشرة للمندوبين";
  box.appendChild(heading);

  const targetSel = document.createElement("select");
  targetSel.id = "msgTargetRep";
  targetSel.style.cssText = "margin-bottom:8px;padding:8px;width:100%;";
  box.appendChild(targetSel);

  const msgInput = document.createElement("input");
  msgInput.type = "text";
  msgInput.id = "msgBodyInput";
  msgInput.placeholder = "اكتب نص الرسالة أو التوجيه هنا...";
  msgInput.style.cssText = "margin-bottom:8px;padding:8px;width:100%;";
  box.appendChild(msgInput);

  const sendBtn = document.createElement("button");
  sendBtn.type = "button";
  sendBtn.className = "btn-primary";
  sendBtn.style.cssText = "padding:8px;font-size:0.9rem;";
  sendBtn.textContent = "📤 إرسال الرسالة الآن";
  sendBtn.onclick = async () => {
    const targetPin = document.getElementById("msgTargetRep").value;
    const text = document.getElementById("msgBodyInput").value.trim();
    if (!text) return alert("يرجى كتابة نص الرسالة أولاً");
    sendBtn.disabled = true;
    sendBtn.textContent = "جاري الإرسال...";
    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify({
          type: "sendMessage",
          targetPin: targetPin,
          message: text,
          dateTime: new Date().toLocaleString("sv-SE")
        })
      });
      const json = await res.json();
      if (json.status === "success") {
        document.getElementById("msgBodyInput").value = "";
        alert("✅ تم إرسال الرسالة بنجاح!");
      }
    } catch (err) {
      alert("تعذر إرسال الرسالة، تأكد من الاتصال بالإنترنت");
    }
    sendBtn.disabled = false;
    sendBtn.textContent = "📤 إرسال الرسالة الآن";
  };
  box.appendChild(sendBtn);

  filterBox.parentNode.insertBefore(box, filterBox.nextSibling);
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
    buildAdminMessageBox();

    const repSel = document.getElementById("adminRepFilter");
    const msgSel = document.getElementById("msgTargetRep");
    const curRep = repSel.value;

    repSel.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "ALL";
    allOpt.textContent = "عرض جميع المندوبين";
    repSel.appendChild(allOpt);

    if (msgSel) {
      msgSel.innerHTML = "";
      const allMsgOpt = document.createElement("option");
      allMsgOpt.value = "ALL";
      allMsgOpt.textContent = "📢 تعميم لجميع المندوبين";
      msgSel.appendChild(allMsgOpt);
    }

    state.reps.forEach(r => {
      const pVal = getPinFromObj(r);
      const rName = r["اسم المندوب"] || r["الاسم"] || "مندوب";
      const o = document.createElement("option");
      o.value = pVal;
      o.textContent = rName;
      repSel.appendChild(o);

      if (msgSel && pVal) {
        const mo = document.createElement("option");
        mo.value = pVal;
        mo.textContent = rName + " (" + pVal + ")";
        msgSel.appendChild(mo);
      }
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
    const msgBox = document.getElementById("adminMsgBox");
    if (msgBox) msgBox.remove();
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
  mapInstance.eachLayer(l => {
    if (l instanceof L.CircleMarker || l instanceof L.Marker) mapInstance.removeLayer(l);
  });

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

  if (isAdmin) {
    state.reps.forEach((r, idx) => {
      const rPin = getPinFromObj(r);
      if (!rPin) return;
      if (fpRep !== "ALL" && rPin !== fpRep) return;

      const rawLoc = String(r["آخر موقع"] || "").trim();
      const coords = rawLoc.split(",").map(Number);
      if (coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1])) {
        const color = getRepColor(rPin, idx);
        const rName = r["اسم المندوب"] || r["الاسم"] || "مندوب";
        const lastTime = r["وقت آخر تحديث"] ? new Date(r["وقت آخر تحديث"]).toLocaleString("ar-SY") : "غير محدد";

        const badgeEl = document.createElement("div");
        badgeEl.style.cssText = "background:" + color + ";color:#fff;border:3px solid #E5B842;border-radius:10px;padding:3px 7px;font-weight:bold;font-size:11px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.6);display:inline-block;";
        badgeEl.textContent = "🚗 " + rName;

        const badgeIcon = L.divIcon({
          className: "rep-live-pin",
          html: badgeEl.outerHTML,
          iconAnchor: [50, 14]
        });

        const livePopup = document.createElement("div");
        const bTitle = document.createElement("strong");
        bTitle.textContent = "📍 موقع المندوب: " + rName;
        livePopup.appendChild(bTitle);
        livePopup.appendChild(document.createElement("br"));
        livePopup.appendChild(document.createTextNode("الرمز: " + rPin));
        livePopup.appendChild(document.createElement("br"));
        livePopup.appendChild(document.createTextNode("آخر تحديث: " + lastTime));

        L.marker([coords[0], coords[1]], { icon: badgeIcon })
          .bindPopup(livePopup)
          .addTo(mapInstance);
      }
    });
  }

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
      if (isAdmin) {
    state.reps.forEach((r, idx) => {
      const rPin = getPinFromObj(r);
      if (!rPin) return;
      if (fpRep !== "ALL" && rPin !== fpRep) return;

      const rawLoc = String(
        r["آخر موقع"] ||
        r["اخر موقع"] ||
        Object.values(r).find(v => typeof v === "string" && /^\d+\.\d+\s*,\s*\d+\.\d+$/.test(v.trim())) ||
        ""
      ).trim();

      const coords = rawLoc.split(",").map(Number);
      if (coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1])) {
        const color = getRepColor(rPin, idx);
        const rName = r["اسم المندوب"] || r["الاسم"] || "مندوب";
        const lastTime = r["وقت آخر تحديث"] ? new Date(r["وقت آخر تحديث"]).toLocaleString("ar-SY") : "غير محدد";

        const badgeEl = document.createElement("div");
        badgeEl.style.cssText = "background:" + color + ";color:#fff;border:3px solid #E5B842;border-radius:10px;padding:3px 7px;font-weight:bold;font-size:11px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.6);display:inline-block;";
        badgeEl.textContent = "🚗 " + rName;

        const badgeIcon = L.divIcon({
          className: "rep-live-pin",
          html: badgeEl.outerHTML,
          iconAnchor: [50, 14]
        });

        const livePopup = document.createElement("div");
        const bTitle = document.createElement("strong");
        bTitle.textContent = "📍 موقع المندوب: " + rName;
        livePopup.appendChild(bTitle);
        livePopup.appendChild(document.createElement("br"));
        livePopup.appendChild(document.createTextNode("الرمز: " + rPin));
        livePopup.appendChild(document.createElement("br"));
        livePopup.appendChild(document.createTextNode("آخر تحديث: " + lastTime));

        L.marker([coords[0], coords[1]], { icon: badgeIcon })
          .bindPopup(livePopup)
          .addTo(mapInstance);
      }
    });
  }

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
      const firstFix = !state.currentGps;
      state.currentGps = `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`;
      document.getElementById("newShopGps").value = state.currentGps;
      if (firstFix) sendLiveLocation();
    }, null, { enableHighAccuracy: true });
  }

  setInterval(() => {
    sendLiveLocation();
    fetchAllData(true);
  }, 120000);

  fetchAllData();
})();
