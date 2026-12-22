// "Rules in the wild": real systems that are cellular automata, or nearly.
import * as eca from "./eca.ts";
import { field, rgb } from "./field.ts";
import * as m from "./models.ts";
import { $, calm, onTheme } from "./ui.ts";

/** Calls `step` repeatedly while the element is on screen and the button says so. */
function clock(box: HTMLElement, button: HTMLElement, every: number, step: () => void) {
	let on = !calm;
	let visible = false;
	let timer = 0;
	const update = () => {
		button.textContent = on ? "Pause" : "Play";
		clearInterval(timer);
		if (on && visible) timer = window.setInterval(step, every);
	};
	button.addEventListener("click", () => {
		on = !on;
		update();
	});
	new IntersectionObserver((e) => {
		visible = e.at(-1)!.isIntersecting;
		update();
	}).observe(box);
	update();
	return {
		play() {
			on = true;
			update();
		},
	};
}

function sheet(box: HTMLElement, width: number, height: number, label: string) {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	canvas.setAttribute("role", "img");
	canvas.setAttribute("aria-label", label);
	box.append(canvas);
	return canvas;
}

function dna() {
	const slider = $<HTMLInputElement>("dna");
	let seed = 4;
	const view = field($("wild-dna"), {
		cell: 5,
		rows: (cols) => cols * 0.5,
		grow: true,
		picture(cols, rows) {
			const { rows: tiles, mistakes } = m.dnaCrystal(cols, rows, Number(slider.value) / 100, eca.prng(seed));
			return { rows: tiles, tint: (t, x) => mistakes.has(t * cols + x) };
		},
	});
	const show = () => ($("dna-out").textContent = `${slider.value}%`);
	show();
	slider.addEventListener("input", () => {
		show();
		view.draw();
	});
	$("dna-again").addEventListener("click", () => {
		seed++;
		view.replay();
	});
}

function ribosomes() {
	const slider = $<HTMLInputElement>("slow");
	const NORMAL = 0.9;
	const view = field($("wild-rna"), {
		cell: 4,
		rows: (cols) => cols * 0.6,
		picture(cols, rows) {
			const spot = Math.round(cols * 0.65);
			$("slow-mark").style.marginLeft = `${spot * 4 + 12}px`;
			const slow = Number(slider.value) / 100;
			const speed = (x: number) => (x === spot ? NORMAL * slow : NORMAL);
			const random = eca.prng(8);
			let row: eca.Cells = new Uint8Array(cols);
			// Let the strand fill up first, then count what gets through.
			const WARMUP = 1500;
			let finished = 0;
			const history: eca.Cells[] = [];
			for (let t = 0; t < WARMUP; t++) {
				const next = m.ribosomeStep(row, speed, 0.35, random);
				if (t > WARMUP / 2 && row[cols - 1] && !next[cols - 1]) finished++;
				row = next;
			}
			for (let t = 0; t < rows; t++) history.push((row = m.ribosomeStep(row, speed, 0.35, random)));
			$("slow-out").textContent = `${slider.value}% of normal`;
			$("slow-say").textContent = `${Math.round((finished / (WARMUP / 2)) * 100)} proteins finished per 100 steps`;
			return { rows: history, tint: (t, x) => history[t][x] === 1 && history[t][x + 1] === 1 };
		},
	});
	slider.addEventListener("input", view.draw);
}

function lizard() {
	const W = 40;
	const H = 30;
	const R = 12; // Hexagon radius in canvas pixels.
	const DX = Math.sqrt(3) * R;
	const DY = 1.5 * R;
	const box = $("wild-skin");
	const canvas = sheet(box, Math.ceil(DX * (W + 0.5)), Math.ceil(DY * (H - 1) + 2 * R), "A sheet of green and black hexagonal scales");
	const c = canvas.getContext("2d")!;
	const random = eca.prng(22);
	let skin: eca.Cells = new Uint8Array(W * H).fill(1); // 1 is green.
	let month = 0;

	const centre = (x: number, y: number) => [DX * (x + 0.5 + (y & 1) / 2), R + y * DY];
	const draw = (flips?: number) => {
		c.clearRect(0, 0, canvas.width, canvas.height);
		skin.forEach((green, i) => {
			const [cx, cy] = centre(i % W, Math.floor(i / W));
			c.beginPath();
			for (let k = 0; k < 6; k++) {
				const a = (Math.PI / 3) * k + Math.PI / 6;
				c.lineTo(cx + (R - 1) * Math.cos(a), cy + (R - 1) * Math.sin(a));
			}
			c.fillStyle = green ? "#5fb83a" : "#16150f";
			c.fill();
		});
		$("skin-say").textContent = `Month ${month}${flips === undefined ? "" : `: ${flips} of ${W * H} scales flipped`}`;
	};
	const { play } = clock(box, $("skin-play"), 400, () => {
		const next = m.skinStep(skin, W, H, random);
		const flips = next.reduce((s, v, i) => s + (v ^ skin[i]), 0);
		skin = next;
		month++;
		draw(flips);
	});
	const restart = (start: eca.Cells) => {
		skin = start;
		month = 0;
		draw();
		play();
	};
	$("skin-green").addEventListener("click", () => restart(new Uint8Array(W * H).fill(1)));
	$("skin-mix").addEventListener("click", () => restart(Uint8Array.from({ length: W * H }, () => (random() < 0.5 ? 1 : 0))));
	canvas.addEventListener("click", (e) => {
		const r = canvas.getBoundingClientRect();
		const px = ((e.clientX - r.left) / r.width) * canvas.width;
		const py = ((e.clientY - r.top) / r.height) * canvas.height;
		let best = 0;
		let distance = Infinity;
		for (let i = 0; i < W * H; i++) {
			const [cx, cy] = centre(i % W, Math.floor(i / W));
			const d = (cx - px) ** 2 + (cy - py) ** 2;
			if (d < distance) [best, distance] = [i, d];
		}
		skin = skin.slice();
		skin[best] ^= 1;
		draw();
	});
	draw();
}

function heart() {
	const W = 160;
	const H = 100;
	const PACE = 80; // Steps between normal beats.
	const box = $("wild-heart");
	const canvas = sheet(box, W, H, "A sheet of heart muscle with waves of firing cells crossing it");
	const c = canvas.getContext("2d")!;
	const say = $("heart-say");
	let tissue: eca.Cells = new Uint8Array(W * H);
	let since = 0;
	let state: "steady" | "waiting" | "circling" | "shocked" = "steady";
	let colours: number[][] = [];
	const WORDS = {
		steady: "Steady rhythm: each beat crosses and fades.",
		waiting: "Waiting for a wave to reach the middle…",
		circling: "Out of rhythm: the waves now keep themselves going.",
		shocked: "Everything fired at once and is recovering.",
	};
	const readColours = () => {
		const s = getComputedStyle(box);
		colours = [rgb(s.color), rgb(s.caretColor)];
	};
	const draw = () => {
		const image = c.createImageData(W, H);
		tissue.forEach((s, i) => {
			const [r, g, b] = s === m.FIRE || s === 2 ? colours[1] : colours[0];
			// Recovery fades from strong to faint; resting tissue is barely tinted.
			const alpha = s === m.REST ? 14 : s <= 2 ? 255 : 30 + (180 * (m.RECOVERED - s)) / m.RECOVERED;
			image.data.set([r, g, b, alpha], i * 4);
		});
		c.putImageData(image, 0, 0);
		say.textContent = WORDS[state];
	};
	const step = () => {
		since++;
		if (state !== "circling" && since >= PACE) {
			m.beat(tissue, W, H);
			since = 0;
			if (state === "shocked") state = "steady";
		}
		if (state === "waiting" && m.mistimedBeat(tissue, W, H)) state = "circling";
		tissue = m.tissueStep(tissue, W, H);
		draw();
	};
	const { play } = clock(box, $("heart-play"), 60, step);
	$("heart-extra").addEventListener("click", () => {
		if (state !== "circling") state = "waiting";
		play();
		draw();
	});
	$("heart-shock").addEventListener("click", () => {
		tissue = new Uint8Array(W * H).fill(m.FIRE);
		state = "shocked";
		since = PACE / 2;
		play();
		draw();
	});
	onTheme(() => {
		readColours();
		draw();
	});
	readColours();
	// Open with a wave already on its way.
	m.beat(tissue, W, H);
	for (let t = 0; t < 25; t++) tissue = m.tissueStep(tissue, W, H);
	since = 25;
	draw();
}

function shell() {
	field($("wild-shell"), {
		cell: 3,
		rows: (cols) => (cols * 5) / 3 + 1,
		picture: (cols, rows) => ({ rows: eca.evolve(30, eca.randomRow(cols, 12, 0.08), rows) }),
	});
}

export function wild() {
	dna();
	ribosomes();
	lizard();
	heart();
	shell();
}
