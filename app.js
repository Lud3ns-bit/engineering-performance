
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
  } else if (currentView === "trials") {
    renderTrials();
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

function renderTrials() {
  const rows = appData.trials.map((x, i) => `
    <tr>
      <td>${escapeHTML(x.number)}</td>
      <td>${escapeHTML(x.date)}</td>
      <td>${escapeHTML(x.area)}</td>
      <td>${escapeHTML(x.title)}</td>
      <td>${escapeHTML(x.pic)}</td>
      <td>${escapeHTML(x.status)}</td>
      <td>
        <button class="delete-btn" data-trial-delete="${i}">
          Hapus
        </button>
      </td>
    </tr>
  `).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>PROCESS IMPROVEMENT MANAGEMENT</small>
        <h2>Trial & Improvement</h2>
        <p>Dokumentasi percobaan dan peningkatan proses produksi.</p>
      </div>
      <button class="primary-btn" id="newTrialBtn">
        ＋ Tambah Trial
      </button>
    </div>

    <div class="panel">
      <h3>Daftar Trial (${appData.trials.length})</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Trial ID</th>
              <th>Tanggal</th>
              <th>Area</th>
              <th>Improvement</th>
              <th>PIC</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="7">Belum ada data trial.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div id="trialFormArea"></div>
  `;

  document.getElementById("newTrialBtn")
    .addEventListener("click", showTrialForm);

  document.querySelectorAll("[data-trial-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (confirm("Hapus data trial ini?")) {
        appData.trials.splice(
          Number(button.dataset.trialDelete), 1
        );
        saveData();
      }
    });
  });
}

function showTrialForm() {
  const area = document.getElementById("trialFormArea");

  const year = new Date().getFullYear();
  const count = appData.trials.filter(x =>
    x.number?.startsWith("TRIAL-" + year)
  ).length + 1;

  const trialNumber =
    "TRIAL-" + year + "-" + String(count).padStart(3, "0");

  area.innerHTML = `
    <form class="panel cpar-form" id="trialForm">
      <h3>Tambah Trial & Improvement</h3>

      <div class="form-grid">
        <label>Trial ID
          <input value="${trialNumber}" disabled>
        </label>

        <label>Tanggal Trial
          <input type="date" name="date" required>
        </label>

        <label>Area Proses
          <select name="area" required>
            <option value="">Pilih Area</option>
            <option>Molding / Sand</option>
            <option>Melting</option>
            <option>Pouring</option>
            <option>Heat Treatment</option>
            <option>Machining</option>
            <option>Quality Control</option>
            <option>Other</option>
          </select>
        </label>

        <label>Judul Improvement
          <input name="title" required>
        </label>

        <label>PIC
          <input name="pic">
        </label>

        <label>Status Trial
          <select name="status">
            <option>Planned</option>
            <option>On Trial</option>
            <option>Successful</option>
            <option>Failed</option>
            <option>Monitoring</option>
            <option>Standardized</option>
          </select>
        </label>
      </div>

      <label>Permasalahan
        <textarea name="problem" rows="3"></textarea>
      </label>

      <label>Tujuan Improvement
        <textarea name="objective" rows="3"></textarea>
      </label>

      <label>Deskripsi Percobaan
        <textarea name="description" rows="3"></textarea>
      </label>

      <div class="form-grid">
        <label>Before Trial
          <textarea name="before" rows="4"></textarea>
        </label>

        <label>After Trial
          <textarea name="after" rows="4"></textarea>
        </label>
      </div>

      <label>Hasil dan Kesimpulan
        <textarea name="result" rows="4"></textarea>
      </label>

      <label>CPAR Terkait (Opsional)
        <select name="relatedCpar">
          <option value="">Tidak terkait CPAR</option>
          ${appData.cpars.map(x =>
            `<option value="${escapeHTML(x.number)}">${escapeHTML(x.number)} - ${escapeHTML(x.product)}</option>`
          ).join("")}
        </select>
      </label>

      <div class="form-actions">
        <button type="button" class="btn-cancel" id="cancelTrial">
          Batal
        </button>
        <button type="submit" class="primary-btn">
          Simpan Trial
        </button>
      </div>
    </form>
  `;

  const form = document.getElementById("trialForm");
  form.elements.date.value = new Date().toISOString().slice(0, 10);

  document.getElementById("cancelTrial").addEventListener("click", () => {
    area.innerHTML = "";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();

    const data = Object.fromEntries(
      new FormData(form).entries()
    );

    appData.trials.push({
      ...data,
      number: trialNumber,
      createdAt: new Date().toISOString()
    });

    saveData();
    alert("Trial berhasil disimpan!");
  });
}
