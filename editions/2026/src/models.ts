// Living (and other) systems that are cellular automata, or nearly. No UI here.
import { type Cells, nextCell, single } from "./eca.ts";

type Random = () => number;

// ---- DNA tiles: rule 90 with copying mistakes ----

/** Each tile is the XOR of the two above it, as in rule 90, but sometimes the wrong tile sticks. */
export function dnaCrystal(cols: number, rows: number, errorRate: number, random: Random) {
	const mid = cols >> 1;
	const history: Cells[] = [single(cols, mid)];
	const mistakes = new Set<number>();
	for (let t = 1; t < rows; t++) {
		const above = history[t - 1];
		const row = new Uint8Array(cols);
		// Tiles sit like bricks, so only every other position exists in a row.
		for (let x = Math.max(0, mid - t); x <= Math.min(cols - 1, mid + t); x += 1) {
			if ((x - mid + t) % 2 !== 0) continue;
			row[x] = (above[x - 1] ?? 0) ^ (above[x + 1] ?? 0);
			if (random() < errorRate) {
				row[x] ^= 1;
				mistakes.add(t * cols + x);
			}
		}
		history.push(row);
	}
	return { rows: history, mistakes };
}

// ---- Ribosomes on messenger RNA: rule 184 with chance ----

/**
 * One step for ribosomes on an open strand. Each moves right with probability `speed(x)`
 * if the next site is free. New ones start at the left; finished ones leave at the right.
 */
export function ribosomeStep(row: Cells, speed: (x: number) => number, start: number, random: Random): Cells {
	const n = row.length;
	const out = row.slice();
	for (let x = 0; x < n; x++) {
		if (!row[x] || (x + 1 < n && row[x + 1]) || random() >= speed(x)) continue;
		out[x] = 0;
		if (x + 1 < n) out[x + 1] = 1;
	}
	if (!row[0] && random() < start) out[0] = 1;
	return out;
}

/** The same traffic written as rule 184 on a ring, for comparison. */
export const rule184 = (row: Cells) =>
	row.map((c, i) => nextCell(184, row.at(i - 1)!, c, row[(i + 1) % row.length]));

// ---- Lizard skin: scales on a hexagonal sheet ----

/** The six neighbours of a scale; odd rows are shifted half a scale to the right. */
export function hexNeighbours(x: number, y: number): [number, number][] {
	const s = y & 1;
	return [
		[x - 1, y], [x + 1, y],
		[x - 1 + s, y - 1], [x + s, y - 1],
		[x - 1 + s, y + 1], [x + s, y + 1],
	];
}

/**
 * Chance that a scale changes colour in a month, given how many of its six neighbours share
 * its colour. Measured for green scales: about 50% with six, about zero with two or fewer.
 * The curve between (steep enough that the skin settles, as real skin does) and treating
 * black like green are our own choices.
 */
export const flipChance = (same: number) => 0.5 * (Math.max(0, same - 2) / 4) ** 3;

export function sameNeighbours(skin: Cells, w: number, h: number, x: number, y: number) {
	const me = skin[y * w + x];
	let same = 0;
	for (const [a, b] of hexNeighbours(x, y))
		if (skin[((b + h) % h) * w + ((a + w) % w)] === me) same++;
	return same;
}

/** One month. `h` must be even so the sheet's top and bottom edges join. */
export function skinStep(skin: Cells, w: number, h: number, random: Random): Cells {
	const out = skin.slice();
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++)
			if (random() < flipChance(sameNeighbours(skin, w, h, x, y))) out[y * w + x] ^= 1;
	return out;
}

// ---- Heart muscle: rest, fire, recover ----

export const REST = 0;
export const FIRE = 1;
/** States 2 up to this one are recovery; then the cell rests again. */
export const RECOVERED = 14;

// A roundish neighbourhood, so waves spread as circles rather than diamonds.
const NEAR: [number, number][] = [];
for (let y = -2; y <= 2; y++)
	for (let x = -2; x <= 2; x++) if ((x || y) && x * x + y * y <= 5) NEAR.push([x, y]);

export function tissueStep(sheet: Cells, w: number, h: number): Cells {
	const out = new Uint8Array(sheet.length);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = y * w + x;
			const s = sheet[i];
			if (s !== REST) {
				out[i] = s === RECOVERED ? REST : s + 1;
				continue;
			}
			let firing = 0;
			for (const [a, b] of NEAR) {
				const nx = x + a;
				const ny = y + b;
				if (nx >= 0 && ny >= 0 && nx < w && ny < h && sheet[ny * w + nx] === FIRE) firing++;
			}
			out[i] = firing >= 3 ? FIRE : REST;
		}
	return out;
}

/** Fire every resting cell in a disc. */
export function stimulate(sheet: Cells, w: number, h: number, cx: number, cy: number, radius: number) {
	for (let y = Math.max(0, cy - radius); y <= Math.min(h - 1, cy + radius); y++)
		for (let x = Math.max(0, cx - radius); x <= Math.min(w - 1, cx + radius); x++)
			if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 && sheet[y * w + x] === REST)
				sheet[y * w + x] = FIRE;
}

/** A normal beat: the left edge fires. */
export function beat(sheet: Cells, w: number, h: number) {
	for (let y = 0; y < h; y++)
		for (let x = 0; x < 2; x++) if (sheet[y * w + x] === REST) sheet[y * w + x] = FIRE;
}

/** Smaller extra beats fizzle out: the broken wave needs room to curl round on itself. */
export const EXTRA_BEAT = 18;

/**
 * A mistimed beat on the edge of a wave's recovering wake. The tissue ahead can't fire yet, so
 * the new wave is broken, and its loose ends curl into spirals. Returns false, and does nothing,
 * until a wake is crossing the middle of the sheet.
 */
export function mistimedBeat(sheet: Cells, w: number, h: number): boolean {
	const cy = h >> 1;
	for (let x = Math.floor(w * 0.6); x >= w * 0.35; x--)
		if (sheet[cy * w + x] === RECOVERED) {
			stimulate(sheet, w, h, x, cy, EXTRA_BEAT);
			return true;
		}
	return false;
}
