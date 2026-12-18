
const STORAGE_KEY = "engineeringPerformanceTracker_v1";

const initialData = {
  cpars: [],
  trials: [],
  projects: [],
  savings: []
};

let appData = loadData();
let currentView = "dashboard";

function loadData() {
  try {
    return {
      ...initialData,
      ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")
    };
  } catch {
    return { ...initialData };
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    renderApp();
  } catch {
    alert("Penyimpanan gagal. Periksa kapasitas browser.");
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function nextCparNumber() {
  const year = new Date().getFullYear();
  const count = appData.cpars.filter(x =>
    x.number?.startsWith("CPAR-" + year)
  ).length + 1;

  return "CPAR-" + year + "-" + String(count).padStart(3, "0");
}

function renderDashboard() {
  const cpars = appData.cpars;
  const trials = appData.trials;

  document.getElementById("kpiCpar").textContent = cpars.length;
  document.getElementById("kpiOpen").textContent =
    cpars.filter(x => x.status !== "Closed").length;
  document.getElementById("kpiTrials").textContent = trials.length;
  document.getElementById("kpiClosed").textContent =
    cpars.filter(x => x.status === "Closed").length;

  const activities = [
    ...cpars.map(x => ({ ...x, type: "CPAR" })),
    ...trials.map(x => ({ ...x, type: "Trial" }))
  ].sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || "")
  );

  const recent = document.getElementById("recentActivity");

  if (recent) {
    recent.innerHTML = activities.length
      ? activities.slice(0, 5).map(x => `
          <div class="activity-item">
            <strong>${escapeHTML(x.number || x.title || x.type)}</strong>
            <small>${x.type} · ${escapeHTML(x.status || "Recorded")}</small>
          </div>
        `).join("")
      : "Belum ada aktivitas tercatat.";
  }
}

function renderCpar() {
  const rows = appData.cpars.map((x, i) => `
    <tr>
      <td>${escapeHTML(x.number)}</td>
      <td>${escapeHTML(x.date)}</td>
      <td>${escapeHTML(x.source)}</td>
      <td>${escapeHTML(x.product)}</td>
      <td>${escapeHTML(x.defect)}</td>
      <td><span class="status ${x.status === "Closed" ? "closed" : "open"}">${escapeHTML(x.status)}</span></td>
      <td><button class="delete-btn" data-delete="${i}">Hapus</button></td>
    </tr>
  `).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>QUALITY ISSUE MANAGEMENT</small>
        <h2>CPAR Management</h2>
        <p>Kelola customer complaint dan internal problem solving.</p>
      </div>
      <button class="primary-btn" id="newCparBtn">＋ Tambah CPAR</button>
    </div>

    <div class="panel">
      <h3>Daftar CPAR (${appData.cpars.length})</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>CPAR Number</th><th>Tanggal</th><th>Sumber</th>
              <th>Produk</th><th>Defect</th><th>Status</th><th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="7">Belum ada data CPAR.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div id="cparFormArea"></div>
  `;

  document.getElementById("newCparBtn").addEventListener("click", showCparForm);

  document.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (confirm("Yakin ingin menghapus data CPAR ini?")) {
        appData.cpars.splice(Number(button.dataset.delete), 1);
        saveData();
      }
    });
  });
}

function showCparForm() {
  const area = document.getElementById("cparFormArea");

  area.innerHTML = `
    <form class="panel cpar-form" id="cparForm">
      <h3>Tambah Data CPAR</h3>

      <div class="form-grid">
        <label>Nomor CPAR
          <input value="${nextCparNumber()}" disabled>
        </label>

        <label>Sumber CPAR
          <select name="source" required>
            <option value="Customer">Customer</option>
            <option value="Internal">Internal</option>
          </select>
        </label>

        <label>Tanggal Penerimaan
          <input type="date" name="date" required>
        </label>

        <label>Customer / Departemen
          <input name="customer" required>
        </label>

        <label>Nama Produk
          <input name="product" required>
        </label>

        <label>Part Number
          <input name="partNumber">
        </label>

        <label>Jenis Defect
          <input name="defect" required>
        </label>

        <label>PIC
          <input name="pic">
        </label>

        <label>Due Date
          <input type="date" name="dueDate">
        </label>

        <label>Status
          <select name="status">
            <option>Open</option>
            <option>On Progress</option>
            <option>Closed</option>
          </select>
        </label>
      </div>

      <label>Deskripsi Masalah
        <textarea name="problem" rows="3"></textarea>
      </label>

      <label>Root Cause
        <textarea name="rootCause" rows="3"></textarea>
      </label>

      <label>Corrective Action
        <textarea name="correctiveAction" rows="3"></textarea>
      </label>

      <label>Preventive Action
        <textarea name="preventiveAction" rows="3"></textarea>
      </label>

      <div class="form-actions">
        <button type="button" class="btn-cancel" id="cancelCpar">Batal</button>
        <button type="submit" class="primary-btn">Simpan CPAR</button>
      </div>
    </form>
  `;

  const form = document.getElementById("cparForm");
  form.elements.date.value = new Date().toISOString().slice(0, 10);

  document.getElementById("cancelCpar").addEventListener("click", () => {
    area.innerHTML = "";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();

    const data = Object.fromEntries(new FormData(form).entries());

    appData.cpars.push({
      ...data,
      number: nextCparNumber(),
      createdAt: new Date().toISOString()
    });

    saveData();
    alert("Data CPAR berhasil disimpan!");
  });
}

function renderPlaceholder(view) {
  const titles = {
    trials: "Trial & Improvement",
    quality: "Quality Performance",
    savings: "Cost Saving",
    projects: "Engineering Project",
    reports: "Annual Report"
  };

  const descriptions = {
    trials: "Dokumentasi trial dan improvement proses produksi.",
    quality: "Analisis defect, reject rate, dan quality performance.",
    savings: "Evaluasi penghematan biaya berdasarkan data aktual.",
    projects: "Monitoring project engineering dan pencapaiannya.",
    reports: "Ringkasan pencapaian engineering tahunan."
  };

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>ENGINEERING WORKSPACE</small>
        <h2>${titles[view]}</h2>
        <p>${descriptions[view]}</p>
      </div>
    </div>
    <div class="panel">
      <h3>${titles[view]}</h3>
      <p>Modul ini akan kita bangun pada tahap selanjutnya.</p>
    </div>
  `;
}

function renderApp() {
  document.getElementById("pageTitle").textContent =
    currentView === "dashboard" ? "Dashboard" :
    currentView === "cpar" ? "CPAR Management" :
    currentView === "trials" ? "Trial & Improvement" :
    currentView === "quality" ? "Quality Performance" :
    currentView === "savings" ? "Cost Saving" :
    currentView === "projects" ? "Engineering Project" :
    "Annual Report";

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle("active", button.dataset.view === currentView);
  });

  if (currentView === "dashboard") {
    location.reload();
  } else if (currentView === "cpar") {
    renderCpar();
  } else {
    renderPlaceholder(currentView);
  }
}

function backupData() {
  const blob = new Blob(
    [JSON.stringify(appData, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "engineering-performance-backup.json";
  link.click();

  URL.revokeObjectURL(url);
}

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => {
    currentView = button.dataset.view;
    renderApp();
  });
});

document.getElementById("backupBtn").addEventListener("click", backupData);

renderDashboard();
