async function fetchAllData() {
  document.getElementById("loader").style.display="flex";
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getData`);
    const json = await res.json();
    if(json.status==="success") { state.reps=json.reps||new Array(); state.customers=json.customers||new Array(); state.visits=json.visits||new Array(); updateRepBanner(); renderShops(); renderVisits(); if(state.pin==="9999") renderAdminMap(); }
  } catch(e) { console.error(e); }
  document.getElementById("loader").style.display="none";
}

function initAdminView() {
  if(state.pin!=="9999") { document.getElementById("adminLockMsg").style.display="block"; document.getElementById("adminContent").style.display="none"; return; }
  document.getElementById("adminLockMsg").style.display="none"; document.getElementById("adminContent").style.display="block";
  const sel = document.getElementById("adminRepFilter"); sel.innerHTML=`<option value="ALL">جميع المندوبين</option>`;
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
       .bindPopup(`<b>${c["اسم المحل"]}</b><br>المندوب: ${c["اسم المندوب"]}<br>المنطقة: ${c["المنطقة"]}`).addTo(mapInstance);
    }
  });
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
