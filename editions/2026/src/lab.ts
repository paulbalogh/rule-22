import * as eca from "./eca.ts";
import { field, rgb } from "./field.ts";
import { $, choice, getRule, onRule, ruleInput, setRule } from "./ui.ts";

export function lab() {
	const density = $<HTMLInputElement>("lab-density");
	const colsBox = $<HTMLSelectElement>("lab-cols");
	const say = $("lab-say");
	let start: "single" | "random" = "random";
	let seed = 2026;
	let pokes: eca.Poke[] = [];

	// A shared link describes the picture completely.
	const q = new URLSearchParams(location.search);
	const whole = (name: string, min: number, max: number) => {
		const v = Number(q.get(name) ?? Number.NaN);
		return Number.isInteger(v) && v >= min && v <= max ? v : undefined;
	};
	if (q.get("start") === "single") start = "single";
	seed = whole("seed", 0, 2 ** 31) ?? seed;
	density.value = String(whole("on", 5, 95) ?? 50);
	if (innerWidth < 600) colsBox.value = "120";
	if ([...colsBox.options].some((o) => o.value === q.get("cells"))) colsBox.value = q.get("cells")!;
	const cols = () => Number(colsBox.value);
	const height = () => Math.round(cols() * 0.55);
	pokes = (q.get("flips") ?? "").split("_").slice(0, 200).flatMap((s) => {
		const m = /^(\d+)-(\d+)$/.exec(s);
		if (!m) return [];
		const p = { t: Number(m[1]), x: Number(m[2]) };
		return p.t < height() && p.x < cols() ? [p] : [];
	});
	const linked = whole("rule", 0, 255);
	if (linked !== undefined) setRule(linked);

	const view = field($("lab-field"), {
		cols,
		rows: height,
		picture(n, rows) {
			const first = start === "single" ? eca.single(n) : eca.randomRow(n, seed, Number(density.value) / 100);
			const now = eca.evolve(getRule(), first, rows, pokes);
			if (!pokes.length) {
				say.textContent = `Rule ${getRule()}, ${n} cells, ${rows} generations`;
				return { rows: now };
			}
			const before = eca.evolve(getRule(), first, rows);
			let changed = 0;
			now.forEach((r, t) => r.forEach((v, x) => (changed += v ^ before[t][x])));
			say.textContent = `${pokes.length} ${pokes.length === 1 ? "flip" : "flips"} changed ${changed.toLocaleString("en")} of ${(n * rows).toLocaleString("en")} cells`;
			return { rows: now, tint: (t, x) => now[t][x] !== before[t][x] };
		},
		click(t, x) {
			pokes = [...pokes, { t, x }];
			view.draw();
		},
	});
	const restart = () => {
		pokes = [];
		view.draw();
	};

	ruleInput("lab-rule");
	onRule(() => view.draw());
	const showStart = choice({ single: "lab-single", random: "lab-random" }, (v) => {
		start = v;
		restart();
	});
	showStart(start);
	const showDensity = () => ($("lab-density-out").textContent = `${density.value}%`);
	showDensity();
	density.addEventListener("input", () => {
		showDensity();
		start = "random";
		showStart(start);
		restart();
	});
	colsBox.addEventListener("change", restart);
	$("lab-dice").addEventListener("click", () => setRule(Math.floor(Math.random() * 256)));
	$("lab-shuffle").addEventListener("click", () => {
		seed = Math.floor(Math.random() * 1e6);
		start = "random";
		showStart(start);
		restart();
	});
	$("lab-replay").addEventListener("click", view.replay);
	$("lab-clear").addEventListener("click", restart);

	$("lab-share").addEventListener("click", async () => {
		const p = new URLSearchParams({ rule: String(getRule()), start, cells: colsBox.value });
		if (start === "random") {
			p.set("seed", String(seed));
			p.set("on", density.value);
		}
		if (pokes.length) p.set("flips", pokes.map((k) => `${k.t}-${k.x}`).join("_"));
		// Point at this year's own address, so the link outlives next year's edition.
		const path = import.meta.env.DEV ? location.pathname : "/2026/";
		const url = `${location.origin}${path}?${p}#lab`;
		try {
			await navigator.clipboard.writeText(url);
			say.textContent = "Link copied";
		} catch {
			window.prompt("Copy this link", url);
		}
	});

	$("lab-save").addEventListener("click", () => {
		view.draw();
		const { canvas } = view;
		const scale = Math.max(2, Math.round(1920 / canvas.width));
		const out = document.createElement("canvas");
		out.width = canvas.width * scale;
		out.height = canvas.height * scale;
		const c = out.getContext("2d")!;
		c.fillStyle = `rgb(${rgb(getComputedStyle($("lab")).backgroundColor)})`;
		c.fillRect(0, 0, out.width, out.height);
		c.imageSmoothingEnabled = false;
		c.drawImage(canvas, 0, 0, out.width, out.height);
		const a = document.createElement("a");
		a.download = `rule-${getRule()}.png`;
		a.href = out.toDataURL("image/png");
		a.click();
	});
}
