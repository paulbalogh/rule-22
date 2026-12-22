// Draws public/share-card.png (1200×630), the preview shown when the page is shared.
// Needs Google Chrome; set CHROME to its path if it isn't in the usual macOS place.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { evolve, single } from "../src/eca.ts";

const W = 1200;
const H = 630;
const CELL = 6;
const cols = W / CELL;
const pad = H / CELL + 1; // Spare cells, so the pattern never meets its own edge.

// Rule 22 from one cell, and again with one cell flipped: blue marks what the flip changed.
const start = single(cols + pad * 2, pad + 160);
const before = evolve(22, start, H / CELL);
const after = evolve(22, start, H / CELL, [{ t: 46, x: pad + 152 }]);
let cells = "";
after.forEach((row, t) => {
	for (let x = 0; x < cols; x++) {
		const on = row[pad + x];
		const changed = on !== before[t][pad + x];
		if (on || changed)
			cells += `<rect x="${x * CELL}" y="${t * CELL}" width="${CELL}" height="${CELL}" class="${changed ? (on ? "new" : "gone") : ""}"/>`;
	}
});

const font = (path: string) => new URL(`../node_modules/@fontsource-variable/${path}`, import.meta.url).href;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Anybody; src: url("${font("anybody/files/anybody-latin-standard-normal.woff2")}"); font-weight: 100 900; font-stretch: 50% 150%; }
@font-face { font-family: Instrument; src: url("${font("instrument-sans/files/instrument-sans-latin-wght-normal.woff2")}"); font-weight: 400 700; }
body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #ffc2cf; color: #2b0a1e; position: relative; }
svg { position: absolute; inset: 0; fill: #2b0a1e; }
.new { fill: #1f3fe0; } .gone { fill: #1f3fe0; opacity: .3; }
div { position: absolute; left: 60px; top: 56px; }
h1 { font: 800 86px/1 Anybody; font-stretch: 115%; margin: 0 0 28px; }
p { font: 600 31px/1.25 Instrument; margin: 0; }
</style><svg width="${W}" height="${H}" shape-rendering="crispEdges">${cells}</svg>
<div><h1>Rule 22<br>and its 255<br>siblings</h1><p>An interactive guide to<br>elementary cellular automata</p></div>`;

const work = mkdtempSync(join(tmpdir(), "share-card-"));
try {
	const page = join(work, "card.html");
	writeFileSync(page, html);
	execFileSync(
		process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
		[
			"--headless",
			"--hide-scrollbars",
			"--allow-file-access-from-files",
			"--force-device-scale-factor=1",
			`--user-data-dir=${join(work, "profile")}`, // Never touches your own Chrome profile.
			`--window-size=${W},${H}`,
			"--virtual-time-budget=3000",
			`--screenshot=${fileURLToPath(new URL("../public/share-card.png", import.meta.url))}`,
			page,
		],
		{ stdio: "ignore", timeout: 50_000 },
	);
} finally {
	rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
