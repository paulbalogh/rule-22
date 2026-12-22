import * as eca from "./eca.ts";
import { CLASS_NAMES } from "./chapters.ts";
import { field, paint } from "./field.ts";
import { $, choice, getRule, onRule, onTheme, setRule, twinText, whenNear } from "./ui.ts";

const isClass = (c: number) => (r: number) => eca.wolframClass(r) === c;

type Filter = { name: string; say: string; has: (rule: number) => boolean; c?: number };
const FILTERS: Filter[] = [
	{ name: "All", say: "all of them, numbered and coloured by class.", has: () => true },
	...[1, 2, 3, 4].map((c) => ({
		name: `Class ${c}`,
		say: ["", "every start ends in one plain colour.", "stable or repeating pieces.", "disorder that never settles.", "structures that move and interact."][c],
		has: isClass(c),
		c,
	})),
	{ name: "No twins", say: "one from each family, leaving out mirror images and negatives.", has: (r) => eca.representative(r) === r },
	{ name: "Symmetric", say: "left and right are treated alike.", has: eca.isSymmetric },
	{ name: "Counting", say: "only how many of the three are on matters, as in rule 22.", has: eca.isTotalistic },
	{ name: "Additive", say: "overlay two starts and their futures simply overlay too. These have shortcuts.", has: eca.isAdditive },
	{ name: "Reversible", say: "no two rows share a future, so time can run backwards.", has: eca.isReversible },
	{ name: "Conserving", say: "the number of live cells never changes, like cars on a road.", has: eca.conservesCells },
];

export function atlas() {
	const tiles = $("tiles");
	let start: "random" | "single" = "random";
	const buttons = Array.from({ length: 256 }, (_, rule) => {
		const b = document.createElement("button");
		b.type = "button";
		b.style.setProperty("--c", `var(--c${eca.wolframClass(rule)})`);
		b.setAttribute("aria-label", `Rule ${rule}, class ${eca.wolframClass(rule)}`);
		b.append(document.createElement("canvas"), String(rule));
		b.addEventListener("click", () => setRule(rule));
		tiles.append(b);
		return b;
	});

	let ready = false;
	const draw = () => {
		if (!ready) return;
		const first = start === "random" ? eca.randomRow(64, 11) : eca.single(64);
		buttons.forEach((b, rule) => paint(b.querySelector("canvas")!, { rows: eca.evolve(rule, first, 48) }));
	};
	whenNear(tiles, () => {
		ready = true;
		draw();
	});
	onTheme(draw);
	choice({ random: "atlas-random", single: "atlas-single" }, (v) => {
		start = v;
		draw();
		card.draw();
	});

	const filters = $("filters");
	const show = (f: Filter) => {
		const members = buttons.filter((b, rule) => {
			b.hidden = !f.has(rule);
			return !b.hidden;
		});
		$("filter-say").textContent = `${members.length} rules: ${f.say}`;
		[...filters.children].forEach((b, i) => (b.ariaPressed = String(FILTERS[i] === f)));
	};
	for (const f of FILTERS) {
		const b = document.createElement("button");
		b.type = "button";
		b.textContent = f.name;
		if (f.c) b.style.setProperty("--c", `var(--c${f.c})`);
		b.addEventListener("click", () => show(f));
		filters.append(b);
	}
	show(FILTERS[0]);

	const card = field($("card-field"), {
		cell: 2,
		rows: (cols) => cols * 0.8,
		picture: (cols, rows) => ({
			rows: eca.evolve(getRule(), start === "random" ? eca.randomRow(cols, 11) : eca.single(cols), rows),
		}),
	});
	let pressed: HTMLElement | undefined;
	onRule((rule) => {
		pressed?.setAttribute("aria-pressed", "false");
		pressed = buttons[rule];
		pressed.ariaPressed = "true";
		const c = eca.wolframClass(rule);
		const traits = FILTERS.slice(6).filter((f) => f.has(rule)).map((f) => f.name.toLowerCase());
		$("card-title").textContent = `Rule ${rule}`;
		$("card-say").textContent = `Class ${c}, ${CLASS_NAMES[c].toLowerCase()}.${traits.length ? ` Also ${traits.join(", ")}.` : ""} ${twinText(rule)}`;
		card.draw();
	});
}
