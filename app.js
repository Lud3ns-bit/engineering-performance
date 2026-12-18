
const STORAGE_KEY = "engineeringPerformanceTracker_v1";

const initialData = {
  cpars: [],
  trials: [],
  projects: [],
  savings: []
};

let appData = loadData();

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved
      ? { ...initialData, ...JSON.parse(saved) }
      : { ...initialData };
  } catch (error) {
    return { ...initialData };
  }
}

function saveData() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(appData)
  );
  renderDashboard();
}

function renderDashboard() {
  const cpars = appData.cpars || [];
  const trials = appData.trials || [];

  document.getElementById("kpiCpar").textContent =
    cpars.length;

  document.getElementById("kpiOpen").textContent =
    cpars.filter(x =>
      !["Closed", "Closed - Verified"].includes(x.status)
    ).length;

  document.getElementById("kpiTrials").textContent =
    trials.length;

  document.getElementById("kpiClosed").textContent =
    cpars.filter(x =>
      ["Closed", "Closed - Verified"].includes(x.status)
    ).length;

  const activities = [
    ...cpars.map(x => ({ ...x, type: "CPAR" })),
    ...trials.map(x => ({ ...x, type: "Trial" }))
  ].sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || "")
  );

  const recent = document.getElementById("recentActivity");

  if (recent) {
    recent.innerHTML = activities.length
      ? activities.slice(0, 5).map(x =>
          `<div class="activity-item">
            <strong>${escapeHTML(x.title || x.number || x.type)}</strong>
            <small>${x.type} · ${escapeHTML(x.status || "Recorded")}</small>
          </div>`
        ).join("")
      : "Belum ada aktivitas tercatat.";
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showView(view) {
  const titles = {
    dashboard: "Dashboard",
    cpar: "CPAR Management",
    trials: "Trial & Improvement",
    quality: "Quality Performance",
    savings: "Cost Saving",
    projects: "Engineering Project",
    reports: "Annual Report"
  };

  document.getElementById("pageTitle").textContent =
    titles[view] || "Dashboard";

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === view
    );
  });

  if (view === "dashboard") {
    location.reload();
    return;
  }

  const messages = {
    cpar: "Modul pencatatan CPAR akan dikembangkan pada tahap berikutnya.",
    trials: "Modul Trial & Improvement akan dikembangkan pada tahap berikutnya.",
    quality: "Analisis kualitas akan menggunakan data produksi dan defect.",
    savings: "Pencatatan penghematan biaya berdasarkan biaya aktual.",
    projects: "Pengelolaan engineering project dan target pencapaian.",
    reports: "Ringkasan laporan engineering berdasarkan data yang tersimpan."
  };

  document.getElementById("viewContainer").innerHTML = `
    <div class="welcome">
      <small>ENGINEERING WORKSPACE</small>
      <h2>${titles[view]}</h2>
      <p>Modul pencatatan dan analisis engineering.</p>
    </div>
    <div class="panel">
      <h3>${titles[view]}</h3>
      <p>${messages[view]}</p>
      <p style="color:#ff8a35">
        Modul ini akan kita aktifkan secara bertahap.
      </p>
    </div>
  `;
}

function backupData() {
  const blob = new Blob(
    [JSON.stringify(appData, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download =
    "engineering-performance-backup-" +
    new Date().toISOString().slice(0, 10) +
    ".json";

  link.click();
  URL.revokeObjectURL(url);
}

function restoreData(file) {
  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);

      if (!data || typeof data !== "object") {
        throw new Error("Invalid backup");
      }

      appData = {
        ...initialData,
        ...data
      };

      saveData();
      alert("Backup berhasil dipulihkan.");
    } catch (error) {
      alert("File backup tidak valid.");
    }
  };

  reader.readAsText(file);
}

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => {
    showView(button.dataset.view);
  });
});

document.getElementById("backupBtn")
  .addEventListener("click", backupData);

document.getElementById("todayLabel")?.textContent;

renderDashboard();
