(() => {
  document.querySelectorAll("[data-agentlens-badge]").forEach((el) => {
    const site = el.getAttribute("data-site") || "Open Agentic Site";
    const score = el.getAttribute("data-score") || "—";
    const manifest = el.getAttribute("data-manifest") || "#";

    const badge = document.createElement("a");
    badge.href = manifest;
    badge.target = "_blank";
    badge.rel = "noopener noreferrer";
    badge.style.cssText =
      "display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;" +
      "background:#121a30;color:#e8eefc;border:1px solid #22c55e;text-decoration:none;" +
      "font:600 12px/1 system-ui,-apple-system,sans-serif;";
    badge.innerHTML =
      `<span style="width:8px;height:8px;border-radius:50%;background:#22c55e;display:inline-block;"></span>` +
      `<span>${site} · Agentic Score ${score}%</span>`;

    el.appendChild(badge);
  });
})();
