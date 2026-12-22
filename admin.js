<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>زهرة المدائن - تتبع المندوبين</title>
<link rel="stylesheet" href="https://unpkg.com" />
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="loader" id="loader">⏳ جاري المزامنة والحفظ...</div>
<header class="app-header">
  <div style="display:flex; align-items:center; gap:10px;">
    <img src="logo.png" alt="شعار زهرة المدائن" style="height:36px; width:36px; border-radius:8px; object-fit:cover; border:1px solid #E5B842;" onerror="this.style.display='none'">
    <div>
      <div style="font-size:0.72rem; color:#E5B842; font-weight:700;">زهرة المدائن</div>
      <h1 id="headerTitle" style="margin:0; font-size:0.95rem;">خريطة الانتشار</h1>
    </div>
  </div>
  <button class="sync-btn" type="button" onclick="fetchAllData()">🔄 تحديث</button>
</header>
<div id="appRoot"></div>
<script src="https://unpkg.com"></script>
<script src="config.js"></script>
<script src="ui.js"></script>
<script src="shops.js"></script>
<script src="visits.js"></script>
<script src="admin.js"></script>
</body>
</html>
