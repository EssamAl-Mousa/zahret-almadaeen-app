function openVisitModal(s) {
  const id = s["معرف الزيارة"] || s["معرف الزبون"];
  if (state.visits.some(v => String(v["معرف الزبون"]) === String(id) && isToday(v["التاريخ والوقت"]))) {
    return alert("تم تسجيل زيارة لهذا المحل اليوم بالفعل!");
  }
  state.selectedShop = s;
  state.visitStatus = "";
  state.transType = "";
  state.nonReason = "";
  document.querySelectorAll("#visitModal .toggle-btn").forEach(b => b.classList.remove("selected"));
  document.getElementById("activeCustomerFields").style.display = "none";
  document.getElementById("nonActiveFields").style.display = "none";
  document.getElementById("modalShopTitle").textContent = "زيارة: " + s["اسم المحل"];
  const d = calcDist(state.currentGps, s["الموقع الجغرافي"]), box = document.getElementById("distanceStatus");
  if (d > 250 && state.pin !== "9999") {
    box.className = "badge-warn";
    box.textContent = `⚠️ أنت بعيد بمسافة ${Math.round(d)} متر (الحد 250م).`;
  } else {
    box.className = "badge-guide";
    box.textContent = `✅ موقعك مطابق (${Math.round(d)} متر).`;
  }
  document.getElementById("visitModal").style.display = "block";
}

function closeVisitModal() {
  document.getElementById("visitModal").style.display = "none";
}

function selectStatus(v, b) {
  state.visitStatus = v;
  b.parentElement.querySelectorAll(".toggle-btn").forEach(x => x.classList.remove("selected"));
  b.classList.add("selected");
  document.getElementById("activeCustomerFields").style.display = v === "زبون متعامل" ? "block" : "none";
  document.getElementById("nonActiveFields").style.display = v === "زبون غير متعامل" ? "block" : "none";
}

function selectTrans(v, b) {
  state.transType = v;
  b.parentElement.querySelectorAll(".toggle-btn").forEach(x => x.classList.remove("selected"));
  b.classList.add("selected");
  document.getElementById("amountLabel").textContent = v === "طلبية مؤجلة" ? "قيمة الطلبية (اختياري)" : "المبلغ *";
  document.getElementById("receiptPhotoBox").style.display = v === "طلبية مؤجلة" ? "none" : "block";
}

function selectReason(v, b) {
  state.nonReason = v;
  b.parentElement.querySelectorAll(".toggle-btn").forEach(x => x.classList.remove("selected"));
  b.classList.add("selected");
}

async function submitVisit() {
  if (!state.visitStatus) return alert("اختر تصنيف الزبون");
  if (calcDist(state.currentGps, state.selectedShop["الموقع الجغرافي"]) > 250 && state.pin !== "9999") {
    return alert("يجب التواجد ضمن 250 متر من المحل");
  }
  const amt = document.getElementById("visitAmount").value;
  if (state.visitStatus === "زبون متعامل" && (!state.transType || (state.transType !== "طلبية مؤجلة" && !amt))) {
    return alert("أكمل بيانات العملية والمبلغ");
  }
  if (state.visitStatus === "زبون غير متعامل" && !state.nonReason) {
    return alert("اختر سبب عدم التعامل");
  }

  const rep = state.reps.find(r => String(r["الرمز السري"] || r["رمز المندوب"]).trim() === state.pin);
  const repName = rep ? rep["اسم المندوب"] : "مندوب " + state.pin;
  const customerId = state.selectedShop["معرف الزيارة"] || state.selectedShop["معرف الزبون"];

  document.getElementById("loader").style.display = "flex";

  try {
    // 1. قراءة وضغط صورة الفاتورة لتوفير المساحة وسرعة الرفع
    const rawFile = document.getElementById("visitPhoto").files.item(0);
    const b64 = rawFile ? await OfflineManager.compressImage(rawFile) : "";

    const visitPayload = {
      type: "newVisit",
      customerId: customerId,
      status: state.visitStatus,
      transactionType: state.transType,
      amount: amt,
      reason: state.nonReason,
      gps: state.currentGps || "",
      notes: document.getElementById("visitNotes").value,
      repPin: state.pin,
      repName: repName,
      photoBase64: b64
    };

    // 2. الإرسال الذكي (مباشر مع الإنترنت أو حفظ تلقائي بدون إنترنت)
    const res = await OfflineManager.smartSubmit(visitPayload);

    if (res.mode === "offline") {
      // إضافة الزيارة مؤقتاً للواجهة ليتم تحديث العدادات والخريطة فوراً
      const nowStr = new Date().toLocaleString("sv-SE"); // صيغة YYYY-MM-DD HH:MM:SS
      state.visits.push({
        "معرف الزبون": customerId,
        "التاريخ والوقت": nowStr,
        "تصنيف الزبون": state.visitStatus,
        "نوع العملية": state.transType,
        "المبلغ": amt,
        "سبب عدم التعامل": state.nonReason,
        "اسم المندوب": repName,
        "رمز المندوب": state.pin
      });

      closeVisitModal();
      renderVisits();
      if (typeof renderShops === "function") renderShops();
      if (typeof updateMapMarkers === "function") updateMapMarkers();
      alert("✅ تم حفظ الزيارة محلياً (بدون إنترنت)! ستُرسل للإدارة تلقائياً فور توفر الشبكة.");
    } else {
      closeVisitModal();
      await fetchAllData();
      alert("✅ تم حفظ الزيارة وإرسالها بنجاح!");
    }

    // تفريغ حقول النموذج بعد الحفظ
    document.getElementById("visitAmount").value = "";
    document.getElementById("visitNotes").value = "";
    document.getElementById("visitPhoto").value = "";

  } catch (e) {
    console.error(e);
    alert("حدث خطأ غير متوقع أثناء الحفظ");
  }

  document.getElementById("loader").style.display = "none";
}

function renderVisits() {
  const my = state.visits.filter(v => state.pin === "9999" || String(v["رمز المندوب"]).trim() === state.pin);
  const td = my.filter(v => isToday(v["التاريخ والوقت"])), mn = my.filter(v => isMonth(v["التاريخ والوقت"]));
  document.getElementById("todayCount").textContent = td.length;
  document.getElementById("monthCount").textContent = mn.length;
  const c = document.getElementById("todayVisitsContainer");
  c.innerHTML = td.length ? "" : `<div class="card" style="text-align:center;color:var(--text-muted);">لا توجد زيارات اليوم</div>`;
  td.forEach(v => {
    const s = state.customers.find(x => String(x["معرف الزيارة"] || x["معرف الزبون"]) === String(v["معرف الزبون"]));
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>${s ? s["اسم المحل"] : "محل"}</strong><span style="color:var(--accent-mint);font-size:0.8rem;">${v["تصنيف الزبون"]}</span></div><div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">${v["تصنيف الزبون"] === "زبون متعامل" ? v["نوع العملية"] + " (" + (v["المبلغ"] || 0) + ")" : v["سبب عدم التعامل"]}</div>`;
    c.appendChild(div);
  });
}
