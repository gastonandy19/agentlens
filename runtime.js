/**
 * AgentLens Browser Runtime
 * Exposes an in-browser Open Agentic Web runtime at window.OpenAgenticRuntime
 * so both humans and external agents can inspect manifests and generate badges.
 */

const RISK_ORDER = { read: 1, write: 2, irreversible: 3 };

export class OpenAgenticRuntime {
  constructor(manifestUrl = "./agents.json") {
    this.manifestUrl = manifestUrl;
    this.manifest = null;
  }

  async init() {
    try {
      const res = await fetch(this.manifestUrl);
      if (res.ok) this.manifest = await res.json();
    } catch {
      console.warn("Could not preload local agents.json");
    }
    return this.manifest;
  }

  async resolveManifest(inputUrl) {
    const clean = inputUrl.trim();
    const candidates = clean.endsWith(".json")
      ? [clean]
      : [
          new URL("/agents.json", clean).href,
          new URL("/.well-known/agents.json", clean).href,
          new URL("/.well-known/agent-manifest.json", clean).href,
        ];

    for (const url of candidates) {
      try {
        const res = await fetch(url, { mode: "cors" });
        if (res.ok) {
          const data = await res.json();
          return { url, data };
        }
      } catch {
        // Try next candidate
      }
    }
    throw new Error(
      "Could not fetch a conforming JSON manifest (the target may lack CORS headers or a public agents.json)."
    );
  }

  auditManifest(data, sourceUrl = "pasted-json") {
    const checks = [];
    const hasNetwork = Boolean(data?.network && (data.network.name || data.network.id));
    const hasRuntime = Boolean(data?.network?.runtime);
    const hasSchema = Boolean(data?.schema_version || data?.version);
    const agents = Array.isArray(data?.agents) ? data.agents : [];

    checks.push({ label: "Valid JSON object", ok: typeof data === "object" && data !== null });
    checks.push({ label: "Declares schema/version", ok: hasSchema });
    checks.push({ label: "Defines network identity", ok: hasNetwork });
    checks.push({ label: "Declares browser runtime file", ok: hasRuntime });
    checks.push({ label: "Lists at least one agent", ok: agents.length > 0 });

    let totalCaps = 0;
    let highestRisk = "read";

    for (const agent of agents) {
      const caps = Array.isArray(agent.capabilities) ? agent.capabilities : [];
      totalCaps += caps.length;
      for (const cap of caps) {
        const type = (cap.action_type || "read").toLowerCase();
        if ((RISK_ORDER[type] || 1) > (RISK_ORDER[highestRisk] || 1)) {
          highestRisk = type;
        }
      }
    }

    checks.push({ label: "Exposes capabilities", ok: totalCaps > 0 });

    const passed = checks.filter((c) => c.ok).length;
    const score = Math.round((passed / checks.length) * 100);

    return {
      sourceUrl,
      siteName: data?.network?.name || "Unnamed Agentic Site",
      score,
      agentsCount: agents.length,
      capsCount: totalCaps,
      highestRisk,
      checks,
      agents,
    };
  }

  generateBadgeSnippet(report) {
    const badgeUrl = new URL("./trust-badge.js", window.location.href).href;
    return `<div data-agentlens-badge data-site="${escapeAttr(report.siteName)}" data-manifest="${escapeAttr(report.sourceUrl)}" data-score="${report.score}"></div>\n<script src="${badgeUrl}" async></script>`;
  }

  // Standardized entry point for other agents to invoke this site
  async call(capability, payload = {}) {
    if (capability === "inspect_manifest") {
      if (payload.raw_json) {
        return this.auditManifest(JSON.parse(payload.raw_json), "raw-json");
      }
      const { url, data } = await this.resolveManifest(payload.target_url);
      return this.auditManifest(data, url);
    }
    if (capability === "generate_badge") {
      return { html: this.generateBadgeSnippet(payload) };
    }
    throw new Error(`Unknown capability: ${capability}`);
  }
}

function escapeAttr(str = "") {
  return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

// --- Wire up UI ---
const runtime = new OpenAgenticRuntime();
window.OpenAgenticRuntime = runtime;
runtime.init();

const targetInput = document.getElementById("target-url");
const rawInput = document.getElementById("raw-json");
const statusBanner = document.getElementById("status-banner");
const resultsEl = document.getElementById("results");

function showStatus(msg, isError = false) {
  statusBanner.textContent = msg;
  statusBanner.classList.remove("hidden", "error");
  if (isError) statusBanner.classList.add("error");
}

function renderReport(report) {
  resultsEl.classList.remove("hidden");
  document.getElementById("score-value").textContent = `${report.score}%`;
  document.getElementById("agents-count").textContent = report.agentsCount;
  document.getElementById("caps-count").textContent = report.capsCount;

  const riskEl = document.getElementById("risk-level");
  riskEl.textContent = report.highestRisk.toUpperCase();
  riskEl.className = "stat-num " + (
    report.highestRisk === "irreversible" ? "badge-danger" :
    report.highestRisk === "write" ? "badge-warn" : "badge-ok"
  );

  const checksList = document.getElementById("checks-list");
  checksList.innerHTML = report.checks
    .map(
      (c) => `<li><span>${c.label}</span><span class="${c.ok ? "badge-ok" : "badge-danger"}">${c.ok ? "PASS" : "MISSING"}</span></li>`
    )
    .join("");

  const badgePreview = document.getElementById("badge-preview");
  badgePreview.innerHTML = `
    <span style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:#121a30;border:1px solid #22c55e;font-size:0.82rem;">
      <span style="width:8px;height:8px;border-radius:50%;background:#22c55e;"></span>
      <strong>${escapeAttr(report.siteName)}</strong> · Agentic Score ${report.score}%
    </span>`;

  document.getElementById("badge-code").textContent = runtime.generateBadgeSnippet(report);

  const agentsList = document.getElementById("agents-list");
  agentsList.innerHTML = report.agents.length
    ? report.agents
        .map((a) => {
          const caps = (a.capabilities || [])
            .map(
              (cap) =>
                `<span class="cap-chip">${escapeAttr(cap.name)} · <em>${escapeAttr(cap.action_type || "read")}</em></span>`
            )
            .join("");
          return `<div class="agent-item"><h3>${escapeAttr(a.name || a.id)}</h3><p>${escapeAttr(a.role || "")}</p>${caps || "<span class='muted'>No capabilities listed</span>"}</div>`;
        })
        .join("")
    : `<p class="muted">No agents declared in this manifest.</p>`;
}

document.getElementById("inspect-btn").addEventListener("click", async () => {
  const url = targetInput.value.trim();
  if (!url) return showStatus("Please enter a website URL or direct agents.json link.", true);
  showStatus(`Inspecting ${url}...`);
  try {
    const report = await runtime.call("inspect_manifest", { target_url: url });
    showStatus(`Inspected ${report.sourceUrl}`);
    renderReport(report);
  } catch (err) {
    showStatus(err.message, true);
  }
});

document.getElementById("inspect-self-btn").addEventListener("click", async () => {
  const selfUrl = new URL("./agents.json", window.location.href).href;
  targetInput.value = selfUrl;
  showStatus(`Inspecting ${selfUrl}...`);
  try {
    const report = await runtime.call("inspect_manifest", { target_url: selfUrl });
    showStatus(`Inspected ${report.sourceUrl}`);
    renderReport(report);
  } catch (err) {
    showStatus(err.message, true);
  }
});

document.getElementById("inspect-raw-btn").addEventListener("click", async () => {
  const raw = rawInput.value.trim();
  if (!raw) return showStatus("Paste JSON first to validate offline.", true);
  try {
    const report = await runtime.call("inspect_manifest", { raw_json: raw });
    showStatus("Validated pasted JSON manifest.");
    renderReport(report);
  } catch (err) {
    showStatus(`Invalid JSON: ${err.message}`, true);
  }
});

document.getElementById("copy-badge-btn").addEventListener("click", () => {
  const code = document.getElementById("badge-code").textContent;
  navigator.clipboard.writeText(code);
  showStatus("Embed badge snippet copied to clipboard!");
});

// LLM Settings Modal
const modal = document.getElementById("settings-modal");
document.getElementById("open-settings").addEventListener("click", () => modal.showModal());
document.getElementById("save-settings-btn").addEventListener("click", () => {
  localStorage.setItem("agentlens_llm_provider", document.getElementById("llm-provider").value);
  localStorage.setItem("agentlens_llm_endpoint", document.getElementById("llm-endpoint").value);
  localStorage.setItem("agentlens_llm_key", document.getElementById("llm-key").value);
  modal.close();
  showStatus("LLM settings saved locally in your browser.");
});
