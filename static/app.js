/* ───────────────────────────────────────────
   ProPro  |  app.js   – Frontend logic
   ─────────────────────────────────────────── */

const API_BASE = "";   // same origin

// ── DOM refs ──
const uploadZone   = document.getElementById("uploadZone");
const fileInput    = document.getElementById("fileInput");
const browseBtn    = document.getElementById("browseBtn");
const filePreview  = document.getElementById("filePreview");
const fileIcon     = document.getElementById("fileIcon");
const fileName     = document.getElementById("fileName");
const fileSize     = document.getElementById("fileSize");
const clearBtn     = document.getElementById("clearBtn");
const analyseBtn   = document.getElementById("analyseBtn");
const statusCard   = document.getElementById("statusCard");
const progressBar  = document.getElementById("progressBar");
const statusLabel  = document.getElementById("statusLabel");
const statusSub    = document.getElementById("statusSub");
const resultCard   = document.getElementById("resultCard");
const verdictWrap  = document.getElementById("verdictWrap");
const verdictIcon  = document.getElementById("verdictIcon");
const verdictLabel = document.getElementById("verdictLabel");
const verdictScore = document.getElementById("verdictScore");
const scoreFill    = document.getElementById("scoreFill");
const scoreThumb   = document.getElementById("scoreThumb");
const scorePct     = document.getElementById("scorePct");
const modelsGrid   = document.getElementById("modelsGrid");
const reanalyseBtn = document.getElementById("reanalyseBtn");

let currentFile = null;

// ── Particles ──
(function spawnParticles() {
  const container = document.getElementById("bgParticles");
  const colors = ["#7c6af7", "#38c5f5", "#3ddba7", "#f45272", "#f9a24b"];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement("div");
    p.className = "particle";
    const size = 3 + Math.random() * 6;
    p.style.cssText = `
      width: ${size}px; height: ${size}px;
      left: ${Math.random() * 100}%;
      background: ${colors[Math.floor(Math.random() * colors.length)]};
      --dur: ${10 + Math.random() * 14}s;
      --delay: ${-Math.random() * 14}s;
    `;
    container.appendChild(p);
  }
})();

// ── File helpers ──
function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function iconForType(name) {
  const ext = name.split(".").pop().toLowerCase();
  if (["mp4","mov"].includes(ext)) return "🎬";
  if (["jpg","jpeg","png","gif","webp"].includes(ext)) return "🖼️";
  if (["mp3","wav","flac","m4a","aac","ogg","alac"].includes(ext)) return "🎵";
  if (ext === "txt") return "📄";
  return "📁";
}

function showFilePreview(file) {
  currentFile = file;
  fileIcon.textContent = iconForType(file.name);
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  uploadZone.classList.add("hidden");
  filePreview.classList.remove("hidden");
}

function resetToUpload() {
  currentFile = null;
  fileInput.value = "";
  filePreview.classList.add("hidden");
  statusCard.classList.add("hidden");
  resultCard.classList.add("hidden");
  uploadZone.classList.remove("hidden");
  progressBar.style.width = "0%";
  verdictWrap.className = "verdict-wrap";
  modelsGrid.innerHTML = "";
}

// ── Drag & Drop ──
uploadZone.addEventListener("dragover", e => {
  e.preventDefault();
  uploadZone.classList.add("drag-over");
});
uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove("drag-over"));
uploadZone.addEventListener("drop", e => {
  e.preventDefault();
  uploadZone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) showFilePreview(file);
});
uploadZone.addEventListener("click", (e) => {
  if (e.target !== browseBtn) fileInput.click();
});
browseBtn.addEventListener("click", e => { e.stopPropagation(); fileInput.click(); });
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) showFilePreview(fileInput.files[0]);
});
clearBtn.addEventListener("click", resetToUpload);
reanalyseBtn.addEventListener("click", resetToUpload);

// ── Status helpers ──
function setStatus(label, sub, pct) {
  statusLabel.textContent = label;
  statusSub.textContent = sub;
  progressBar.style.width = pct + "%";
}

// ── Render verdict ──
function renderResult(result) {
  statusCard.classList.add("hidden");
  resultCard.classList.remove("hidden");

  const score  = result.score ?? 0;
  const status = (result.status || "UNKNOWN").toUpperCase();

  // Verdict
  let cls = "verdict--uncertain";
  let icon = "⚠️";
  let label = "Uncertain";
  if (status.includes("MANIPULAT") || status.includes("FAKE")) {
    cls = "verdict--manipulated"; icon = "⚠️"; label = "Manipulated";
  } else if (status.includes("AUTHENTIC") || status.includes("REAL") || status === "SAFE") {
    cls = "verdict--authentic"; icon = "✅"; label = "Authentic";
  }

  verdictWrap.classList.add(cls);
  verdictIcon.textContent = icon;
  verdictLabel.textContent = label;
  verdictScore.textContent = `Overall confidence: ${(score * 100).toFixed(1)}%`;

  // Score meter (score = 0 → Authentic, 1 → Manipulated)
  const pct = Math.round(score * 100);
  setTimeout(() => {
    scoreThumb.style.left = pct + "%";
  }, 100);
  scorePct.textContent = `Risk Score: ${pct}%`;

  // Models
  modelsGrid.innerHTML = "";
  const models = result.models || [];
  if (models.length === 0) {
    modelsGrid.innerHTML = `<p style="color:var(--text-muted);font-size:.88rem">No model breakdown available.</p>`;
  } else {
    models.forEach(m => {
      const s = (m.status || "UNKNOWN").toLowerCase();
      let statusCls = "s-unknown";
      if (s.includes("manipulat") || s.includes("fake")) statusCls = "s-manipulated";
      else if (s.includes("authentic") || s.includes("real") || s === "safe") statusCls = "s-authentic";
      else if (s.includes("uncertain") || s.includes("inconclus")) statusCls = "s-uncertain";

      const sc = m.score !== undefined ? (m.score * 100).toFixed(1) : "—";
      const barW = m.score !== undefined ? Math.round(m.score * 100) : 0;

      const row = document.createElement("div");
      row.className = "model-row";
      row.innerHTML = `
        <span class="model-name">${m.name || "Unknown Model"}</span>
        <span class="model-status ${statusCls}">${m.status || "—"}</span>
        <div class="model-bar-wrap">
          <div class="model-bar" style="width:${barW}%"></div>
        </div>
        <span class="model-score">${sc}%</span>
      `;
      modelsGrid.appendChild(row);
    });
  }
}

// ── Poll for result ──
async function pollResult(requestId, maxAttempts = 30, intervalMs = 4000) {
  setStatus("Analysing…", "Running detection models — this may take a moment…", 45);

  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, intervalMs));
    const pct = 45 + Math.round((i / maxAttempts) * 50);
    setStatus("Analysing…", `Checking results… (attempt ${i + 1}/${maxAttempts})`, pct);

    try {
      const resp = await fetch(`${API_BASE}/api/result/${requestId}`);
      const data = await resp.json();

      if (!resp.ok) {
        if (data.code === "not_found" || data.code === "timeout") continue;
        throw new Error(data.error || "Unknown error");
      }

      // If status is still PENDING, keep polling
      const st = (data.status || "").toUpperCase();
      if (st === "PENDING" || st === "PROCESSING" || st === "") continue;

      setStatus("Complete!", "Analysis finished.", 100);
      renderResult(data);
      return;
    } catch (err) {
      if (i === maxAttempts - 1) throw err;
    }
  }

  throw new Error("Analysis timed out. Please try again.");
}

// ── Upload & Analyse ──
analyseBtn.addEventListener("click", async () => {
  if (!currentFile) return;

  analyseBtn.disabled = true;
  filePreview.classList.add("hidden");
  statusCard.classList.remove("hidden");
  resultCard.classList.add("hidden");

  setStatus("Uploading…", "Sending file to Reality Defender…", 10);

  try {
    const formData = new FormData();
    formData.append("file", currentFile);

    const uploadResp = await fetch(`${API_BASE}/api/upload`, {
      method: "POST",
      body: formData,
    });
    const uploadData = await uploadResp.json();

    if (!uploadResp.ok) {
      throw new Error(uploadData.error || "Upload failed");
    }

    setStatus("Processing…", `Request ID: ${uploadData.request_id}`, 30);
    await pollResult(uploadData.request_id);

  } catch (err) {
    statusCard.classList.add("hidden");
    showErrorBanner(err.message);
    filePreview.classList.remove("hidden");
    uploadZone.classList.add("hidden");
  } finally {
    analyseBtn.disabled = false;
  }
});

// ── Error Banner ──
function showErrorBanner(msg) {
  let banner = document.getElementById("errorBanner");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "errorBanner";
    banner.style.cssText = `
      background: rgba(244,82,114,.12);
      border: 1px solid rgba(244,82,114,.4);
      color: #f45272;
      border-radius: 12px;
      padding: 14px 18px;
      font-size: .9rem;
      font-weight: 500;
      margin-bottom: 0;
      display: flex;
      align-items: center;
      gap: 10px;
    `;
    document.querySelector(".main-container").insertBefore(banner, document.getElementById("detectorCard"));
  }
  banner.innerHTML = `⚠️ <span>${msg}</span>`;
  banner.style.display = "flex";
  setTimeout(() => { banner.style.display = "none"; }, 8000);
}
