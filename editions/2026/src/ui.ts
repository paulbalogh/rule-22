import { family } from "./eca.ts";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => {
	const el = document.getElementById(id);
	if (!el) throw new Error(`#${id} is missing from index.html`);
	return el as T;
};

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- The rule the reader has chosen, shared by every chapter that can show any rule ----
let rule = 22;
const listeners: ((rule: number) => void)[] = [];
export const getRule = () => rule;
export function setRule(next: number) {
	if (!Number.isFinite(next)) return;
	rule = Math.max(0, Math.min(255, Math.round(next)));
	for (const f of listeners) f(rule);
}
/** Runs now, and again whenever the rule changes. */
export function onRule(f: (rule: number) => void) {
	listeners.push(f);
	f(rule);
}

// ---- Theme ----
const repaints: (() => void)[] = [];
export const onTheme = (f: () => void) => void repaints.push(f);
const repaint = () => repaints.forEach((f) => f());
const systemDark = matchMedia("(prefers-color-scheme: dark)");
systemDark.addEventListener("change", repaint);
export function invertTheme() {
	const root = document.documentElement;
	const now = root.dataset.theme ?? (systemDark.matches ? "dark" : "light");
	root.dataset.theme = now === "dark" ? "light" : "dark";
	try {
		localStorage.setItem("theme", root.dataset.theme);
	} catch {
		// Private browsing: the choice just isn't remembered.
	}
	repaint();
}

/** A row of buttons of which one is pressed. */
export function choice<T extends string>(
	ids: Record<T, string>,
	pick: (value: T) => void,
): (value: T) => void {
	const keys = Object.keys(ids) as T[];
	const show = (value: T) => {
		for (const k of keys) $(ids[k]).ariaPressed = String(k === value);
	};
	for (const k of keys)
		$(ids[k]).addEventListener("click", () => {
			show(k);
			pick(k);
		});
	return show;
}

/** A number box bound to the shared rule. */
export function ruleInput(id: string) {
	const input = $<HTMLInputElement>(id);
	input.addEventListener("input", () => {
		if (input.value !== "") setRule(Number(input.value));
	});
	input.addEventListener("blur", () => (input.value = String(rule)));
	onRule((r) => {
		if (document.activeElement !== input || Number(input.value) > 255) input.value = String(r);
	});
}

export const trio = (i: number) =>
	`<span class="trio">${[4, 2, 1].map((b) => `<i class="${i & b ? "on" : ""}"></i>`).join("")}</span>`;

/** Calls `f` once, shortly before the element scrolls into view. */
export function whenNear(el: Element, f: () => void) {
	const io = new IntersectionObserver(
		(entries) => {
			if (!entries.some((e) => e.isIntersecting)) return;
			io.disconnect();
			f();
		},
		{ rootMargin: "500px" },
	);
	io.observe(el);
}

export function twinText(rule: number) {
	const twins = family(rule).filter((r) => r !== rule);
	if (!twins.length) return `Rule ${rule} has no twins: mirrored or inverted, it is still itself.`;
	return `Rule ${rule} has ${twins.length === 1 ? "one twin" : `${twins.length} twins`}: ${twins.join(", ")}.`;
}

/** Marks the chapter being read in the menu, and keeps it in view when the menu itself scrolls. */
export function followChapters(menu: HTMLElement) {
	const links = [...menu.querySelectorAll<HTMLAnchorElement>("a[href^='#']")];
	const chapters = links.map((a) => $(a.hash.slice(1)));
	let current = -1;
	const update = () => {
		const line = innerHeight * 0.4;
		const now = chapters.findLastIndex((c) => c.getBoundingClientRect().top <= line);
		if (now === current) return;
		links[current]?.removeAttribute("aria-current");
		links[now]?.setAttribute("aria-current", "true");
		current = now;
		const left = now < 0 ? 0 : links[now].offsetLeft - (menu.clientWidth - links[now].offsetWidth) / 2;
		menu.scrollTo({ left, behavior: calm ? "instant" : "smooth" });
	};
	addEventListener("scroll", update, { passive: true });
	addEventListener("resize", update);
	update();
}
