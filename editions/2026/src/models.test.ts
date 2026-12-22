import assert from "node:assert/strict";
import { test } from "node:test";
import * as eca from "./eca.ts";
import * as m from "./models.ts";

const sum = (r: Uint8Array) => r.reduce((a, b) => a + b, 0);

test("a DNA crystal without mistakes is rule 90", () => {
	const { rows, mistakes } = m.dnaCrystal(201, 64, 0, eca.prng(1));
	assert.equal(mistakes.size, 0);
	eca.evolve(90, eca.single(201), 64).forEach((r, t) => assert.deepEqual(rows[t], r));
	assert.ok(m.dnaCrystal(201, 64, 0.05, eca.prng(1)).mistakes.size > 20);
});

test("ribosomes that never hesitate follow rule 184", () => {
	const inner = (r: Uint8Array) => [...r].slice(1, -1).join("");
	for (let seed = 0; seed < 20; seed++) {
		const row = eca.randomRow(80, seed);
		assert.equal(inner(m.ribosomeStep(row, () => 1, 0, eca.prng(1))), inner(m.rule184(row)));
	}
});

test("a slow spot makes ribosomes queue behind it", () => {
	const random = eca.prng(3);
	let row: Uint8Array = new Uint8Array(120);
	let before = 0;
	let after = 0;
	for (let t = 0; t < 3000; t++) {
		row = m.ribosomeStep(row, (x) => (x === 80 ? 0.15 : 0.8), 0.5, random);
		if (t > 1000) {
			before += sum(row.subarray(40, 80)) / 40;
			after += sum(row.subarray(81)) / 39;
		}
	}
	assert.ok(before > 3 * after, `${before} vs ${after}`);
});

test("hexagonal neighbours are mutual", () => {
	for (let y = 0; y < 6; y++)
		for (let x = 0; x < 6; x++)
			for (const [a, b] of m.hexNeighbours(x, y))
				assert.ok(m.hexNeighbours(a, b).some(([p, q]) => p === x && q === y));
});

test("lizard skin settles into a pattern where few neighbours match", () => {
	const [w, h] = [36, 24];
	const random = eca.prng(5);
	let skin = eca.randomRow(w * h, 5);
	const chances = [0, 1, 2, 6].map(m.flipChance);
	assert.deepEqual(chances, [0, 0, 0, 0.5]);
	const flips: number[] = [];
	for (let t = 0; t < 120; t++) {
		const next = m.skinStep(skin, w, h, random);
		flips.push(next.reduce((s, v, i) => s + (v ^ skin[i]), 0));
		skin = next;
	}
	console.log("scales flipping per month", flips.filter((_, i) => i % 12 === 0));
	assert.ok(flips.slice(-10).every((f) => f < 0.015 * w * h));
});

test("a normal beat passes and fades; a mistimed one keeps circling until reset", () => {
	const [w, h] = [160, 100];
	const run = (mistime: boolean) => {
		let sheet: Uint8Array = new Uint8Array(w * h);
		m.beat(sheet, w, h);
		for (let t = 0; t < 45; t++) sheet = m.tissueStep(sheet, w, h);
		if (mistime) assert.ok(m.mistimedBeat(sheet, w, h));
		for (let t = 0; t < 600; t++) sheet = m.tissueStep(sheet, w, h);
		return sheet.filter((s) => s === m.FIRE).length;
	};
	assert.equal(run(false), 0);
	const firing = run(true);
	console.log("cells firing 600 steps after a mistimed beat", firing);
	assert.ok(firing > 100);
});
