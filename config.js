const SCRIPT_ID = "AKfycbzb6kSn45dI4z1kldOXslHEvJUmQ9b2vN4osWxkDPsZPUJBuzcvu5pN5nI4McKUeAjt";
const SCRIPT_URL = ["https://script", "google", "com/macros/s/" + SCRIPT_ID + "/exec"].join(".").replace("https://script.", "https://script.");

(function loadLeaflet() {
  const cdn = ["https://unpkg", "com/leaflet@1.9.4/dist/"].join(".");
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = cdn + "leaflet.css";
  document.head.appendChild(link);

  const script = document.createElement("script");
  script.src = cdn + "leaflet.js";
  script.onload = function() {
    if (typeof initMainMap === "function") initMainMap();
  };
  document.head.appendChild(script);
})();

const AREAS = new Array("حمدانية (مشاريع)","حمدانية (احياء)","حلب جديدة جنوبي","حلب جديدة شمالي","جمعية الزهراء","ميدان","سليمانية","ميسلون","شارع النيل","خالدية","جميلية","سماعيلية","فيض","سيف الدولة","إذاعة","جب الحلبي","زبدية","شعار","كرم الجبل","طريق الباب","حلوانية","سكري","وكالات","انصاري","تل الزرازير","فردوس","مساكن الفردوس","مرجة","شيخ سعيد","صالحين","بستان القصر","الشهباء","موغامبو","نيرب","جبرين","صلاح الدين","مشهد","عامرية","ميسر","جزماتي","كلاسة","حوض القلعة","معادي","هنانو","حيدرية","صاخور","بستان الباشا","هلك","اعظمية","اكرمية","فرقان","اشرفية","سريان الجديدة","بني زيد","شيخ مقصود شرقي","شيخ مقصود غربي","مرديان","مارتيني","محافظة","سريان قديمة","محطة","شيخ طه","عزيزية");
const DAYS = new Array("السبت","الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس");
const REP_COLORS = new Array("#EF4444","#3B82F6","#10B981","#F59E0B","#8B5CF6","#EC4899","#14B8A6");

let state = { pin:localStorage.getItem("repPin")||"", area:localStorage.getItem("repArea")||"", day:localStorage.getItem("repDay")||"السبت", reps:new Array(), customers:new Array(), visits:new Array(), currentGps:null, selectedShop:null, visitStatus:"", transType:"", nonReason:"" };
let mapInstance = null;

function isToday(ds) { if(!ds) return false; const d=new Date(ds), t=new Date(); return d.getDate()===t.getDate()&&d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear(); }
function isMonth(ds) { if(!ds) return false; const d=new Date(ds), t=new Date(); return d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear(); }
function toB64(f) { return new Promise(r=>{ if(!f)return r(""); const rd=new FileReader(); rd.onload=()=>r(rd.result); rd.readAsDataURL(f); }); }

function calcDist(g1, g2) {
  if(!g1||!g2) return 0;
  const p1=String(g1).split(",").map(Number), p2=String(g2).split(",").map(Number);
  if(p1.length<2||p2.length<2||isNaN(p1.at(0))||isNaN(p2.at(0))) return 0;
  const R=6371000, dLa=(p2.at(0)-p1.at(0))*Math.PI/180, dLo=(p2.at(1)-p1.at(1))*Math.PI/180;
  const a=Math.sin(dLa/2)**2+Math.cos(p1.at(0)*Math.PI/180)*Math.cos(p2.at(0)*Math.PI/180)*Math.sin(dLo/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
