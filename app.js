
const STORAGE_KEY = "engineeringPerformanceTracker_v1";

const initialData = {
  cpars: [],
  trials: [],
  projects: [],
  savings: [],
  quality: []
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

function bindRecordEditors(module) {
  document.querySelectorAll("[data-edit-record]").forEach(button => {
    button.addEventListener("click", () => {
      const [key, index] = button.dataset.editRecord.split(":");
      if (key === module) showRecordEditor(key, Number(index));
    });
  });
}

function showRecordEditor(module, index) {
  const records = appData[module];
  const record = records && records[index];
  const area = document.getElementById("recordEditArea");
  if (!record || !area) return;

  const protectedKeys = ["createdAt", "updatedAt"];
  const fields = Object.entries(record).filter(([key]) => !protectedKeys.includes(key));
  const relationKeys = {
    trials: ["relatedCpar"],
    quality: ["relatedCpar"],
    projects: ["relatedTrial", "relatedCpar"],
    savings: ["relatedProject", "relatedTrial"]
  }[module] || [];
  relationKeys.forEach(key => {
    if (!fields.some(([field]) => field === key)) fields.push([key, ""]);
  });
  const controls = fields.map(([key, value]) => {
    const label = key.replace(/([A-Z])/g, " $1").replace(/^./, char => char.toUpperCase());
    const escaped = escapeHTML(value ?? "");
    const relationSources = {
      relatedCpar: (appData.cpars || []).map(item => [item.number, item.number + " - " + (item.product || "")]),
      relatedTrial: (appData.trials || []).map(item => [item.number, item.number + " - " + (item.title || "")]),
      relatedProject: (appData.projects || []).map(item => [item.number, item.number + " - " + (item.name || "")])
    };
    if (relationSources[key]) {
      const options = relationSources[key].map(([id, title]) =>
        `<option value="${escapeHTML(id)}" ${String(value || "") === String(id) ? "selected" : ""}>${escapeHTML(title)}</option>`
      ).join("");
      return `<label>${escapeHTML(label)}<select name="${escapeHTML(key)}"><option value="">Tidak terkait</option>${options}</select></label>`;
    }
    if (typeof value === "number") {
      return `<label>${escapeHTML(label)}<input type="number" name="${escapeHTML(key)}" value="${escaped}" step="any"></label>`;
    }
    if (/^(problem|rootCause|correctiveAction|preventiveAction|objective|description|before|after|result|notes|comparison|target)$/.test(key)) {
      return `<label>${escapeHTML(label)}<textarea name="${escapeHTML(key)}" rows="3">${escaped}</textarea></label>`;
    }
    return `<label>${escapeHTML(label)}<input type="${/date/i.test(key) ? "date" : "text"}" name="${escapeHTML(key)}" value="${escaped}" ${key === "number" ? "readonly" : ""}></label>`;
  }).join("");

  area.innerHTML = `
    <form class="panel cpar-form" id="recordEditForm">
      <h3>Edit Data — ${escapeHTML(module.toUpperCase())}</h3>
      <div class="form-grid">${controls}</div>
      <div class="form-actions">
        <button type="button" class="btn-cancel" id="cancelRecordEdit">Batal</button>
        <button type="submit" class="primary-btn">Simpan Perubahan</button>
      </div>
    </form>`;

  const form = document.getElementById("recordEditForm");
  document.getElementById("cancelRecordEdit").addEventListener("click", () => area.innerHTML = "");
  form.addEventListener("submit", event => {
    event.preventDefault();
    const updated = { ...record };
    for (const [key, value] of new FormData(form).entries()) {
      updated[key] = typeof record[key] === "number" ? Number(value) : value;
    }

    if (module === "quality") {
      if (!Number.isInteger(updated.production) || updated.production < 1 ||
          !Number.isInteger(updated.reject) || updated.reject < 0 ||
          updated.reject > updated.production) {
        alert("Periksa kembali Total Production dan Total Reject.");
        return;
      }
    }
    if (module === "savings" &&
        (!Number.isFinite(updated.baselineCost) || updated.baselineCost < 0 ||
         !Number.isFinite(updated.actualCost) || updated.actualCost < 0)) {
      alert("Biaya harus berupa angka nol atau lebih.");
      return;
    }
    if (module === "projects") {
      if (!Number.isInteger(updated.progress) || updated.progress < 0 || updated.progress > 100 ||
          updated.estimatedCost < 0 || updated.actualCost < 0) {
        alert("Progress harus 0–100% dan biaya tidak boleh negatif.");
        return;
      }
      if (updated.targetDate && updated.startDate && updated.targetDate < updated.startDate) {
        alert("Target selesai tidak boleh lebih awal dari tanggal mulai.");
        return;
      }
    }

    updated.updatedAt = new Date().toISOString();
    records[index] = updated;
    saveData();
    alert("Perubahan data berhasil disimpan.");
  });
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
  const cpars = appData.cpars || [];
  const trials = appData.trials || [];
  const quality = appData.quality || [];
  const savings = appData.savings || [];
  const projects = appData.projects || [];
  const money = value => new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(Number(value || 0));

  const openCpars = cpars.filter(item => item.status !== "Closed").length;
  const closedCpars = cpars.filter(item => item.status === "Closed").length;
  const successfulTrials = trials.filter(item => ["Successful", "Standardized"].includes(item.status)).length;
  const totalProduction = quality.reduce((sum, item) => sum + Number(item.production || 0), 0);
  const totalReject = quality.reduce((sum, item) => sum + Number(item.reject || 0), 0);
  const rejectRate = totalProduction ? totalReject / totalProduction * 100 : 0;
  const validatedSaving = savings.filter(item => item.status === "Validated")
    .reduce((sum, item) => sum + Number(item.baselineCost || 0) - Number(item.actualCost || 0), 0);
  const activeProjects = projects.filter(item => ["Planned", "In Progress"].includes(item.status)).length;
  const completedProjects = projects.filter(item => item.status === "Completed").length;
  const averageProgress = projects.length
    ? projects.reduce((sum, item) => sum + Number(item.progress || 0), 0) / projects.length : 0;

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const now = new Date();
  const monthlyQuality = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const records = quality.filter(item => String(item.date || "").slice(0, 7) === year + "-" + month);
    const production = records.reduce((sum, item) => sum + Number(item.production || 0), 0);
    const reject = records.reduce((sum, item) => sum + Number(item.reject || 0), 0);
    return { label: monthNames[date.getMonth()], production, reject, rate: production ? reject / production * 100 : 0 };
  });
  const maxRate = Math.max(1, ...monthlyQuality.map(item => item.rate));
  const monthRows = monthlyQuality.map(item => `
    <div class="analytics-row">
      <div class="analytics-label"><strong>${item.label}</strong><small>${item.reject.toLocaleString("id-ID")} reject / ${item.production.toLocaleString("id-ID")} produksi</small></div>
      <div class="analytics-track"><div class="analytics-fill" style="width:${Math.min(100, item.rate / maxRate * 100)}%"></div></div>
      <strong>${item.rate.toFixed(2)}%</strong>
    </div>`).join("");

  const statusItems = [
    ["Open", cpars.filter(item => item.status === "Open").length],
    ["On Progress", cpars.filter(item => item.status === "On Progress").length],
    ["Closed", closedCpars]
  ];
  const statusTotal = Math.max(1, cpars.length);
  const statusRows = statusItems.map(([label, count]) => `
    <div class="analytics-row">
      <div class="analytics-label"><strong>${label}</strong><small>${count} CPAR</small></div>
      <div class="analytics-track"><div class="analytics-fill" style="width:${count / statusTotal * 100}%"></div></div>
      <strong>${(count / statusTotal * 100).toFixed(0)}%</strong>
    </div>`).join("");

  const activities = [
    ...cpars.map(item => ({ ...item, type: "CPAR", date: item.date || item.createdAt })),
    ...trials.map(item => ({ ...item, type: "Trial", date: item.date || item.createdAt })),
    ...quality.map(item => ({ ...item, type: "Quality", date: item.date || item.createdAt })),
    ...savings.map(item => ({ ...item, type: "Cost Saving", date: item.date || item.createdAt })),
    ...projects.map(item => ({ ...item, type: "Project", date: item.startDate || item.createdAt }))
  ].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

  const recentRows = activities.slice(0, 6).map(item => `
    <div class="activity-item">
      <strong>${escapeHTML(item.number || item.title || item.name || item.product || item.type)}</strong>
      <small>${escapeHTML(item.type)} · ${escapeHTML(item.status || "Recorded")} · ${escapeHTML(item.date || "-")}</small>
    </div>`).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="welcome">
      <small>PERFORMANCE OVERVIEW</small>
      <h2>Engineering at a glance.</h2>
      <p>Ringkasan performa Process Engineering berdasarkan data aktual yang tersimpan.</p>
    </div>
    <div class="kpi-grid">
      <article class="kpi-card"><span>Total CPAR</span><strong>${cpars.length}</strong><small>${openCpars} perlu tindak lanjut · ${closedCpars} Closed</small></article>
      <article class="kpi-card"><span>Reject Rate</span><strong>${rejectRate.toFixed(2)}%</strong><small>${totalReject.toLocaleString("id-ID")} reject dari ${totalProduction.toLocaleString("id-ID")} produksi</small></article>
      <article class="kpi-card"><span>Successful Improvement</span><strong>${successfulTrials}</strong><small>Dari ${trials.length} aktivitas Trial</small></article>
      <article class="kpi-card"><span>Validated Cost Saving</span><strong>${money(validatedSaving)}</strong><small>${savings.filter(item => item.status === "Validated").length} record tervalidasi</small></article>
    </div>
    <div class="kpi-grid">
      <article class="kpi-card"><span>Engineering Projects</span><strong>${projects.length}</strong><small>${activeProjects} aktif · ${completedProjects} selesai</small></article>
      <article class="kpi-card"><span>Average Project Progress</span><strong>${averageProgress.toFixed(1)}%</strong><small>Rata-rata seluruh proyek</small></article>
      <article class="kpi-card"><span>Quality Records</span><strong>${quality.length}</strong><small>Catatan performa kualitas</small></article>
      <article class="kpi-card"><span>Production Volume</span><strong>${totalProduction.toLocaleString("id-ID")}</strong><small>Total unit tercatat</small></article>
    </div>
    <div class="analytics-grid">
      <div class="panel">
        <h3>Tren Reject Rate — 6 Bulan Terakhir</h3>
        <p>Reject rate dihitung dari total reject dibagi total produksi setiap bulan.</p>
        <div class="analytics-list">${monthRows}</div>
      </div>
      <div class="panel">
        <h3>Status CPAR</h3>
        <p>Distribusi seluruh CPAR yang tersimpan.</p>
        <div class="analytics-list">${statusRows}</div>
      </div>
    </div>
    <div class="analytics-grid">
      <div class="panel">
        <h3>Ringkasan Improvement & Project</h3>
        <div class="analytics-summary">
          <div><span>Trial Successful / Standardized</span><strong>${successfulTrials} / ${trials.length}</strong></div>
          <div><span>Project Completed</span><strong>${completedProjects} / ${projects.length}</strong></div>
          <div><span>Project Aktif</span><strong>${activeProjects}</strong></div>
          <div><span>Cost Saving Pending</span><strong>${savings.filter(item => item.status !== "Validated").length}</strong></div>
        </div>
      </div>
      <div class="panel">
        <h3>Aktivitas Terbaru</h3>
        <div>${recentRows || "Belum ada aktivitas tercatat."}</div>
      </div>
    </div>
    <p class="notice">Dashboard menghitung data dari browser/perangkat ini saja. Pastikan data sudah diinput dan backup dilakukan secara berkala.</p>
  `;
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
      <td><div class="form-actions"><button class="primary-btn" type="button" data-edit-record="cpars:${i}">Edit</button><button class="delete-btn" data-delete="${i}">Hapus</button></div></td>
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
    <div id="recordEditArea"></div>
  `;

  document.getElementById("newCparBtn").addEventListener("click", showCparForm);
  bindRecordEditors("cpars");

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


function renderAnnualReport(selectedYear = String(new Date().getFullYear())) {
  const year = String(selectedYear);
  const inYear = (item, ...dateFields) => {
    const date = dateFields.map(field => item[field]).find(value => value);
    return date ? String(date).slice(0, 4) === year : false;
  };

  const cpars = (appData.cpars || []).filter(item => inYear(item, "date"));
  const trials = (appData.trials || []).filter(item => inYear(item, "date"));
  const quality = (appData.quality || []).filter(item => inYear(item, "date"));
  const savings = (appData.savings || []).filter(item => inYear(item, "date"));
  const projects = (appData.projects || []).filter(item =>
    inYear(item, "startDate", "createdAt")
  );

  const closedCpars = cpars.filter(item => item.status === "Closed").length;
  const completedProjects = projects.filter(item => item.status === "Completed").length;
  const successfulTrials = trials.filter(item =>
    ["Successful", "Standardized"].includes(item.status)
  ).length;
  const totalProduction = quality.reduce((sum, item) => sum + Number(item.production || 0), 0);
  const totalReject = quality.reduce((sum, item) => sum + Number(item.reject || 0), 0);
  const rejectRate = totalProduction ? totalReject / totalProduction * 100 : 0;
  const validatedSaving = savings
    .filter(item => item.status === "Validated")
    .reduce((sum, item) => sum + Number(item.baselineCost || 0) - Number(item.actualCost || 0), 0);

  const money = value => new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(Number(value || 0));

  const monthly = Array.from({ length: 12 }, (_, index) => {
    const month = String(index + 1).padStart(2, "0");
    const count = items => items.filter(item => {
      const date = String(item.date || item.startDate || item.createdAt || "");
      return date.slice(0, 4) === year && date.slice(5, 7) === month;
    }).length;
    return { month, cpar: count(cpars), trials: count(trials), quality: count(quality), savings: count(savings), projects: count(projects) };
  });

  const areaCounts = {};
  [...trials, ...quality, ...savings, ...projects].forEach(item => {
    const area = item.area || "Tidak ditentukan";
    areaCounts[area] = (areaCounts[area] || 0) + 1;
  });
  const areaRows = Object.entries(areaCounts).sort((a, b) => b[1] - a[1]).map(([area, count]) =>
    `<tr><td>${escapeHTML(area)}</td><td>${count}</td></tr>`
  ).join("");

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const monthRows = monthly.map((item, index) => `
    <tr><td>${monthNames[index]}</td><td>${item.cpar}</td><td>${item.trials}</td><td>${item.quality}</td><td>${item.savings}</td><td>${item.projects}</td></tr>
  `).join("");

  const years = new Set([String(new Date().getFullYear())]);
  ["cpars", "trials", "quality", "savings", "projects"].forEach(key => {
    (appData[key] || []).forEach(item => {
      const date = item.date || item.startDate || item.createdAt;
      if (date) years.add(String(date).slice(0, 4));
    });
  });
  const yearOptions = [...years].sort((a, b) => b.localeCompare(a)).map(item =>
    `<option value="${escapeHTML(item)}" ${item === year ? "selected" : ""}>${escapeHTML(item)}</option>`
  ).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>ENGINEERING PERFORMANCE SUMMARY</small>
        <h2>Annual Report</h2>
        <p>Ringkasan aktivitas, kualitas, improvement, dan penghematan Engineering per tahun.</p>
      </div>
      <div class="form-actions">
        <label>Tahun Laporan
          <select id="reportYear">${yearOptions}</select>
        </label>
        <button class="primary-btn" id="exportAnnualReport">Export CSV</button>
      </div>
    </div>

    <div class="kpi-grid">
      <article class="kpi-card"><span>Total CPAR</span><strong>${cpars.length}</strong><small>${closedCpars} Closed</small></article>
      <article class="kpi-card"><span>Trial & Improvement</span><strong>${trials.length}</strong><small>${successfulTrials} Successful / Standardized</small></article>
      <article class="kpi-card"><span>Reject Rate</span><strong>${rejectRate.toFixed(2)}%</strong><small>${totalReject.toLocaleString("id-ID")} reject dari ${totalProduction.toLocaleString("id-ID")} produksi</small></article>
      <article class="kpi-card"><span>Validated Cost Saving</span><strong>${money(validatedSaving)}</strong><small>Hanya data tervalidasi</small></article>
    </div>

    <div class="kpi-grid">
      <article class="kpi-card"><span>Quality Records</span><strong>${quality.length}</strong><small>Catatan inspeksi / produksi</small></article>
      <article class="kpi-card"><span>Cost Saving Records</span><strong>${savings.length}</strong><small>Seluruh status validasi</small></article>
      <article class="kpi-card"><span>Engineering Projects</span><strong>${projects.length}</strong><small>${completedProjects} Completed</small></article>
      <article class="kpi-card"><span>Production Volume</span><strong>${totalProduction.toLocaleString("id-ID")}</strong><small>Total unit tercatat</small></article>
    </div>

    <div class="panel">
      <h3>Aktivitas Bulanan — ${escapeHTML(year)}</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>Bulan</th><th>CPAR</th><th>Trial</th><th>Quality</th><th>Saving</th><th>Project</th></tr></thead>
        <tbody>${monthRows}</tbody>
      </table></div>
    </div>

    <div class="panel">
      <h3>Aktivitas Berdasarkan Area</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>Area Proses</th><th>Total Aktivitas</th></tr></thead>
        <tbody>${areaRows || '<tr><td colspan="2">Belum ada data area pada tahun ini.</td></tr>'}</tbody>
      </table></div>
    </div>
    <p class="notice">Laporan ini dihitung dari data yang tersimpan di browser/perangkat ini. Data yang belum diinput tidak akan masuk ke laporan. Project dikelompokkan berdasarkan tanggal mulai (atau tanggal dibuat jika tanggal mulai tidak tersedia).</p>
  `;

  document.getElementById("reportYear").addEventListener("change", event => {
    renderAnnualReport(event.target.value);
  });
  document.getElementById("exportAnnualReport").addEventListener("click", () => {
    const headers = ["Bulan", "CPAR", "Trial", "Quality", "Cost Saving", "Project"];
    const csvRows = [headers, ...monthly.map((item, index) => [
      monthNames[index], item.cpar, item.trials, item.quality, item.savings, item.projects
    ])];
    csvRows.push([]);
    csvRows.push(["Ringkasan", "Nilai"]);
    csvRows.push(["Tahun", year], ["Total CPAR", cpars.length], ["CPAR Closed", closedCpars],
      ["Total Trial", trials.length], ["Trial Successful/Standardized", successfulTrials],
      ["Total Produksi", totalProduction], ["Total Reject", totalReject],
      ["Reject Rate (%)", rejectRate.toFixed(2)], ["Validated Saving (IDR)", validatedSaving],
      ["Total Project", projects.length], ["Project Completed", completedProjects]);
    const csv = "\uFEFF" + csvRows.map(row => row.map(value =>
      '"' + String(value ?? "").replace(/"/g, '""') + '"'
    ).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "engineering-annual-report-" + year + ".csv";
    link.click();
    URL.revokeObjectURL(url);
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
    renderDashboard();
  } else if (currentView === "cpar") {
    renderCpar();
  } else if (currentView === "trials") {
    renderTrials();
  } else if (currentView === "quality") {
    renderQuality();
  } else if (currentView === "savings") {
    renderSavings();
  } else if (currentView === "projects") {
    renderProjects();
  } else if (currentView === "reports") {
    renderAnnualReport();
  } else {
    renderPlaceholder(currentView);
  }
}

function downloadBackup(data, filename = "engineering-performance-backup.json") {
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function backupData() {
  downloadBackup(appData);
}

async function restoreData(file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    alert("File backup terlalu besar. Maksimal ukuran file adalah 10 MB.");
    return;
  }

  const requiredKeys = ["cpars", "trials", "projects", "savings", "quality"];
  let restoredData;

  try {
    restoredData = JSON.parse(await file.text());
  } catch {
    alert("File tidak dapat dibaca atau format JSON tidak valid. Data saat ini tetap aman.");
    return;
  }

  if (!restoredData || typeof restoredData !== "object" || Array.isArray(restoredData) ||
      !requiredKeys.every(key => Array.isArray(restoredData[key]))) {
    alert("Struktur file backup tidak sesuai. Pastikan file berasal dari Engineering Performance Tracker. Data saat ini tidak berubah.");
    return;
  }

  if (!confirm("Restore akan MENGGANTI seluruh data Engineering Performance di browser ini dengan isi file backup. Sebelum mengganti, sistem akan mengunduh backup otomatis dari data saat ini. Lanjutkan?")) {
    return;
  }

  const safetyName = "engineering-performance-before-restore-" +
    new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  downloadBackup(appData, safetyName);

  const previousData = appData;
  appData = Object.fromEntries(requiredKeys.map(key => [key, restoredData[key]]));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch {
    appData = previousData;
    alert("Restore gagal karena kapasitas penyimpanan browser tidak mencukupi. Data lama tetap dipertahankan.");
    return;
  }

  alert("Restore berhasil. Data dari file backup sudah dimuat pada browser ini.");
  renderApp();
}

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => {
    currentView = button.dataset.view;
    renderApp();
  });
});

document.getElementById("backupBtn").addEventListener("click", backupData);

const restoreBtn = document.getElementById("restoreBtn");
const restoreFileInput = document.getElementById("restoreFileInput");

restoreBtn.addEventListener("click", () => restoreFileInput.click());
restoreFileInput.addEventListener("change", async event => {
  const file = event.target.files[0];
  await restoreData(file);
  event.target.value = "";
});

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
      <td>${escapeHTML(x.relatedCpar || "-")}</td>
      <td><div class="form-actions"><button class="primary-btn" type="button" data-edit-record="trials:${i}">Edit</button><button class="delete-btn" data-trial-delete="${i}">Hapus</button></div></td>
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
              <th>CPAR Terkait</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="8">Belum ada data trial.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div id="trialFormArea"></div>
    <div id="recordEditArea"></div>
  `;

  document.getElementById("newTrialBtn")
    .addEventListener("click", showTrialForm);
  bindRecordEditors("trials");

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
            <option>Fettling</option>
            <option>Finishing</option>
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


function renderQuality() {
  const records = appData.quality || [];
  const totalProduction = records.reduce((sum, item) => sum + Number(item.production || 0), 0);
  const totalReject = records.reduce((sum, item) => sum + Number(item.reject || 0), 0);
  const totalRate = totalProduction > 0 ? (totalReject / totalProduction) * 100 : 0;

  const rows = records.map((item, index) => {
    const production = Number(item.production || 0);
    const reject = Number(item.reject || 0);
    const rate = production > 0 ? (reject / production) * 100 : 0;
    return `
      <tr>
        <td>${escapeHTML(item.date)}</td>
        <td>${escapeHTML(item.area)}</td>
        <td>${escapeHTML(item.product)}</td>
        <td>${escapeHTML(item.partNumber || "-")}</td>
        <td>${production.toLocaleString("id-ID")}</td>
        <td>${reject.toLocaleString("id-ID")}</td>
        <td>${rate.toFixed(2)}%</td>
        <td>${escapeHTML(item.defect || "-")}</td>
        <td>${escapeHTML(item.relatedCpar || "-")}</td>
        <td><div class="form-actions"><button class="primary-btn" type="button" data-edit-record="quality:${index}">Edit</button><button class="delete-btn" data-quality-delete="${index}">Hapus</button></div></td>
      </tr>
    `;
  }).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>QUALITY DATA & ANALYSIS</small>
        <h2>Quality Performance</h2>
        <p>Catat hasil produksi dan reject untuk memantau performa kualitas setiap proses.</p>
      </div>
      <button class="primary-btn" id="newQualityBtn">＋ Input Quality Data</button>
    </div>

    <div class="kpi-grid">
      <article class="kpi-card">
        <span>Total Production</span>
        <strong>${totalProduction.toLocaleString("id-ID")}</strong>
        <small>Akumulasi seluruh data</small>
      </article>
      <article class="kpi-card">
        <span>Total Reject</span>
        <strong>${totalReject.toLocaleString("id-ID")}</strong>
        <small>Akumulasi jumlah reject</small>
      </article>
      <article class="kpi-card">
        <span>Reject Rate</span>
        <strong>${totalRate.toFixed(2)}%</strong>
        <small>Reject ÷ production × 100%</small>
      </article>
      <article class="kpi-card">
        <span>Data Records</span>
        <strong>${records.length}</strong>
        <small>Jumlah catatan produksi</small>
      </article>
    </div>

    <div class="panel">
      <h3>Rumus Perhitungan</h3>
      <p>Reject Rate (%) = Total Reject ÷ Total Production × 100%. Perhitungan total menggunakan akumulasi kuantitas, bukan rata-rata persentase tiap baris.</p>
    </div>

    <div class="panel">
      <h3>Quality Records (${records.length})</h3>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Tanggal</th><th>Area</th><th>Produk</th><th>Part Number</th>
            <th>Production</th><th>Reject</th><th>Reject Rate</th><th>Defect</th><th>CPAR Terkait</th><th>Aksi</th>
          </tr></thead>
          <tbody>${rows || '<tr><td colspan="10">Belum ada data quality. Klik Input Quality Data untuk mulai mencatat.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div id="qualityFormArea"></div>
    <div id="recordEditArea"></div>
  `;

  document.getElementById("newQualityBtn").addEventListener("click", showQualityForm);
  bindRecordEditors("quality");
  document.querySelectorAll("[data-quality-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (confirm("Hapus catatan quality ini?")) {
        appData.quality.splice(Number(button.dataset.qualityDelete), 1);
        saveData();
      }
    });
  });
}

function showQualityForm() {
  const area = document.getElementById("qualityFormArea");
  area.innerHTML = `
    <form class="panel cpar-form" id="qualityForm">
      <h3>Input Quality Performance</h3>
      <div class="form-grid">
        <label>Tanggal
          <input type="date" name="date" required>
        </label>
        <label>Area Proses
          <select name="area" required>
            <option value="">Pilih Area</option>
            <option>Molding / Sand</option>
            <option>Melting</option>
            <option>Fettling</option>
            <option>Finishing</option>
            <option>Heat Treatment</option>
            <option>Machining</option>
            <option>Quality Control</option>
            <option>Other</option>
          </select>
        </label>
        <label>Nama Produk
          <input name="product" required>
        </label>
        <label>Part Number
          <input name="partNumber">
        </label>
        <label>Total Production (pcs)
          <input type="number" name="production" min="1" step="1" required>
        </label>
        <label>Total Reject (pcs)
          <input type="number" name="reject" min="0" step="1" required>
        </label>
        <label>Jenis Defect
          <input name="defect" placeholder="Contoh: Blow Hole, Shrinkage, Crack">
        </label>
        <label>PIC
          <input name="pic">
        </label>
      </div>
      <label>Catatan
        <textarea name="notes" rows="3" placeholder="Keterangan tambahan (opsional)"></textarea>
      </label>
      <label>CPAR Terkait (Opsional)
        <select name="relatedCpar">
          <option value="">Tidak terkait CPAR</option>
          ${(appData.cpars || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.product || "")}</option>`).join("")}
        </select>
      </label>
      <label>CPAR Terkait (Opsional)
        <select name="relatedCpar">
          <option value="">Tidak terkait CPAR</option>
          ${(appData.cpars || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.product || "")}</option>`).join("")}
        </select>
      </label>
      <div class="form-actions">
        <button type="button" class="btn-cancel" id="cancelQuality">Batal</button>
        <button type="submit" class="primary-btn">Simpan Data</button>
      </div>
    </form>
  `;

  const form = document.getElementById("qualityForm");
  form.elements.date.value = new Date().toISOString().slice(0, 10);
  document.getElementById("cancelQuality").addEventListener("click", () => {
    area.innerHTML = "";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const production = Number(data.production);
    const reject = Number(data.reject);
    if (!Number.isInteger(production) || production < 1) {
      alert("Total production harus berupa bilangan bulat minimal 1.");
      return;
    }
    if (!Number.isInteger(reject) || reject < 0 || reject > production) {
      alert("Jumlah reject harus bilangan bulat dan tidak boleh melebihi total production.");
      return;
    }

    if (!Array.isArray(appData.quality)) appData.quality = [];
    appData.quality.push({
      ...data,
      production,
      reject,
      createdAt: new Date().toISOString()
    });
    saveData();
    alert("Data Quality Performance berhasil disimpan!");
  });
}



function renderProjects() {
  const projects = appData.projects || [];
  const today = new Date().toISOString().slice(0, 10);
  const active = projects.filter(item => ["In Progress", "Planned"].includes(item.status));
  const completed = projects.filter(item => item.status === "Completed");
  const overdue = projects.filter(item =>
    item.targetDate && item.targetDate < today &&
    !["Completed", "Cancelled"].includes(item.status)
  );

  const rows = projects.map((item, index) => {
    const isOverdue = item.targetDate && item.targetDate < today &&
      !["Completed", "Cancelled"].includes(item.status);
    const statusClass = item.status === "Completed" ? "closed" :
      (item.status === "Cancelled" ? "closed" : "open");
    const cost = value => new Intl.NumberFormat("id-ID", {
      style: "currency", currency: "IDR", maximumFractionDigits: 0
    }).format(Number(value || 0));
    return `
      <tr>
        <td>${escapeHTML(item.number)}</td>
        <td>${escapeHTML(item.name)}</td>
        <td>${escapeHTML(item.area)}</td>
        <td>${escapeHTML(item.pic)}</td>
        <td>${escapeHTML(item.targetDate)}</td>
        <td>${Number(item.progress || 0)}%</td>
        <td><span class="status ${statusClass}">${escapeHTML(item.status)}</span>${isOverdue ? '<small style="display:block;color:#f59e0b">Terlambat</small>' : ''}</td>
        <td>${cost(item.actualCost)}</td>
        <td>${escapeHTML(item.relatedTrial || "-")} / ${escapeHTML(item.relatedCpar || "-")}</td>
        <td><div class="form-actions"><button class="primary-btn" type="button" data-edit-record="projects:${index}">Edit</button><button class="delete-btn" data-project-delete="${index}">Hapus</button></div></td>
      </tr>
    `;
  }).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>ENGINEERING PROJECT MANAGEMENT</small>
        <h2>Engineering Project</h2>
        <p>Pantau proyek improvement dari perencanaan, pelaksanaan, hingga hasil implementasi.</p>
      </div>
      <button class="primary-btn" id="newProjectBtn">＋ Tambah Project</button>
    </div>

    <div class="kpi-grid">
      <article class="kpi-card">
        <span>Total Project</span>
        <strong>${projects.length}</strong>
        <small>Seluruh proyek tercatat</small>
      </article>
      <article class="kpi-card">
        <span>Active Project</span>
        <strong>${active.length}</strong>
        <small>Planned dan In Progress</small>
      </article>
      <article class="kpi-card">
        <span>Completed</span>
        <strong>${completed.length}</strong>
        <small>Sudah selesai diimplementasikan</small>
      </article>
      <article class="kpi-card">
        <span>Overdue</span>
        <strong>${overdue.length}</strong>
        <small>Melewati target penyelesaian</small>
      </article>
    </div>

    <div class="panel">
      <h3>Project Records (${projects.length})</h3>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Project ID</th><th>Nama Project</th><th>Area</th><th>PIC</th>
            <th>Target Selesai</th><th>Progress</th><th>Status</th><th>Actual Cost</th><th>Trial / CPAR</th><th>Aksi</th>
          </tr></thead>
          <tbody>${rows || '<tr><td colspan="10">Belum ada project. Klik Tambah Project untuk mulai mencatat.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div id="projectFormArea"></div>
    <div id="recordEditArea"></div>
  `;

  document.getElementById("newProjectBtn").addEventListener("click", showProjectForm);
  bindRecordEditors("projects");
  document.querySelectorAll("[data-project-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (confirm("Hapus data project ini?")) {
        appData.projects.splice(Number(button.dataset.projectDelete), 1);
        saveData();
      }
    });
  });
}

function showProjectForm() {
  const area = document.getElementById("projectFormArea");
  const year = new Date().getFullYear();
  const count = (appData.projects || []).filter(item =>
    item.number?.startsWith("PROJ-" + year)
  ).length + 1;
  const projectNumber = "PROJ-" + year + "-" + String(count).padStart(3, "0");

  area.innerHTML = `
    <form class="panel cpar-form" id="projectForm">
      <h3>Tambah Engineering Project</h3>
      <div class="form-grid">
        <label>Project ID
          <input value="${projectNumber}" disabled>
        </label>
        <label>Nama Project
          <input name="name" required placeholder="Contoh: Gating System Optimization">
        </label>
        <label>Area Proses
          <select name="area" required>
            <option value="">Pilih Area</option>
            <option>Molding / Sand</option>
            <option>Melting</option>
            <option>Fettling</option>
            <option>Finishing</option>
            <option>Heat Treatment</option>
            <option>Machining</option>
            <option>Quality Control</option>
            <option>Other</option>
          </select>
        </label>
        <label>PIC / Penanggung Jawab
          <input name="pic" required>
        </label>
        <label>Tanggal Mulai
          <input type="date" name="startDate" required>
        </label>
        <label>Target Selesai
          <input type="date" name="targetDate" required>
        </label>
        <label>Trial Terkait (Opsional)
          <select name="relatedTrial">
            <option value="">Tidak terkait Trial</option>
            ${(appData.trials || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.title || "")}</option>`).join("")}
          </select>
        </label>
        <label>CPAR Terkait (Opsional)
          <select name="relatedCpar">
            <option value="">Tidak terkait CPAR</option>
            ${(appData.cpars || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.product || "")}</option>`).join("")}
          </select>
        </label>
        <label>Trial Terkait (Opsional)
          <select name="relatedTrial">
            <option value="">Tidak terkait Trial</option>
            ${(appData.trials || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.title || "")}</option>`).join("")}
          </select>
        </label>
        <label>CPAR Terkait (Opsional)
          <select name="relatedCpar">
            <option value="">Tidak terkait CPAR</option>
            ${(appData.cpars || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.product || "")}</option>`).join("")}
          </select>
        </label>
        <label>Progress (%)
          <input type="number" name="progress" min="0" max="100" step="1" value="0" required>
        </label>
        <label>Status Implementasi
          <select name="status" required>
            <option>Planned</option>
            <option>In Progress</option>
            <option>On Hold</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>
        </label>
        <label>Estimasi Biaya (Rp)
          <input type="number" name="estimatedCost" min="0" step="1" value="0">
        </label>
        <label>Biaya Aktual (Rp)
          <input type="number" name="actualCost" min="0" step="1" value="0">
        </label>
      </div>
      <label>Target / Tujuan Project
        <textarea name="target" rows="3" required placeholder="Jelaskan target teknis atau target improvement yang ingin dicapai"></textarea>
      </label>
      <label>Ruang Lingkup / Deskripsi
        <textarea name="description" rows="3" placeholder="Jelaskan rencana dan aktivitas utama project"></textarea>
      </label>
      <label>Hasil Implementasi
        <textarea name="result" rows="3" placeholder="Isi hasil aktual setelah project berjalan atau selesai"></textarea>
      </label>
      <div class="form-actions">
        <button type="button" class="btn-cancel" id="cancelProject">Batal</button>
        <button type="submit" class="primary-btn">Simpan Project</button>
      </div>
    </form>
  `;

  const form = document.getElementById("projectForm");
  form.elements.startDate.value = new Date().toISOString().slice(0, 10);
  document.getElementById("cancelProject").addEventListener("click", () => {
    area.innerHTML = "";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const progress = Number(data.progress);
    const estimatedCost = Number(data.estimatedCost || 0);
    const actualCost = Number(data.actualCost || 0);

    if (!data.name.trim() || !data.pic.trim() || !data.target.trim()) {
      alert("Nama project, PIC, dan target wajib diisi.");
      return;
    }
    if (data.targetDate < data.startDate) {
      alert("Target selesai tidak boleh lebih awal dari tanggal mulai.");
      return;
    }
    if (!Number.isInteger(progress) || progress < 0 || progress > 100 ||
        !Number.isFinite(estimatedCost) || estimatedCost < 0 ||
        !Number.isFinite(actualCost) || actualCost < 0) {
      alert("Progress harus 0–100% dan biaya harus berupa angka nol atau lebih.");
      return;
    }
    if (data.status === "Completed" && progress !== 100) {
      if (!confirm("Status Completed biasanya berarti progress 100%. Simpan tetap dengan progress ini?")) return;
    }

    appData.projects.push({
      ...data,
      number: projectNumber,
      progress,
      estimatedCost,
      actualCost,
      createdAt: new Date().toISOString()
    });
    saveData();
    alert("Engineering Project berhasil disimpan!");
  });
}

function renderSavings() {
  const records = appData.savings || [];
  const validated = records.filter(item => item.status === "Validated");
  const totalSaving = validated.reduce((sum, item) => sum + (Number(item.baselineCost || 0) - Number(item.actualCost || 0)), 0);
  const pending = records.filter(item => item.status !== "Validated").length;

  const money = value => new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(Number(value || 0));

  const rows = records.map((item, index) => {
    const saving = Number(item.baselineCost || 0) - Number(item.actualCost || 0);
    return `
      <tr>
        <td>${escapeHTML(item.date)}</td>
        <td>${escapeHTML(item.area)}</td>
        <td>${escapeHTML(item.category)}</td>
        <td>${escapeHTML(item.description)}</td>
        <td>${money(item.baselineCost)}</td>
        <td>${money(item.actualCost)}</td>
        <td>${money(saving)}</td>
        <td><span class="status ${item.status === "Validated" ? "closed" : "open"}">${escapeHTML(item.status)}</span></td>
        <td>${escapeHTML(item.relatedProject || "-")} / ${escapeHTML(item.relatedTrial || "-")}</td>
        <td><div class="form-actions"><button class="primary-btn" type="button" data-edit-record="savings:${index}">Edit</button><button class="delete-btn" data-saving-delete="${index}">Hapus</button></div></td>
      </tr>
    `;
  }).join("");

  document.getElementById("viewContainer").innerHTML = `
    <div class="module-heading">
      <div>
        <small>ENGINEERING COST IMPROVEMENT</small>
        <h2>Cost Saving</h2>
        <p>Catat penghematan biaya berdasarkan perbandingan biaya sebelum dan sesudah improvement.</p>
      </div>
      <button class="primary-btn" id="newSavingBtn">＋ Input Cost Saving</button>
    </div>

    <div class="kpi-grid">
      <article class="kpi-card">
        <span>Validated Saving</span>
        <strong>${money(totalSaving)}</strong>
        <small>Akumulasi data tervalidasi</small>
      </article>
      <article class="kpi-card">
        <span>Total Records</span>
        <strong>${records.length}</strong>
        <small>Seluruh catatan saving</small>
      </article>
      <article class="kpi-card">
        <span>Pending Validation</span>
        <strong>${pending}</strong>
        <small>Belum divalidasi</small>
      </article>
      <article class="kpi-card">
        <span>Validated Records</span>
        <strong>${validated.length}</strong>
        <small>Sudah diperiksa</small>
      </article>
    </div>

    <div class="panel">
      <h3>Metode Perhitungan</h3>
      <p>Cost Saving = Baseline Cost − Actual Cost. Masukkan kedua biaya untuk periode dan volume produksi yang setara. Hanya data berstatus Validated yang masuk ke KPI Validated Saving. Nilai negatif berarti biaya meningkat, bukan penghematan.</p>
    </div>

    <div class="panel">
      <h3>Cost Saving Records (${records.length})</h3>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Tanggal</th><th>Area</th><th>Kategori</th><th>Improvement</th>
            <th>Baseline Cost</th><th>Actual Cost</th><th>Saving</th><th>Status</th><th>Project / Trial</th><th>Aksi</th>
          </tr></thead>
          <tbody>${rows || '<tr><td colspan="10">Belum ada data cost saving.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div id="savingFormArea"></div>
    <div id="recordEditArea"></div>
  `;

  document.getElementById("newSavingBtn").addEventListener("click", showSavingForm);
  bindRecordEditors("savings");
  document.querySelectorAll("[data-saving-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (confirm("Hapus catatan cost saving ini?")) {
        appData.savings.splice(Number(button.dataset.savingDelete), 1);
        saveData();
      }
    });
  });
}

function showSavingForm() {
  const area = document.getElementById("savingFormArea");
  area.innerHTML = `
    <form class="panel cpar-form" id="savingForm">
      <h3>Input Cost Saving</h3>
      <div class="form-grid">
        <label>Tanggal
          <input type="date" name="date" required>
        </label>
        <label>Area Proses
          <select name="area" required>
            <option value="">Pilih Area</option>
            <option>Molding / Sand</option>
            <option>Melting</option>
            <option>Fettling</option>
            <option>Finishing</option>
            <option>Heat Treatment</option>
            <option>Machining</option>
            <option>Quality Control</option>
            <option>Other</option>
          </select>
        </label>
        <label>Kategori Saving
          <select name="category" required>
            <option value="">Pilih Kategori</option>
            <option>Material</option>
            <option>Reject / Rework</option>
            <option>Labor</option>
            <option>Energy</option>
            <option>Consumable</option>
            <option>Process Improvement</option>
            <option>Other</option>
          </select>
        </label>
        <label>Status Validasi
          <select name="status" required>
            <option value="Pending Validation">Pending Validation</option>
            <option value="Validated">Validated</option>
          </select>
        </label>
        <label>Baseline Cost (Rp)
          <input type="number" name="baselineCost" min="0" step="1" required>
        </label>
        <label>Actual Cost (Rp)
          <input type="number" name="actualCost" min="0" step="1" required>
        </label>
      </div>
      <label>Deskripsi Improvement
        <textarea name="description" rows="3" required placeholder="Jelaskan perubahan proses atau sumber penghematan"></textarea>
      </label>
      <label>Periode dan Volume Pembanding
        <textarea name="comparison" rows="2" required placeholder="Contoh: produksi 1.000 pcs, periode Januari 2026"></textarea>
      </label>
      <label>Catatan / Bukti Validasi
        <textarea name="notes" rows="2" placeholder="Nomor dokumen, hasil verifikasi, atau catatan tambahan"></textarea>
      </label>
      <div class="form-grid">
        <label>Project Terkait (Opsional)
          <select name="relatedProject">
            <option value="">Tidak terkait Project</option>
            ${(appData.projects || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.name || "")}</option>`).join("")}
          </select>
        </label>
        <label>Trial Terkait (Opsional)
          <select name="relatedTrial">
            <option value="">Tidak terkait Trial</option>
            ${(appData.trials || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.title || "")}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="form-grid">
        <label>Project Terkait (Opsional)
          <select name="relatedProject">
            <option value="">Tidak terkait Project</option>
            ${(appData.projects || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.name || "")}</option>`).join("")}
          </select>
        </label>
        <label>Trial Terkait (Opsional)
          <select name="relatedTrial">
            <option value="">Tidak terkait Trial</option>
            ${(appData.trials || []).map(item => `<option value="${escapeHTML(item.number)}">${escapeHTML(item.number)} - ${escapeHTML(item.title || "")}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="form-actions">
        <button type="button" class="btn-cancel" id="cancelSaving">Batal</button>
        <button type="submit" class="primary-btn">Simpan Data</button>
      </div>
    </form>
  `;

  const form = document.getElementById("savingForm");
  form.elements.date.value = new Date().toISOString().slice(0, 10);
  document.getElementById("cancelSaving").addEventListener("click", () => {
    area.innerHTML = "";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const baselineCost = Number(data.baselineCost);
    const actualCost = Number(data.actualCost);
    if (!Number.isFinite(baselineCost) || !Number.isFinite(actualCost) || baselineCost < 0 || actualCost < 0) {
      alert("Biaya harus berupa angka nol atau lebih.");
      return;
    }
    appData.savings.push({
      ...data,
      baselineCost,
      actualCost,
      createdAt: new Date().toISOString()
    });
    saveData();
    alert("Data Cost Saving berhasil disimpan!");
  });
}
