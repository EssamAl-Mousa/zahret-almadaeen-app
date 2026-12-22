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

  if(!state.pin) {
    notice.style.display="block";
    notice.textContent="⚠️ يرجى إدخال الرمز السري من تبويب (الإعدادات) لعرض محلاتك على الخريطة.";
    adminBox.style.display="none";
  } else if(state.pin==="9999") {
    notice.style.display="none";
    adminBox.style.display="block";
    const sel = document.getElementById("adminRepFilter");
    const currentVal = sel.value;
    sel.innerHTML=`<option value="ALL">عرض جميع المندوبين</option>`;
    state.reps.forEach(r => {
      let o=document.createElement("option");
      o.value=r["رمز المندوب"]||r["الرمز السري"];
      o.textContent=r["اسم المندوب"];
      sel.appendChild(o);
    });
    if(currentVal) sel.value = currentVal;
  } else {
    notice.style.display="none";
    adminBox.style.display="none";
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
  const fp = isAdmin ? document.getElementById("adminRepFilter").value : state.pin;
  let shownCount = 0;

  state.customers.forEach((c,i) => {
    const rp = String(c["رمز المندوب"]).trim();
    if(!state.pin) return;
    if(isAdmin) {
      if(fp!=="ALL" && rp!==String(fp).trim()) return;
    } else {
      if(rp !== state.pin) return;
    }

    const g = String(c["الموقع الجغرافي"]||"").split(",").map(Number);
    if(g.length===2 && !isNaN(g.at(0)) && !isNaN(g.at(1))) {
      shownCount++;
      const id = c["معرف الزيارة"]||c["معرف الزبون"];
      const visitedToday = state.visits.some(v => String(v["معرف الزبون"])===String(id) && isToday(v["التاريخ والوقت"]));
      const pinColor = isAdmin ? REP_COLORS.at(parseInt(rp||i)%REP_COLORS.length) : (visitedToday ? "#10B981" : "#E5B842");

      L.circleMarker(new Array(g.at(0),g.at(1)), {radius:8, fillColor:pinColor, color:"#FFFFFF", weight:2, fillOpacity:0.95})
       .bindPopup(`<b>${c["اسم المحل"]}</b><br>المندوب: ${c["اسم المندوب"]}<br>المنطقة: ${c["المنطقة"]||""}<br>الحالة اليوم: ${visitedToday?"✔ تمت الزيارة":"⏳ بانتظار الزيارة"}`)
       .addTo(mapInstance);
    }
  });

  document.getElementById("mapTotalShops").textContent = shownCount;
  const myVisitsToday = state.visits.filter(v => (isAdmin || String(v["رمز المندوب"]).trim()===state.pin) && isToday(v["التاريخ والوقت"]));
  document.getElementById("mapTodayVisits").textContent = myVisitsToday.length;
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
