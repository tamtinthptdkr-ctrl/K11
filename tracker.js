/**
 * tracker.js - Tự động ghi nhận tiến độ học tập Tin học 11 (KNTT)
 * Chèn vào trước thẻ </body> của mỗi bài học:
 * <script src="tracker.js"></script>
 */
(function () {
  const STORAGE_KEY_STUDENT = "tin11_current_student";
  const STORAGE_KEY_DB = "tin11_progress_db_v1";
  const STORAGE_KEY_CLOUD = "tin11_cloud_sheet_url";
  const SESSION_KEY_TEACHER = "tin11_teacher_authenticated";
  const DEFAULT_CLOUD_URL = "https://script.google.com/macros/s/AKfycbzaCQyw7mfFKHvYuGAdrc5EtI8FN_Q1KtUN5hj2NXY2dsz6_fDsud5zDxRPDNRVqEr0/exec";

  function isTeacherAuthenticated() {
    try {
      return sessionStorage.getItem(SESSION_KEY_TEACHER) === "1";
    } catch {
      return false;
    }
  }

  function detectLessonNumber() {
    const path = decodeURIComponent(window.location.pathname);
    let m = path.match(/bai[\s_-]*(\d+)/i);
    if (m) return m[1];
    m = document.title.match(/bài\s*(\d+)/i);
    return m ? m[1] : null;
  }

  const lessonNum = detectLessonNumber();
  if (!lessonNum) return;

  function getStudent() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENT) || "null");
    } catch {
      return null;
    }
  }

  function getDB() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_DB) || "{}");
    } catch {
      return {};
    }
  }

  function saveDB(db) {
    try {
      localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(db));
    } catch {}
  }

  function readProgressFromPage() {
    const data = { tab1: false, tab2: false, tab3: false, tab4: false, xp: 0, sqlPassed: 0 };

    if (typeof state !== "undefined" && state && state.completedTabs) {
      data.tab1 = Boolean(state.completedTabs.has && state.completedTabs.has(1));
      data.tab2 = Boolean(state.completedTabs.has && state.completedTabs.has(2));
      data.tab3 = Boolean(state.completedTabs.has && state.completedTabs.has(3));
      data.tab4 = Boolean(state.completedTabs.has && state.completedTabs.has(4));
      if (state.rubik && typeof state.rubik.xp === "number") data.xp = state.rubik.xp;
      if (state.lab && state.lab.passed && typeof state.lab.passed.size === "number") {
        data.sqlPassed = state.lab.passed.size;
      }
    } else {
      for (let i = 1; i <= 4; i++) {
        const btn = document.getElementById("tab-btn-" + i);
        if (btn && btn.classList.contains("completed")) data["tab" + i] = true;
      }
      const xpEl = document.getElementById("rubik-xp");
      if (xpEl) data.xp = parseInt(xpEl.textContent, 10) || 0;
    }
    return data;
  }

  let lastSignature = "";
  let cloudTimer = null;

  function syncProgress(forceCloud = false) {
    if (isTeacherAuthenticated()) return;
    const stu = getStudent();
    if (!stu || !stu.key) return;

    const p = readProgressFromPage();
    const sig = JSON.stringify(p);
    const db = getDB();
    const now = new Date().toLocaleString("vi-VN");

    if (!db[stu.key]) {
      db[stu.key] = {
        name: stu.name,
        cls: stu.cls,
        firstLogin: stu.loginAt || now,
        lastActive: now,
        lessons: {}
      };
    }
    db[stu.key].lastActive = now;
    db[stu.key].lessons = db[stu.key].lessons || {};
    db[stu.key].lessons[lessonNum] = p;
    saveDB(db);

    if (sig !== lastSignature || forceCloud) {
      lastSignature = sig;
      const cloudUrl = (localStorage.getItem(STORAGE_KEY_CLOUD) || DEFAULT_CLOUD_URL).trim();
      if (cloudUrl) {
        const sendToCloud = () => {
          const payload = JSON.stringify({
            key: stu.key,
            name: stu.name,
            cls: stu.cls,
            lessonNum: lessonNum,
            progress: p,
            lastActive: now
          });
          if (forceCloud && navigator.sendBeacon) {
            navigator.sendBeacon(cloudUrl, new Blob([payload], { type: "text/plain;charset=utf-8" }));
            return;
          }
          fetch(cloudUrl, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/json" },
            body: payload
          }).catch(() => {});
        };

        clearTimeout(cloudTimer);
        if (forceCloud) {
          sendToCloud();
        } else {
          cloudTimer = setTimeout(sendToCloud, 1200);
        }
      }
    }
  }

  function showTrackerBadge(text, isTeacher = false) {
    if (document.getElementById("tin11-tracker-badge")) return;
    const badge = document.createElement("div");
    badge.id = "tin11-tracker-badge";
    badge.style.cssText = "position:fixed;bottom:14px;left:14px;z-index:1900;background:#0f172a;color:#e2e8f0;padding:6px 12px;border-radius:999px;font-size:12px;font-family:'Be Vietnam Pro',sans-serif;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,0.2);display:flex;align-items:center;gap:6px;border:1px solid #334155;";
    const dotColor = isTeacher ? "#f59e0b" : "#10b981";
    badge.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${dotColor};display:inline-block;"></span><span>${text}</span>`;
    document.body.appendChild(badge);
  }

  window.addEventListener("DOMContentLoaded", () => {
    if (isTeacherAuthenticated()) {
      showTrackerBadge(`Chế độ GV • Bài ${lessonNum} (không lưu điểm HS)`, true);
      return;
    }

    const stu = getStudent();
    if (!stu || !stu.key) {
      window.location.href = "index.html";
      return;
    }

    showTrackerBadge(`${stu.name} (${stu.cls}) • Bài ${lessonNum}`, false);
    syncProgress(false);
    setInterval(() => syncProgress(false), 2000);
    window.addEventListener("beforeunload", () => syncProgress(true));
  });
})();
