// Draws a history of cells: one canvas pixel per cell, scaled up by a whole number.
import type { Cells } from "./eca.ts";
import { calm, onTheme } from "./ui.ts";

export type Picture = {
	rows: Cells[];
	/** Cells to draw in the highlight colour (faintly when they are off). */
	tint?: (t: number, x: number) => boolean;
};

type Options = {
	/** Size of a cell in CSS pixels; the number of columns follows from the width. */
	cell?: number;
	/** Or a fixed number of columns, with the cell size following from the width. */
	cols?: () => number;
	/** Rows, given the number of columns and the cell size. */
	rows: (cols: number, cell: number) => number;
	picture: (cols: number, rows: number) => Picture;
	/** Called with the generation and column that was clicked. */
	click?: (t: number, x: number) => void;
	/** Draw row by row at first sight. */
	grow?: boolean;
};

const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
/** Any CSS colour as [r, g, b]. */
export function rgb(css: string): [number, number, number] {
	probe.clearRect(0, 0, 1, 1);
	probe.fillStyle = css;
	probe.fillRect(0, 0, 1, 1);
	const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
	return [r, g, b];
}

export function paint(canvas: HTMLCanvasElement, { rows, tint }: Picture, upTo = rows.length) {
	const w = rows[0].length;
	const h = rows.length;
	if (canvas.width !== w || canvas.height !== h) {
		canvas.width = w;
		canvas.height = h;
	}
	const style = getComputedStyle(canvas);
	const ink = rgb(style.color);
	const hit = rgb(style.caretColor);
	const image = new ImageData(w, h);
	const d = image.data;
	for (let t = 0; t < upTo; t++)
		for (let x = 0; x < w; x++) {
			const on = rows[t][x];
			const hot = tint?.(t, x) ?? false;
			if (!on && !hot) continue;
			const at = (t * w + x) * 4;
			const c = hot ? hit : ink;
			d[at] = c[0];
			d[at + 1] = c[1];
			d[at + 2] = c[2];
			d[at + 3] = on ? 255 : 80;
		}
	canvas.getContext("2d")!.putImageData(image, 0, 0);
}

export function field(box: HTMLElement, o: Options) {
	const canvas = document.createElement("canvas");
	canvas.setAttribute("role", "img");
	canvas.setAttribute("aria-label", "Cells across, generations downwards");
	box.append(canvas);
	let current: Picture | undefined;
	let frame = 0;
	let width = 0;
	let visible = false;
	let stale = false;

	const draw = () => {
		if (!width) return;
		let cols: number;
		let cell: number;
		if (o.cols) {
			cols = o.cols();
			const dots = window.devicePixelRatio || 1;
			cell = Math.max(1, Math.floor((width * dots) / cols)) / dots;
		} else {
			cell = o.cell!;
			cols = Math.ceil(width / cell);
		}
		const rows = Math.max(1, Math.floor(o.rows(cols, cell)));
		canvas.style.width = `${cols * cell}px`;
		canvas.style.height = `${rows * cell}px`;
		// The size above is always set, so links to later chapters land in the right place.
		// The picture itself waits until it is needed.
		cancelAnimationFrame(frame);
		stale = !visible;
		if (stale) return;
		current = o.picture(cols, rows);
		paint(canvas, current);
	};

	const replay = () => {
		draw();
		if (calm || !current) return;
		const picture = current;
		const total = picture.rows.length;
		const start = performance.now();
		const tick = (now: number) => {
			const upTo = Math.min(total, Math.ceil(((now - start) / 2200) * total));
			paint(canvas, picture, Math.max(1, upTo));
			if (upTo < total) frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
	};

	let grown = !o.grow;
	new ResizeObserver(() => {
		if (box.clientWidth === width) return;
		width = box.clientWidth;
		draw();
	}).observe(box);
	new IntersectionObserver(
		(entries) => {
			visible = entries.at(-1)!.isIntersecting;
			if (!visible) return;
			if (!grown) {
				grown = true;
				replay();
			} else if (stale) draw();
		},
		{ rootMargin: o.grow ? "0px" : "300px" },
	).observe(box);
	onTheme(draw);

	if (o.click) {
		box.classList.add("live");
		canvas.addEventListener("click", (e) => {
			const r = canvas.getBoundingClientRect();
			o.click!(
				Math.floor(((e.clientY - r.top) / r.height) * canvas.height),
				Math.floor(((e.clientX - r.left) / r.width) * canvas.width),
			);
		});
	}
	return { draw, replay, canvas };
}
