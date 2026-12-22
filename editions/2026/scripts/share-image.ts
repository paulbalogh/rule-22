// Draws public/share.png (1200×630), the preview shown when the page is shared.
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { evolve, single } from "../src/eca.ts";

const W = 1200;
const H = 630;
const CELL = 6;
const INK = [0x2b, 0x0a, 0x1e];
const PAPER = [0xff, 0xc2, 0xcf];
const HIT = [0x1f, 0x3f, 0xe0];

const cols = W / CELL;
const pad = 110;
const rows = evolve(22, single(cols + pad * 2, pad + 138), H / CELL);
const two = ["1111", "0001", "0001", "1111", "1000", "1000", "1111"];
const SIZE = 5; // Cells per block of the big digits.

const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++)
	for (let x = 0; x < W; x++) {
		const cx = Math.floor(x / CELL);
		const cy = Math.floor(y / CELL);
		const gx = Math.floor((cx - 10) / SIZE);
		const gy = Math.floor((cy - 10) / SIZE);
		const digit = cx >= 10 && cy >= 10 && two[gy]?.[gx > 4 ? gx - 5 : gx] === "1";
		const colour = digit ? HIT : rows[cy][pad + cx] ? INK : PAPER;
		raw.set(colour, y * (W * 3 + 1) + 1 + x * 3);
	}

const chunk = (type: string, data: Buffer) => {
	const body = Buffer.concat([Buffer.from(type), data]);
	const out = Buffer.alloc(body.length + 8);
	out.writeUInt32BE(data.length, 0);
	body.copy(out, 4);
	out.writeUInt32BE(crc32(body), body.length + 4);
	return out;
};
const head = Buffer.alloc(13);
head.writeUInt32BE(W, 0);
head.writeUInt32BE(H, 4);
head.set([8, 2, 0, 0, 0], 8);
writeFileSync(
	new URL("../public/share.png", import.meta.url),
	Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk("IHDR", head),
		chunk("IDAT", deflateSync(raw)),
		chunk("IEND", Buffer.alloc(0)),
	]),
);
