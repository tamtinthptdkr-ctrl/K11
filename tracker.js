/**
 * tracker.js - Tự động ghi nhận tiến độ học tập Tin học 11 (KNTT)
 * Chỉ cần chèn đúng 1 dòng vào trước thẻ </body> của mỗi bài học:
 * <script src="tracker.js"></script>
 */
(function () {
  const STORAGE_KEY_STUDENT = "tin11_current_student";
  const STORAGE_KEY_DB = "tin11_progress_db_v1";
  const STORAGE_KEY_CLOUD = "tin11_cloud_sheet_url";

  // Tự động nhận diện số bài từ tên file (VD: "Bai 16 tin 11.html" -> "16") hoặc <title>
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
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENT) || "null"); } catch { return null; }
  }

  function getDB() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_DB) || "{}"); } catch { return {}; }
  }

  function saveDB(db) {
    localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(db));
  }

  function readProgressFromPage() {
    const data = { tab1: false, tab2: false, tab3: false, tab4: false, xp: 0, sqlPassed: 0 };

    // Đọc từ biến global state nếu có (chuẩn của Bài 16, 17, 18...)
    if (typeof state !== "undefined" && state.completedTabs) {
      data.tab1 = state.completedTabs.has(1);
      data.tab2 = state.completedTabs.has(2);
      data.tab3 = state.completedTabs.has(3);
      data.tab4 = state.completedTabs.has(4);
      if (state.rubik && typeof state.rubik.xp === "number") data.xp = state.rubik.xp;
      if (state.lab && state.lab.passed) data.sqlPassed = state.lab.passed.size;
    } else {
      // Dự phòng: đọc từ DOM class .tab-btn.completed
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
    const stu = getStudent();
    if (!stu) return;

    const p = readProgressFromPage();
    const sig = JSON.stringify(p);
    const db = getDB();
    const now = new Date().toLocaleString("vi-VN");

    if (!db[stu.key]) {
      db[stu.key] = { name: stu.name, cls: stu.cls, firstLogin: stu.loginAt || now, lastActive: now, lessons: {} };
    }
    db[stu.key].lastActive = now;
    db[stu.key].lessons = db[stu.key].lessons || {};
    db[stu.key].lessons[lessonNum] = p;
    saveDB(db);

    if (sig !== lastSignature || forceCloud) {
      lastSignature = sig;
      const cloudUrl = localStorage.getItem(STORAGE_KEY_CLOUD);
      if (cloudUrl) {
        clearTimeout(cloudTimer);
        cloudTimer = setTimeout(() => {
          fetch(cloudUrl, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              key: stu.key,
              name: stu.name,
              cls: stu.cls,
              lessonNum: lessonNum,
              progress: p,
              lastActive: now
            })
          }).catch(() => {});
        }, 1200);
      }
    }
  }

  // Hiển thị huy hiệu nhỏ góc dưới bên trái báo đang lưu tiến độ
  function showTrackerBadge() {
    const stu = getStudent();
    if (!stu) return;
    if (document.getElementById("tin11-tracker-badge")) return;
    const badge = document.createElement("div");
    badge.id = "tin11-tracker-badge";
    badge.style.cssText = "position:fixed;bottom:14px;left:14px;z-index:1900;background:#0f172a;color:#e2e8f0;padding:6px 12px;border-radius:999px;font-size:12px;font-family:'Be Vietnam Pro',sans-serif;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,0.2);display:flex;align-items:center;gap:6px;border:1px solid #334155;";
    badge.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:#10b981;display:inline-block;"></span><span>${stu.name} (${stu.cls}) • Bài ${lessonNum}</span>`;
    document.body.appendChild(badge);
  }

  window.addEventListener("DOMContentLoaded", () => {
    if (sessionStorage.getItem("tin11_teacher_authenticated") === "1") {
      return;
    }
    const stu = getStudent();
    if (!stu) {
      // Nếu học sinh mở thẳng link bài học mà chưa đăng nhập, chuyển về index.html
      if (confirm("Em chưa đăng nhập Họ tên và Lớp. Quay về Trang chủ để đăng nhập nhé?")) {
        window.location.href = "index.html";
      }
      return;
    }
    showTrackerBadge();
    syncProgress(false);
    // Tự động kiểm tra thay đổi mỗi 2 giây
    setInterval(() => syncProgress(false), 2000);
    // Lưu lại ngay khi học sinh đóng tab hoặc chuyển trang
    window.addEventListener("beforeunload", () => syncProgress(true));
  });
})();
