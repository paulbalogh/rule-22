// The whole subject in one file: elementary cellular automata, without any UI.

export type Cells = Uint8Array;

/** The one question every cell asks: what are my left neighbour, me, and my right neighbour? */
export const nextCell = (rule: number, l: number, c: number, r: number) =>
	(rule >> ((l << 2) | (c << 1) | r)) & 1;

/** One generation. The row is a ring: the last cell neighbours the first. */
export function step(rule: number, row: Cells): Cells {
	const n = row.length;
	const out = new Uint8Array(n);
	for (let i = 0; i < n; i++)
		out[i] = nextCell(rule, row[(i + n - 1) % n], row[i], row[(i + 1) % n]);
	return out;
}

/** A disturbance: flip the cell at `x` in generation `t`, then carry on as usual. */
export type Poke = { t: number; x: number };

export function evolve(
	rule: number,
	first: Cells,
	generations: number,
	pokes: Poke[] = [],
): Cells[] {
	const rows: Cells[] = [];
	let row: Cells = first.slice();
	for (let t = 0; t < generations; t++) {
		if (t > 0) row = step(rule, row);
		for (const p of pokes) if (p.t === t && p.x < row.length) row[p.x] ^= 1;
		rows.push(row);
	}
	return rows;
}

export function single(width: number, at = width >> 1): Cells {
	const row = new Uint8Array(width);
	row[at] = 1;
	return row;
}

/** Small seeded generator (mulberry32), so a random start can be shared as a number. */
export function prng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function randomRow(width: number, seed: number, density = 0.5): Cells {
	const next = prng(seed);
	return Uint8Array.from({ length: width }, () => (next() < density ? 1 : 0));
}

// ---- Symmetries ----

/** Swap left and right. */
export function mirror(rule: number): number {
	let out = 0;
	for (let i = 0; i < 8; i++) {
		const swapped = ((i & 1) << 2) | (i & 2) | (i >> 2);
		out |= ((rule >> i) & 1) << swapped;
	}
	return out;
}

/** Swap on and off, in the question and in the answer. */
export function complement(rule: number): number {
	let out = 0;
	for (let i = 0; i < 8; i++) out |= (1 - ((rule >> i) & 1)) << (7 - i);
	return out;
}

/** Up to four rules that are the same rule in a mirror, in negative, or both. */
export function family(rule: number): number[] {
	const m = mirror(rule);
	return [...new Set([rule, m, complement(rule), complement(m)])].sort(
		(a, b) => a - b,
	);
}

export const representative = (rule: number) => family(rule)[0];

// ---- Wolfram's four classes ----
// For the smallest number in each family, as tabulated by G. J. Martínez,
// "A Note on Elementary Cellular Automata Classification" (2013). Anything not listed is class 2.
const CLASS_1 = [0, 8, 32, 40, 128, 136, 160, 168];
const CLASS_3 = [18, 22, 30, 45, 60, 90, 105, 122, 126, 146, 150];
const CLASS_4 = [41, 54, 106, 110];

export type WolframClass = 1 | 2 | 3 | 4;

export function wolframClass(rule: number): WolframClass {
	const r = representative(rule);
	if (CLASS_1.includes(r)) return 1;
	if (CLASS_3.includes(r)) return 3;
	if (CLASS_4.includes(r)) return 4;
	return 2;
}

// ---- Properties, all computed rather than looked up ----

export const isSymmetric = (rule: number) => mirror(rule) === rule;

/** Only the number of live cells among the three matters, not where they are. */
export function isTotalistic(rule: number): boolean {
	const bit = (i: number) => (rule >> i) & 1;
	return (
		bit(1) === bit(2) && bit(2) === bit(4) && bit(3) === bit(5) && bit(5) === bit(6)
	);
}

/** Two patterns overlaid (XOR) evolve exactly as each does alone, overlaid. */
export function isAdditive(rule: number): boolean {
	for (let a = 0; a < 8; a++)
		for (let b = 0; b < 8; b++)
			if (((rule >> (a ^ b)) & 1) !== (((rule >> a) ^ (rule >> b)) & 1))
				return false;
	return true;
}

/** Runs `check` on every possible ring of up to `max` cells. */
function everyRing(
	rule: number,
	max: number,
	check: (before: number, after: number, seen: Set<number>) => boolean,
): boolean {
	for (let n = 1; n <= max; n++) {
		const seen = new Set<number>();
		for (let s = 0; s < 1 << n; s++) {
			let after = 0;
			for (let i = 0; i < n; i++) {
				const l = (s >> ((i + 1) % n)) & 1;
				const r = (s >> ((i + n - 1) % n)) & 1;
				after |= nextCell(rule, l, (s >> i) & 1, r) << i;
			}
			if (!check(s, after, seen)) return false;
			seen.add(after);
		}
	}
	return true;
}

/** No two rows lead to the same next row, so history can be played backwards. */
export const isReversible = (rule: number) =>
	everyRing(rule, 7, (_, after, seen) => !seen.has(after));

const ones = (n: number) => {
	let c = 0;
	for (; n; n &= n - 1) c++;
	return c;
};

/** The number of live cells never changes: they behave like particles. */
export const conservesCells = (rule: number) =>
	everyRing(rule, 7, (before, after) => ones(before) === ones(after));

// ---- One dimension up ----
// A cell on a sheet looks at itself and the four cells touching it. `rule` is a 6-bit
// number: bit k says what happens when k of those five are alive.

export function step2d(rule: number, sheet: Cells, size: number): Cells {
	const out = new Uint8Array(sheet.length);
	const at = (x: number, y: number) =>
		x < 0 || y < 0 || x >= size || y >= size ? 0 : sheet[y * size + x];
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			const k = at(x, y) + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1);
			out[y * size + x] = (rule >> k) & 1;
		}
	return out;
}

/** The sheet's whole history from one live cell in the middle. */
export function grow2d(rule: number, layers: number): { size: number; sheets: Cells[] } {
	const size = layers * 2 + 1;
	let sheet: Cells = new Uint8Array(size * size);
	sheet[layers * size + layers] = 1;
	const sheets = [sheet];
	while (sheets.length < layers) sheets.push((sheet = step2d(rule, sheet, size)));
	return { size, sheets };
}
