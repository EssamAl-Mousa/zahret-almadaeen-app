function renderShops() {
  // 1. قراءة المنطقة المختارة من state أو من حقل الإعدادات مهما كان اسمه
  const rawArea = state.area || state.selectedArea || document.getElementById("setArea")?.value || document.getElementById("areaSelect")?.value || "";
  const area = String(rawArea).trim();

  // 2. قراءة نص البحث إن وجد
  const searchEl = document.getElementById("shopSearch") || document.getElementById("searchShop");
  const search = (searchEl?.value || "").trim().toLowerCase();

  // 3. العثور على حاوية عرض المحلات في tab محلات المنطقة مهما كان معرفها في ui.js
  const container = document.getElementById("shopsListContainer") || document.getElementById("shopsContainer") || document.getElementById("areaShopsContainer");
  if (!container) return;

  const activePin = typeof normalizeDigits === "function" ? normalizeDigits(state.pin) : String(state.pin || "").trim();

  if (!activePin) {
    container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">⚠️ يرجى إدخال الرمز السري من (الإعدادات) أولاً</div>`;
    return;
  }

  const myShops = state.customers.filter(c => {
    const shopPin = typeof normalizeDigits === "function" ? normalizeDigits(c["رمز المندوب"]) : String(c["رمز المندوب"] || "").trim();
    const pinMatch = activePin === "9999" || shopPin === activePin;
    const areaMatch = !area || area === "ALL" || String(c["المنطقة"] || "").trim() === area;
    const searchMatch = !search ||
      String(c["اسم المحل"] || "").toLowerCase().includes(search) ||
      String(c["رقم الهاتف"] || "").includes(search);
    return pinMatch && areaMatch && searchMatch;
  });

  if (!myShops.length) {
    container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">لا توجد محلات مسجلة في منطقة (${area || "غير محددة"})</div>`;
    return;
  }

  container.innerHTML = "";
  myShops.forEach(s => {
    const id = s["معرف الزيارة"] || s["معرف الزبون"];
    const visitedToday = state.visits.some(v => String(v["معرف الزبون"]).trim() === String(id).trim() && isToday(v["التاريخ والوقت"]));
    const phoneClean = String(s["رقم الهاتف"] || "").replace(/[^0-9]/g, "").replace(/^0/, "");
    const gps = String(s["الموقع الجغرافي"] || "").trim();

    const waUrl = "https://" + "wa.me/963" + phoneClean;
    const mapUrl = "https://www." + "https://google.com" + encodeURIComponent(gps);

    const card = document.createElement("div");
    card.className = "card";
    card.style.borderRight = visitedToday ? "4px solid #22C55E" : "4px solid #E5B842";

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:1.05rem;">${s["اسم المحل"] || "بدون اسم"}</strong>
        <span style="font-size:0.75rem;padding:2px 8px;border-radius:12px;background:${visitedToday ? "rgba(34,197,94,0.15)" : "rgba(229,184,66,0.15)"};color:${visitedToday ? "#22C55E" : "#E5B842"};">
          ${visitedToday ? "✅ تمت الزيارة اليوم" : "⏳ بانتظار الزيارة"}
        </span>
      </div>
      <div style="font-size:0.85rem;color:var(--text-muted);margin:6px 0;">
        📍 ${s["المنطقة"] || "-"} | 📅 ${s["يوم الزيارة"] || "-"} | 📞 ${s["رقم الهاتف"] || "-"}
      </div>
      ${s["ملاحظات"] ? `<div style="font-size:0.8rem;color:#CBD5E1;margin-bottom:8px;">📝 ${s["ملاحظات"]}</div>` : ""}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        <button class="btn-primary" style="flex:1;padding:8px;font-size:0.85rem;" onclick='openVisitModal(${JSON.stringify(s).replace(/'/g, "&apos;")})'>
          📋 تسجيل زيارة
        </button>
        ${phoneClean ? `<a href="${waUrl}" target="_blank" class="btn-secondary" style="padding:8px 12px;text-decoration:none;font-size:0.85rem;border-radius:8px;background:#15803D;color:#fff;">💬 واتساب</a>` : ""}
        ${gps ? `<a href="${mapUrl}" target="_blank" class="btn-secondary" style="padding:8px 12px;text-decoration:none;font-size:0.85rem;border-radius:8px;background:#0B63B2;color:#fff;">🗺️ المسار</a>` : ""}
      </div>
    `;
    container.appendChild(card);
  });
}

async function addNewShop() {
  const name = (document.getElementById("newShopName")?.value || "").trim();
  const phone = (document.getElementById("newShopPhone")?.value || "").trim();
  const area = (document.getElementById("newShopArea")?.value || state.selectedArea || state.area || "").trim();
  const day = (document.getElementById("newShopDay")?.value || state.day || "").trim();
  const notes = (document.getElementById("newShopNotes")?.value || "").trim();
  const gps = state.currentGps || "";

  if (!name) return alert("يرجى إدخال اسم المحل");
  if (!phone) return alert("يرجى إدخال رقم هاتف المحل");
  if (!area) return alert("يرجى اختيار المنطقة");
  if (!gps) return alert("يرجى الانتظار حتى يتم تحديد موقعك الجغرافي (GPS)");

  const cleanNewPhone = phone.replace(/[^0-9]/g, "").slice(-9);
  const exists = state.customers.find(c => {
    const existingClean = String(c["رقم الهاتف"] || "").replace(/[^0-9]/g, "").slice(-9);
    return existingClean && cleanNewPhone && existingClean === cleanNewPhone;
  });
  if (exists) {
    return alert(`⚠️ رقم الهاتف مسجل مسبقاً باسم محل: (${exists["اسم المحل"]}) في منطقة (${exists["المنطقة"]})`);
  }

  const rep = state.reps.find(r => String(r["الرمز السري"] || r["رمز المندوب"]).trim() === state.pin);
  const repName = rep ? rep["اسم المندوب"] : "مندوب " + state.pin;
  const tempShopId = "CUST-" + Date.now();
  const nowStr = new Date().toLocaleString("sv-SE");

  document.getElementById("loader").style.display = "flex";

  try {
    const rawFile = document.getElementById("newShopPhoto")?.files?.item(0);
    const b64 = rawFile ? await OfflineManager.compressImage(rawFile) : "";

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
      repPin: state.pin,
      area: area,
      visitDay: day
    };

    const res = await OfflineManager.smartSubmit(shopPayload);

    const createdShopObj = {
      "معرف الزيارة": (res.data && res.data.id) ? res.data.id : tempShopId,
      "معرف الزبون": (res.data && res.data.id) ? res.data.id : tempShopId,
      "اسم المندوب": repName,
      "اسم المحل": name,
      "رقم الهاتف": phone,
      "الموقع الجغرافي": gps,
      "التاريخ والوقت": nowStr,
      "ملاحظات": notes,
      "رمز المندوب": state.pin,
      "المنطقة": area,
      "يوم الزيارة": day
    };

    if (res.mode === "offline") {
      state.customers.push(createdShopObj);
      await OfflineManager.saveCache("appData", {
        customers: state.customers,
        visits: state.visits,
        reps: state.reps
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
