# AgentLens — Open Agentic Web Inspector & Trust Badge

Starter template for **The Open Agentic Web Challenge** (deadline: January 11, 2027 at 16:00 UTC).

## Included Files
- `index.html` — Inspector UI, optional browser-local LLM configuration modal, and live trust badge preview.
- `styles.css` — Responsive dark developer-tool stylesheet.
- `runtime.js` — Browser-side runtime (`window.OpenAgenticRuntime`) for manifest resolution, specification checks, risk classification, and badge generation.
- `agents.json` — Publicly accessible agent network manifest for this site.
- `trust-badge.js` — Reusable drop-in widget for other open agentic websites.

## Quick Start
1. Replace `https://YOUR_USERNAME.github.io/agentlens/` in `agents.json` with your hosted URL.
2. Push all files to a public GitHub repository and enable **GitHub Pages** (`Settings -> Pages -> Deploy from branch`).
3. Open your live site and click **Inspect This Site** to verify your own manifest.
