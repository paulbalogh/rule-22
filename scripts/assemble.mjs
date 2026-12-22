// Gathers every edition into one static site:
//   dist/<year>/  each edition, at an address that never changes
//   dist/         the newest edition again, as the front page
import { cpSync, readdirSync, rmSync } from "node:fs";

const root = new URL("../", import.meta.url);
const years = readdirSync(new URL("editions/", root))
	.filter((name) => /^\d{4}$/.test(name))
	.sort();
const latest = years.at(-1);
const out = new URL("dist/", root);

rmSync(out, { recursive: true, force: true });
cpSync(new URL(`editions/${latest}/dist/`, root), out, { recursive: true });
for (const year of years) {
	cpSync(new URL(`editions/${year}/dist/`, root), new URL(`${year}/`, out), {
		recursive: true,
	});
}
console.log(`dist/ ready: ${years.join(", ")} (front page: ${latest})`);
