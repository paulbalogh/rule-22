import assert from "node:assert/strict";
import { test } from "node:test";
import * as eca from "./eca.ts";

const all = Array.from({ length: 256 }, (_, i) => i);
const text = (row: Uint8Array) => row.join("");
const count = (rows: Uint8Array[]) => rows.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0);

test("rule 22 lights a cell when exactly one of three is alive", () => {
	for (let i = 0; i < 8; i++) {
		const [l, c, r] = [i >> 2, (i >> 1) & 1, i & 1];
		assert.equal(eca.nextCell(22, l, c, r), l + c + r === 1 ? 1 : 0);
	}
});

test("rows wrap around", () => {
	assert.equal(text(eca.step(22, eca.single(7, 0))), "1100001");
});

test("rule 90 is Pascal's triangle, odd and even", () => {
	const rows = eca.evolve(90, eca.single(65), 32);
	let pascal = [1n];
	for (let t = 0; t < 32; t++) {
		pascal.forEach((v, k) => assert.equal(rows[t][32 - t + 2 * k], Number(v % 2n)));
		pascal = [1n, ...pascal.slice(1).map((v, k) => v + pascal[k]), 1n];
	}
});

test("rule 30 centre column matches the published sequence", () => {
	const bits = eca.evolve(30, eca.single(101), 32).map((r) => r[50]).join("");
	assert.equal(bits, "11011100110001011001001110101110"); // OEIS A051023
});

test("256 rules fall into 88 families, and classes agree within each", () => {
	assert.equal(new Set(all.map(eca.representative)).size, 88);
	for (const r of all) {
		assert.equal(eca.mirror(eca.mirror(r)), r);
		assert.equal(eca.complement(eca.complement(r)), r);
		for (const f of eca.family(r)) assert.equal(eca.wolframClass(f), eca.wolframClass(r));
	}
	const reps = all.filter((r) => eca.representative(r) === r);
	const sizes = [1, 2, 3, 4].map((c) => reps.filter((r) => eca.wolframClass(r) === c).length);
	assert.deepEqual(sizes, [8, 65, 11, 4]); // Every listed number really is a representative.
});

test("mirroring and inverting a rule mirrors and inverts its pictures", () => {
	const start = eca.randomRow(40, 1);
	const flip = (r: Uint8Array) => r.slice().reverse();
	const invert = (r: Uint8Array) => r.map((v) => 1 - v);
	for (const r of all) {
		assert.equal(text(eca.step(eca.mirror(r), flip(start))), text(flip(eca.step(r, start))));
		assert.equal(text(eca.step(eca.complement(r), invert(start))), text(invert(eca.step(r, start))));
	}
});

test("known special rules", () => {
	assert.deepEqual(all.filter(eca.isReversible), [15, 51, 85, 170, 204, 240]);
	assert.deepEqual(all.filter(eca.conservesCells), [170, 184, 204, 226, 240]);
	assert.deepEqual(all.filter(eca.isAdditive), [0, 60, 90, 102, 150, 170, 204, 240]);
	assert.equal(all.filter(eca.isTotalistic).length, 16);
	assert.equal(all.filter(eca.isSymmetric).length, 64);
});

test("a poke flips one cell and changes only its future", () => {
	const start = eca.randomRow(60, 3);
	const a = eca.evolve(30, start, 20);
	const b = eca.evolve(30, start, 20, [{ t: 5, x: 30 }]);
	assert.equal(text(a[4]), text(b[4]));
	assert.notEqual(a[5][30], b[5][30]);
});

test("from one cell, doubling rule 22's height triples its cells", () => {
	const at = (h: number) => count(eca.evolve(22, eca.single(300), h));
	console.log("rule 22 counts", [8, 16, 32, 64, 128].map(at));
	console.log("rule 90 counts", [8, 16, 32, 64, 128].map((h) => count(eca.evolve(90, eca.single(300), h))));
	console.log("one of five", [8, 16, 32, 48].map((h) => count(eca.grow2d(2, h).sheets)));
	console.log("odd of five", [8, 16, 32, 48].map((h) => count(eca.grow2d(42, h).sheets)));
	assert.equal(at(128) / at(64), 3);
});
