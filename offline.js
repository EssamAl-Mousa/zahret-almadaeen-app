/**
 * نظام العمل بدون إنترنت والمزامنة التلقائية - شركة زهرة المدائن
 * يدعم: ضغط الصور + تخزين IndexedDB (سعة كبيرة) + طابور المزامنة التلقائي
 */

const OfflineManager = (() => {
    const DB_NAME = "ZahretAlMadeenOfflineDB";
    const DB_VERSION = 1;
    const STORE_QUEUE = "syncQueue";
    const STORE_CACHE = "dataCache";
    let isSyncing = false;

    // 1. تهيئة قاعدة بيانات IndexedDB
    function openDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_QUEUE)) {
                    db.createObjectStore(STORE_QUEUE, { keyPath: "localId", autoIncrement: true });
                }
                if (!db.objectStoreNames.contains(STORE_CACHE)) {
                    db.createObjectStore(STORE_CACHE, { keyPath: "key" });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // 2. الحل العملي للصور: ضغط الصورة لتصبح بحجم 100-150KB تقريباً قبل الحفظ أو الإرسال
    function compressImage(fileOrBase64, maxWidth = 800, quality = 0.65) {
        return new Promise((resolve) => {
            if (!fileOrBase64) return resolve("");

            const processDataUrl = (dataUrl) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement("canvas");
                    let width = img.width;
                    let height = img.height;

                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL("image/jpeg", quality));
                };
                img.onerror = () => resolve(dataUrl);
                img.src = dataUrl;
            };

            if (typeof fileOrBase64 === "string") {
                processDataUrl(fileOrBase64);
            } else {
                const reader = new FileReader();
                reader.onload = (e) => processDataUrl(e.target.result);
                reader.onerror = () => resolve("");
                reader.readAsDataURL(fileOrBase64);
            }
        });
    }

    // 3. حفظ نسخة احتياطية من بيانات السيرفر (للاستخدام الصباحي دون إنترنت)
    async function saveCache(key, data) {
        try {
            const db = await openDB();
            const tx = db.transaction(STORE_CACHE, "readwrite");
            tx.objectStore(STORE_CACHE).put({ key, data, updatedAt: Date.now() });
        } catch (err) {
            console.error("Cache save error:", err);
        }
    }

    // 4. استرجاع النسخة المحفوظة عند انقطاع الإنترنت
    async function getCache(key) {
        try {
            const db = await openDB();
            return new Promise((resolve) => {
                const tx = db.transaction(STORE_CACHE, "readonly");
                const req = tx.objectStore(STORE_CACHE).get(key);
                req.onsuccess = () => resolve(req.result ? req.result.data : null);
                req.onerror = () => resolve(null);
            });
        } catch {
            return null;
        }
    }

    // 5. إضافة عملية (زيارة أو محل جديد) إلى طابور الانتظار
    async function enqueue(actionType, payload) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_QUEUE, "readwrite");
            const store = tx.objectStore(STORE_QUEUE);
            const item = {
                actionType, // مثال: 'addVisit' أو 'addShop'
                payload,
                createdAt: new Date().toISOString()
            };
            const req = store.add(item);
            req.onsuccess = async () => {
                await updateBadgeUI();
                resolve(req.result);
            };
            req.onerror = () => reject(req.error);
        });
    }

    // 6. جلب عدد العمليات المعلقة بانتظار الإنترنت
    async function getPendingCount() {
        try {
            const db = await openDB();
            return new Promise((resolve) => {
                const tx = db.transaction(STORE_QUEUE, "readonly");
                const req = tx.objectStore(STORE_QUEUE).count();
                req.onsuccess = () => resolve(req.result || 0);
                req.onerror = () => resolve(0);
            });
        } catch {
            return 0;
        }
    }

    // 7. دالة الإرسال الذكية (ترسل فوراً إن وجد إنترنت، أو تحفظ في الطابور تلقائياً)
    async function smartSubmit(actionType, payload) {
        // محاولة الإرسال المباشر إذا كان الإنترنت متصلاً
        if (navigator.onLine) {
            try {
                const response = await fetch(SCRIPT_URL, {
                    method: "POST",
                    body: JSON.stringify({ action: actionType, ...payload })
                });
                const result = await response.json();
                if (result && (result.status === "success" || result.result === "success")) {
                    return { mode: "online", success: true, data: result };
                }
            } catch (err) {
                console.warn("فشل الإرسال المباشر رغم ظهور اتصال، سيتم الحفظ محلياً:", err);
            }
        }

        // في حال عدم وجود إنترنت أو ضعف الشبكة: الحفظ في طابور الانتظار
        await enqueue(actionType, payload);
        return { mode: "offline", success: true };
    }

    // 8. المزامنة التلقائية لجميع العمليات المحفوظة عند عودة الإنترنت
    async function syncAll() {
        if (isSyncing || !navigator.onLine) return;
        const db = await openDB();

        const items = await new Promise((resolve) => {
            const tx = db.transaction(STORE_QUEUE, "readonly");
            const req = tx.objectStore(STORE_QUEUE).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
        });

        if (items.length === 0) return;
        isSyncing = true;
        updateBadgeUI(true);

        for (const item of items) {
            try {
                const response = await fetch(SCRIPT_URL, {
                    method: "POST",
                    body: JSON.stringify({ action: item.actionType, ...item.payload })
                });
                const res = await response.json();

                if (res && (res.status === "success" || res.result === "success")) {
                    // حذف العملية من الطابور بعد نجاح وصولها لـ Google Sheets
                    await new Promise((resolve) => {
                        const delTx = db.transaction(STORE_QUEUE, "readwrite");
                        delTx.objectStore(STORE_QUEUE).delete(item.localId);
                        delTx.oncomplete = resolve;
                    });
                }
            } catch (err) {
                console.warn("توقفت المزامنة مؤقتاً بسبب انقطاع الشبكة:", err);
                break; // إيقاف الحلقة وانتظار استقرار الشبكة
            }
        }

        isSyncing = false;
        await updateBadgeUI(false);

        // تحديث البيانات على الشاشة بعد المزامنة
        if (typeof loadAllData === "function") {
            loadAllData();
        }
    }

    // 9. شريط حالة الاتصال والعمليات المعلقة أعلى الشاشة
    function createStatusBanner() {
        if (document.getElementById("offline-status-bar")) return;
        const bar = document.createElement("div");
        bar.id = "offline-status-bar";
        bar.style.cssText = `
            display: none;
            background: #B45309;
            color: #FFFFFF;
            text-align: center;
            padding: 6px 12px;
            font-size: 13px;
            font-weight: bold;
            position: sticky;
            top: 0;
            z-index: 9999;
            direction: rtl;
        `;
        document.body.prepend(bar);
    }

    async function updateBadgeUI(syncingNow = false) {
        createStatusBanner();
        const bar = document.getElementById("offline-status-bar");
        const count = await getPendingCount();

        if (syncingNow) {
            bar.style.display = "block";
            bar.style.background = "#0B63B2";
            bar.textContent = `جاري مزامنة (${count}) عملية محفوظة مع الإدارة...`;
        } else if (!navigator.onLine) {
            bar.style.display = "block";
            bar.style.background = "#B45309";
            bar.textContent = count > 0
                ? `وضع عدم الاتصال: لديك (${count}) عملية محفوظة ستُرسل تلقائياً عند توفر الإنترنت`
                : `وضع عدم الاتصال: يمكنك تسجيل الزيارات وسيتم حفظها محلياً`;
        } else if (count > 0) {
            bar.style.display = "block";
            bar.style.background = "#15803D";
            bar.textContent = `يتوفر إنترنت — بانتظار رفع (${count}) عملية معلقة...`;
        } else {
            bar.style.display = "none";
        }
    }

    // الاستماع لتغير حالة الإنترنت في الهاتف تلقائياً
    window.addEventListener("online", () => {
        updateBadgeUI();
        syncAll();
    });
    window.addEventListener("offline", () => {
        updateBadgeUI();
    });

    // فحص دوري كل 30 ثانية للمزامنة التلقائية
    setInterval(() => {
        if (navigator.onLine) syncAll();
    }, 30000);

    // تشغيل الفحص عند فتح الصفحة
    document.addEventListener("DOMContentLoaded", () => {
        updateBadgeUI();
        if (navigator.onLine) syncAll();
    });

    return {
        compressImage,
        saveCache,
        getCache,
        smartSubmit,
        syncAll,
        getPendingCount
    };
})();
