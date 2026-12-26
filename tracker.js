(function () {
  const STORAGE_KEY = "tin11_tracker_db_v1";
  const URL_KEY = "tin11_gas_url_v1";
  const DEFAULT_CLOUD_URL = "https://script.google.com/macros/s/AKfycbyMPGMNz8auM0do2QiSBAkjXOHmre3VTX_sFlJAo9E3NDiVKSnu2nOTPFYONEgkGMU/exec";

  function sanitizeGasUrl(raw) {
    const u = String(raw || "").trim();
    return u ? u.replace(/-\/exec(\b|$)/i, "/exec") : "";
  }

  function getCloudUrl() {
    return sanitizeGasUrl(localStorage.getItem(URL_KEY)) || sanitizeGasUrl(DEFAULT_CLOUD_URL);
  }

  function normalizeKey(cls, name) {
    const cleanName = String(name || "").trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    return String(cls || "").trim().toUpperCase() + "__" + cleanName;
  }

  function loadDb() {
    try {
      const d = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return (d && typeof d === "object") ? d : {};
    } catch {
      return {};
    }
  }

  function saveDb(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function postPayload(url, payload) {
    if (!url) return;
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
      if (navigator.sendBeacon(url, blob)) return;
    }
    fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body
    }).catch(() => {});
  }

  window.Tin11Tracker = {
    saveProgress(opts) {
      const cls = String((opts && opts.cls) || "").trim();
      const name = String((opts && opts.name) || "").trim();
      const lessonNum = String((opts && opts.lessonNum) || "").trim();
      if (!cls || !name) return;

      const lastActive = new Date().toLocaleString("vi-VN", { hour12: false });
      const db = loadDb();
      const key = normalizeKey(cls, name);
      const existing = db[key] || { cls, name, lastActive, lessons: {} };

      if (lessonNum) {
        const prev = existing.lessons[lessonNum] || { tab1: false, tab2: false, tab3: false, tab4: false, xp: 0, sqlPassed: 0 };
        const incoming = (opts && opts.progress) || {};
        existing.lessons[lessonNum] = {
          tab1: Boolean(incoming.tab1 ?? prev.tab1),
          tab2: Boolean(incoming.tab2 ?? prev.tab2),
          tab3: Boolean(incoming.tab3 ?? prev.tab3),
          tab4: Boolean(incoming.tab4 ?? prev.tab4),
          xp: Math.max(Number(prev.xp) || 0, Number(incoming.xp) || 0),
          sqlPassed: Math.max(Number(prev.sqlPassed) || 0, Number(incoming.sqlPassed) || 0)
        };
      }
      existing.lastActive = lastActive;
      db[key] = existing;
      saveDb(db);

      postPayload(getCloudUrl(), {
        cls,
        name,
        lastActive,
        lessonNum,
        progress: lessonNum ? existing.lessons[lessonNum] : {}
      });
    }
  };
})();
