let showInactiveOnly = false;

function normalizeArabicArea(str) {
  return String(str || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^ال/, "");
}

function getShopLastActivityDays(shop) {
  const id = String(shop["معرف الزيارة"] || shop["معرف الزبون"] || "").trim();
  const shopVisits = state.visits.filter(v => String(v["معرف الزبون"] || "").trim() === id);

  let latestTime = 0;
  const createdRaw = shop["التاريخ والوقت"] || shop["تاريخ الإضافة"];
  if (createdRaw) {
    const ct = new Date(createdRaw).getTime();
    if (!isNaN(ct)) latestTime = ct;
  }

  shopVisits.forEach(v => {
    const vt = new Date(v["التاريخ والوقت"]).getTime();
    if (!isNaN(vt) && vt > latestTime) latestTime = vt;
  });

  if (!latestTime) return 999;
  const diffMs = Date.now() - latestTime;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

function formatDistanceText(meters) {
  if (!isFinite(meters) || meters === null) return "";
  if (meters < 1000) return Math.round(meters) + " م";
  return (meters / 1000).toFixed(1) + " كم";
}

function renderShops() {
  const rawArea = String(state.area || document.getElementById("setArea")?.value || "").trim();
  const cleanSelectedArea = normalizeArabicArea(rawArea);
  const search = (document.getElementById("searchShop")?.value || "").trim().toLowerCase();
  const container = document.getElementById("shopsContainer");
  if (!container) return;

  const activePin = typeof normalizeDigits === "function" ? normalizeDigits(state.pin) : String(state.pin || "").trim();

  if (!activePin) {
    container.innerHTML = "";
    const msg = document.createElement("div");
    msg.className = "card";
    msg.style.cssText = "text-align:center;color:var(--text-muted);";
    msg.textContent = "⚠️ يرجى إدخال الرمز السري من (الإعدادات) أولاً";
    container.appendChild(msg);
    return;
  }

  const allRepShops = state.customers.filter(c => {
    const shopPin = typeof getPinFromObj === "function"
      ? getPinFromObj(c)
      : (typeof normalizeDigits === "function" ? normalizeDigits(c["رمز المندوب"]) : String(c["رمز المندوب"] || "").trim());
    return activePin === "9999" || shopPin === activePin;
  });

  let myShops = allRepShops.filter(c => {
    const shopArea = normalizeArabicArea(c["المنطقة"]);
    const areaMatch = !cleanSelectedArea || shopArea === cleanSelectedArea || shopArea.includes(cleanSelectedArea) || cleanSelectedArea.includes(shopArea);
    const searchMatch = !search ||
      String(c["اسم المحل"] || "").toLowerCase().includes(search) ||
      String(c["رقم الهاتف"] || "").includes(search);
    return areaMatch && searchMatch;
  }).map(s => {
    const inactiveDays = getShopLastActivityDays(s);
    const dist = (state.currentGps && s["الموقع الجغرافي"] && typeof calcDist === "function")
      ? calcDist(state.currentGps, s["الموقع الجغرافي"])
      : Infinity;
    return { shop: s, inactiveDays, dist };
  });

  const inactiveCount = myShops.filter(item => item.inactiveDays >= 14).length;

  if (showInactiveOnly) {
    myShops = myShops.filter(item => item.inactiveDays >= 14);
  }

  myShops.sort((a, b) => a.dist - b.dist);
  container.innerHTML = "";

  const toolbar = document.createElement("div");
  toolbar.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;";

  const routeInfo = document.createElement("span");
  routeInfo.style.cssText = "font-size:0.8rem;color:#93C5FD;font-weight:bold;";
  routeInfo.textContent = state.currentGps ? "🧭 مرتبة من الأقرب لموقعك" : "📡 بانتظار GPS للترتيب حسب الأقرب";
  toolbar.appendChild(routeInfo);

  const filterBtn = document.createElement("button");
  filterBtn.type = "button";
  filterBtn.style.cssText = "padding:6px 12px;border-radius:10px;border:1px solid #EF4444;font-size:0.8rem;font-weight:bold;cursor:pointer;" +
    (showInactiveOnly ? "background:#EF4444;color:#fff;" : "background:rgba(239,68,68,0.15);color:#FCA5A5;");
  filterBtn.textContent = showInactiveOnly
    ? "عرض كل المحلات"
    : "🔴 الزبائن الخاملون (" + inactiveCount + ")";
  filterBtn.onclick = () => {
    showInactiveOnly = !showInactiveOnly;
    renderShops();
  };
  toolbar.appendChild(filterBtn);
  container.appendChild(toolbar);

  if (!myShops.length) {
    const empty = document.createElement("div");
    empty.className = "card";
    empty.style.cssText = "text-align:center;color:var(--text-muted);line-height:1.6;";
    if (state.customers.length === 0) {
      empty.textContent = "⏳ لم يتم تحميل بيانات المحلات بعد. اضغط على زر (تحديث) في الأعلى.";
    } else if (allRepShops.length === 0) {
      empty.textContent = "⚠️ لا توجد محلات مسجلة للرمز (" + activePin + ") في قاعدة البيانات.";
    } else {
      empty.textContent = "لا توجد محلات مسجلة لك في (" + (rawArea || "غير محددة") + ") — لديك (" + allRepShops.length + ") محل في مناطق أخرى.";
    }
    container.appendChild(empty);
    return;
  }

  myShops.forEach(({ shop: s, inactiveDays, dist }) => {
    const id = s["معرف الزيارة"] || s["معرف الزبون"];
    const visitedToday = state.visits.some(v => String(v["معرف الزبون"]).trim() === String(id).trim() && isToday(v["التاريخ والوقت"]));
    const isInactive = !visitedToday && inactiveDays >= 14;
    const phoneClean = String(s["رقم الهاتف"] || "").replace(/[^0-9]/g, "").replace(/^0/, "");
    const gps = String(s["الموقع الجغرافي"] || "").trim();

    const card = document.createElement("div");
    card.className = "card";
    card.style.borderRight = visitedToday
      ? "4px solid #22C55E"
      : (isInactive ? "4px solid #EF4444" : "4px solid #E5B842");

    const header = document.createElement("div");
    header.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:6px;";

    const title = document.createElement("strong");
    title.style.fontSize = "1.05rem";
    title.textContent = (s["اسم المحل"] || "بدون اسم") + (isFinite(dist) ? " (" + formatDistanceText(dist) + ")" : "");

    const badge = document.createElement("span");
    badge.style.cssText = "font-size:0.75rem;padding:2px 8px;border-radius:12px;white-space:nowrap;" +
      (visitedToday
        ? "background:rgba(34,197,94,0.15);color:#22C55E;"
        : (isInactive
          ? "background:rgba(239,68,68,0.2);color:#FCA5A5;"
          : "background:rgba(229,184,66,0.15);color:#E5B842;"));
    badge.textContent = visitedToday
      ? "✅ تمت الزيارة اليوم"
      : (isInactive ? "🔴 خامل (" + inactiveDays + " يوم)" : "⏳ بانتظار الزيارة");

    header.appendChild(title);
    header.appendChild(badge);
    card.appendChild(header);

    const info = document.createElement("div");
    info.style.cssText = "font-size:0.85rem;color:var(--text-muted);margin:6px 0;";
    info.textContent = "📍 " + (s["المنطقة"] || "-") + " | 📅 " + (s["يوم الزيارة"] || "-") + " | 📞 " + (s["رقم الهاتف"] || "-");
    card.appendChild(info);

    if (s["ملاحظات"]) {
      const noteEl = document.createElement("div");
      noteEl.style.cssText = "font-size:0.8rem;color:#CBD5E1;margin-bottom:8px;";
      noteEl.textContent = "📝 " + s["ملاحظات"];
      card.appendChild(noteEl);
    }

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;";

    const visitBtn = document.createElement("button");
    visitBtn.className = "btn-primary";
    visitBtn.type = "button";
    visitBtn.style.cssText = "flex:1;padding:8px;font-size:0.85rem;";
    visitBtn.textContent = "📋 تسجيل زيارة";
    visitBtn.onclick = () => openVisitModal(s);
    actions.appendChild(visitBtn);

    if (phoneClean) {
      const waLink = document.createElement("a");
      waLink.href = "https://" + "wa.me/963" + phoneClean;
      waLink.target = "_blank";
      waLink.className = "btn-secondary";
      waLink.style.cssText = "padding:8px 12px;text-decoration:none;font-size:0.85rem;border-radius:8px;background:#15803D;color:#fff;";
      waLink.textContent = "💬 واتساب";
      actions.appendChild(waLink);
    }

    if (gps) {
      const cleanGps = gps.replace(/\s+/g, "");
      const mapLink = document.createElement("a");
      mapLink.href = "geo:" + cleanGps + "?q=" + cleanGps;
      mapLink.className = "btn-secondary";
      mapLink.style.cssText = "padding:8px 12px;text-decoration:none;font-size:0.85rem;border-radius:8px;background:#0B63B2;color:#fff;";
      mapLink.textContent = "🗺️ المسار";
      actions.appendChild(mapLink);
    }

    card.appendChild(actions);
    container.appendChild(card);
  });
}
async function submitNewCustomer() {
  const name = (document.getElementById("newShopName")?.value || "").trim();
  const phone = (document.getElementById("newShopPhone")?.value || "").trim();
  const area = String(state.area || document.getElementById("setArea")?.value || "").trim();
  const day = String(state.day || "").trim();
  const notes = (document.getElementById("newShopNotes")?.value || "").trim();
  const gps = state.currentGps || "";

  if (!name) return alert("يرجى إدخال اسم المحل");
  if (!area) return alert("يرجى اختيار المنطقة من تبويب (الإعدادات) أولاً");
  if (!gps) return alert("يرجى الانتظار حتى يتم تحديد موقعك الجغرافي (GPS)");

  if (phone) {
    const cleanNewPhone = phone.replace(/[^0-9]/g, "").slice(-9);
    const exists = state.customers.find(c => {
      const existingClean = String(c["رقم الهاتف"] || "").replace(/[^0-9]/g, "").slice(-9);
      return existingClean && cleanNewPhone && existingClean === cleanNewPhone;
    });
    if (exists) {
      return alert("⚠️ رقم الهاتف مسجل مسبقاً باسم محل: (" + exists["اسم المحل"] + ") في منطقة (" + exists["المنطقة"] + ")");
    }
  }

  const activePin = typeof normalizeDigits === "function" ? normalizeDigits(state.pin) : String(state.pin || "").trim();
  const rep = state.reps.find(r => {
    const rPin = typeof getPinFromObj === "function" ? getPinFromObj(r) : String(r["الرمز السري"] || r["رمز المندوب"] || "").trim();
    return rPin === activePin;
  });
  const repName = rep ? rep["اسم المندوب"] : "مندوب " + activePin;
  const tempShopId = "CUST-" + Date.now();
  const nowStr = new Date().toLocaleString("sv-SE");

  document.getElementById("loader").style.display = "flex";

  try {
    const rawFile = document.getElementById("newShopPhoto")?.files?.item(0);
    const b64 = (rawFile && typeof OfflineManager !== "undefined") ? await OfflineManager.compressImage(rawFile) : "";

    const shopPayload = {
      type: "newCustomer",
      customerId: tempShopId,
      repName: repName,
      shopName: name,
      phone: phone,
      photoBase64: b64,
      gps: gps,
      dateTime: nowStr,
      notes: notes,
      repPin: activePin,
      area: area,
      visitDay: day
    };

    const res = typeof OfflineManager !== "undefined"
      ? await OfflineManager.smartSubmit(shopPayload)
      : { mode: "online", data: await (await fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(shopPayload) })).json() };

    const createdShopObj = {
      "معرف الزيارة": (res.data && (res.data.id || res.data.customerId)) ? (res.data.id || res.data.customerId) : tempShopId,
      "معرف الزبون": (res.data && (res.data.id || res.data.customerId)) ? (res.data.id || res.data.customerId) : tempShopId,
      "اسم المندوب": repName,
      "اسم المحل": name,
      "رقم الهاتف": phone,
      "الموقع الجغرافي": gps,
      "التاريخ والوقت": nowStr,
      "ملاحظات": notes,
      "رمز المندوب": activePin,
      "المنطقة": area,
      "يوم الزيارة": day
    };

    if (res.mode === "offline") {
      state.customers.push(createdShopObj);
      await OfflineManager.saveCache("appData", {
        customers: state.customers,
        visits: state.visits,
        reps: state.reps,
        messages: state.messages || []
      });

      renderShops();
      if (typeof renderMainMap === "function") renderMainMap();
      alert("✅ تم حفظ المحل الجديد محلياً (بدون إنترنت)! سيتم رفعه للإدارة تلقائياً، والآن يمكنك تسجيل زيارته الأولى.");
    } else {
      await fetchAllData();
      alert("✅ تم حفظ المحل الجديد بنجاح! والآن سجل زيارته الأولى.");
    }

    if (document.getElementById("newShopName")) document.getElementById("newShopName").value = "";
    if (document.getElementById("newShopPhone")) document.getElementById("newShopPhone").value = "";
    if (document.getElementById("newShopNotes")) document.getElementById("newShopNotes").value = "";
    if (document.getElementById("newShopPhoto")) document.getElementById("newShopPhoto").value = "";

    openVisitModal(createdShopObj);

  } catch (err) {
    console.error(err);
    alert("حدث خطأ أثناء حفظ المحل الجديد");
  }

  document.getElementById("loader").style.display = "none";
}
