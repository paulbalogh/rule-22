import * as eca from "./eca.ts";
import { field } from "./field.ts";
import { $, choice, twinText, getRule, onRule, setRule, trio } from "./ui.ts";

/** One live cell on a row wide enough that the pattern never meets its own edge. */
function roomy(rule: number, cols: number, rows: number, at: number[], pokes: eca.Poke[] = []) {
	const pad = rows + 1;
	const first = new Uint8Array(cols + pad * 2);
	for (const x of at) first[pad + x] = 1;
	const moved = pokes.map((p) => ({ t: p.t, x: p.x + pad }));
	return eca.evolve(rule, first, rows, moved).map((r) => r.subarray(pad, pad + cols));
}

const differs = (a: eca.Cells[], b: eca.Cells[]) => (t: number, x: number) => a[t][x] !== b[t][x];

export function hero() {
	let start: "single" | "random" = "single";
	let pokes: eca.Poke[] = [];
	let seed = 22;
	const wide = matchMedia("(min-width: 1181px)");
	const box = $("hero-field");
	const view = field(box, {
		cell: 4,
		rows: (cols, cell) =>
			wide.matches ? Math.ceil(box.parentElement!.clientHeight / cell) : cols * 0.5,
		grow: true,
		picture(cols, rows) {
			if (start === "single") {
				const at = [Math.round(cols * (wide.matches ? 0.8 : 0.5))];
				const rowsNow = roomy(22, cols, rows, at, pokes);
				return pokes.length
					? { rows: rowsNow, tint: differs(rowsNow, roomy(22, cols, rows, at)) }
					: { rows: rowsNow };
			}
			// Leave the words readable: on wide screens only the far right starts out random.
			// The spare cells beyond the right edge keep the loop from closing within view.
			const first = eca.randomRow(cols + rows * 2, seed);
			if (wide.matches) first.fill(0, 0, Math.round(cols * 0.76)).fill(0, cols + rows);
			const run = (p: eca.Poke[]) => eca.evolve(22, first, rows, p).map((r) => r.subarray(0, cols));
			const now = run(pokes);
			return pokes.length ? { rows: now, tint: differs(now, run([])) } : { rows: now };
		},
		click(t, x) {
			pokes = [...pokes, { t, x }];
			view.draw();
		},
	});
	choice({ single: "hero-single", random: "hero-random" }, (v) => {
		start = v;
		pokes = [];
		seed++;
		view.replay();
	});
	$("hero-replay").addEventListener("click", () => {
		pokes = [];
		seed++;
		view.replay();
	});
}

export function machine() {
	const COLS = 17;
	const ROWS = 8;
	const RULE = 22;
	const tape = $("tape");
	let first = eca.single(COLS);
	let done = 25; // Cells worked out so far, counted from the second row.
	let timer = 0;

	const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
		const el = document.createElement(i < COLS ? "button" : "div");
		if (i < COLS) {
			(el as HTMLButtonElement).type = "button";
			el.addEventListener("click", () => {
				first[i] ^= 1;
				draw();
			});
		}
		tape.append(el);
		return el;
	});
	const table = $("tape-table");
	table.innerHTML = [7, 6, 5, 4, 3, 2, 1, 0]
		.map((i) => `<div data-i="${i}">${trio(i)}<span aria-hidden="true">↓</span><span class="out ${(RULE >> i) & 1 ? "on" : ""}"></span></div>`)
		.join("");

	function draw() {
		const rows = eca.evolve(RULE, first, ROWS);
		const last = done - 1; // The cell just worked out.
		const t = Math.floor(last / COLS);
		const x = last % COLS;
		const looked = [(x + COLS - 1) % COLS, x, (x + 1) % COLS].map((c) => t * COLS + c);
		cells.forEach((el, i) => {
			const known = i < COLS + done;
			const on = known && rows[Math.floor(i / COLS)][i % COLS] === 1;
			el.className = [
				known ? (on ? "on" : "") : "blank",
				last >= 0 && looked.includes(i) ? "look" : "",
				last >= 0 && i === COLS + last ? "target" : "",
			].join(" ");
			if (i < COLS) el.setAttribute("aria-label", `Start cell ${i + 1}, ${on ? "on" : "off"}`);
		});
		let pattern = -1;
		if (last >= 0) {
			const [l, c, r] = looked.map((i) => rows[t][i % COLS]);
			pattern = (l << 2) | (c << 1) | r;
			const n = l + c + r;
			const words = ["None", "One", "Two", "Three"][n];
			$("tape-say").textContent = `${words} of the three cells above ${n === 1 ? "is" : "are"} on, so this cell is ${n === 1 ? "on" : "off"}.`;
		} else $("tape-say").textContent = "Press “Next cell” to work out the second row.";
		for (const el of table.children)
			el.classList.toggle("hit", Number((el as HTMLElement).dataset.i) === pattern);
	}
	const total = COLS * (ROWS - 1);
	const stop = () => {
		clearInterval(timer);
		timer = 0;
		$("tape-play").textContent = "Play";
	};
	const next = () => {
		if (done >= total) return stop();
		done++;
		draw();
	};
	$("tape-step").addEventListener("click", () => {
		stop();
		if (done >= total) done = 0;
		next();
	});
	$("tape-play").addEventListener("click", () => {
		if (timer) return stop();
		if (done >= total) done = 0;
		$("tape-play").textContent = "Pause";
		timer = window.setInterval(next, 110);
	});
	$("tape-clear").addEventListener("click", () => {
		stop();
		first = eca.single(COLS);
		done = 0;
		draw();
	});
	draw();
}

export function number() {
	const box = $("switches");
	for (let i = 7; i >= 0; i--) {
		const b = document.createElement("button");
		b.type = "button";
		b.dataset.i = String(i);
		b.innerHTML = `${trio(i)}<span class="digit"></span><span>${1 << i}</span>`;
		b.setAttribute(
			"aria-label",
			`Pattern ${i.toString(2).padStart(3, "0")}, worth ${1 << i}`,
		);
		b.addEventListener("click", () => setRule(getRule() ^ (1 << i)));
		box.append(b);
	}
	const single = field($("number-single"), {
		cell: 3,
		rows: (cols) => cols * 0.42,
		picture: (cols, rows) => ({ rows: eca.evolve(getRule(), eca.single(cols), rows) }),
	});
	const random = field($("number-random"), {
		cell: 3,
		rows: (cols) => cols * 0.42,
		picture: (cols, rows) => ({ rows: eca.evolve(getRule(), eca.randomRow(cols, 7), rows) }),
	});
	onRule((rule) => {
		for (const b of box.children as HTMLCollectionOf<HTMLElement>) {
			const on = (rule >> Number(b.dataset.i)) & 1;
			b.ariaPressed = String(on === 1);
			b.querySelector(".digit")!.textContent = String(on);
		}
		const parts = [128, 64, 32, 16, 8, 4, 2, 1].filter((v) => rule & v);
		$("sum-terms").textContent = `${rule.toString(2).padStart(8, "0")} in binary = ${parts.join(" + ") || "0"}`;
		$("sum-total").textContent = String(rule);
		$("family").textContent = twinText(rule);
		single.draw();
		random.draw();
	});
	$("cube-22").addEventListener("click", () => setRule(22));
	$("cube-mirror").addEventListener("click", () => setRule(eca.mirror(getRule())));
	$("cube-invert").addEventListener("click", () => setRule(eca.complement(getRule())));
}

export const CLASS_NAMES = ["", "Everything dies out", "It settles", "Chaos", "In between"];

export function classes() {
	const list = [
		{ rule: 160, text: "From almost any start, the row soon becomes all one colour. The flip is forgotten." },
		{ rule: 108, text: "It breaks into small pieces that stand still or blink. The flip stays where it happened." },
		{ rule: 30, text: "No pattern lasts. One flip keeps spreading until nothing it reaches is as it would have been." },
		{ rule: 110, text: "Order and disorder share the space. News travels in moving structures, sometimes far, sometimes not." },
	];
	const box = $("classes");
	list.forEach(({ rule, text }, i) => {
		const el = document.createElement("div");
		el.style.setProperty("--c", `var(--c${i + 1})`);
		el.innerHTML = `<div class="field"></div><h3>Class ${i + 1}: ${CLASS_NAMES[i + 1].toLowerCase()}</h3><p>${text}</p><p>Shown: rule ${rule}</p>`;
		box.append(el);
		let poke: eca.Poke | undefined;
		const view = field(el.querySelector<HTMLElement>(".field")!, {
			cell: 2,
			rows: (cols) => cols * 1.15,
			picture(cols, rows) {
				const first = eca.randomRow(cols, 5, rule === 160 ? 0.82 : 0.5);
				const p = poke ?? { t: rule === 160 ? 1 : 12, x: Math.round(cols * (rule === 110 ? 0.8 : 0.5)) };
				const before = eca.evolve(rule, first, rows);
				const after = eca.evolve(rule, first, rows, [p]);
				return { rows: after, tint: differs(before, after) };
			},
			click(t, x) {
				poke = { t, x };
				view.draw();
			},
		});
	});
}

export function stories() {
	field($("story-30"), {
		cell: 3,
		rows: (cols) => cols * 0.5,
		grow: true,
		picture(cols, rows) {
			const mid = cols >> 1;
			return { rows: roomy(30, cols, rows, [mid]), tint: (_, x) => x === mid };
		},
	});
	$("bits30").textContent = eca.evolve(30, eca.single(201), 64).map((r) => r[100]).join("");

	// Pascal's triangle, odd numbers filled in.
	const N = 16;
	let row = [1];
	let svg = "";
	for (let t = 0; t < N; t++) {
		row.forEach((v, k) => {
			const x = (N - 1 - t) * 20 + k * 40;
			const odd = v % 2 === 1;
			svg += `<rect x="${x + 1}" y="${t * 34 + 1}" width="38" height="32" fill="${odd ? "var(--ink)" : "none"}"/><text x="${x + 20}" y="${t * 34 + 22}" fill="${odd ? "var(--bg)" : "var(--ink)"}">${v}</text>`;
		});
		row = [1, ...row.slice(1).map((v, k) => v + row[k]), 1];
	}
	$("story-90").innerHTML = `<svg viewBox="0 0 ${N * 40} ${N * 34}" role="img" aria-label="Pascal’s triangle with odd numbers filled in, matching rule 90" font-size="14" font-weight="600" text-anchor="middle">${svg}</svg>`;

	field($("story-110"), {
		cell: 2,
		rows: (cols) => cols * 0.6,
		grow: true,
		// Skip the noisy beginning so the travelling structures stand out.
		picture: (cols, rows) => ({ rows: eca.evolve(110, eca.randomRow(cols, 4), rows + 150).slice(150) }),
	});

	const slider = $<HTMLInputElement>("traffic");
	const road = field($("story-184"), {
		cell: 5,
		rows: (cols) => cols * 0.55,
		picture(cols, rows) {
			const density = Number(slider.value) / 100;
			const cars = Math.round(cols * density);
			// Exactly this many cars, shuffled.
			const first = new Uint8Array(cols).fill(1, 0, cars);
			const next = eca.prng(9);
			for (let i = cols - 1; i > 0; i--) {
				const j = Math.floor(next() * (i + 1));
				[first[i], first[j]] = [first[j], first[i]];
			}
			const all = eca.evolve(184, first, rows);
			const end = eca.evolve(184, first, cols + rows).at(-1)!;
			const moving = end.filter((v, i) => v && !end[(i + 1) % cols]).length;
			$("traffic-out").textContent = `${slider.value}%`;
			$("traffic-say").textContent = `Once settled, ${Math.round((moving / cars) * 100)}% of the cars move at each step. Stopped cars are coloured.`;
			return { rows: all, tint: (t, x) => all[t][x] === 1 && all[t][(x + 1) % cols] === 1 };
		},
	});
	slider.addEventListener("input", road.draw);

	let start: "single" | "two" | "random" = "two";
	const ours = field($("story-22"), {
		cell: 3,
		rows: (cols) => cols * 0.55,
		grow: true,
		picture(cols, rows) {
			if (start === "random") return { rows: eca.evolve(22, eca.randomRow(cols, 22), rows) };
			const mid = cols >> 1;
			return { rows: roomy(22, cols, rows, start === "two" ? [mid - 14, mid + 15] : [mid]) };
		},
	});
	choice({ single: "s22-single", two: "s22-two", random: "s22-random" }, (v) => {
		start = v;
		ours.replay();
	});
}
