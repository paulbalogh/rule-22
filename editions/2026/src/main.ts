import { inject } from "@vercel/analytics";
import { atlas } from "./atlas.ts";
import { classes, hero, machine, number, stories } from "./chapters.ts";
import { lab } from "./lab.ts";
import { $, followChapters, invertTheme, whenNear } from "./ui.ts";
import { wild } from "./wild.ts";

$("invert").addEventListener("click", invertTheme);
hero();
machine();
number();
classes();
stories();
wild();
atlas();
lab();
followChapters($("menu"));

// The pictures get their size after the browser has already jumped to a #chapter, so jump again.
addEventListener("load", () => {
	const target = location.hash && document.getElementById(location.hash.slice(1));
	if (target) target.scrollIntoView({ behavior: "instant" });
});

// Three.js is the heaviest part of the page, so it only loads when a 3D scene is close.
let solids: Promise<typeof import("./solids.ts")> | undefined;
for (const name of ["cube", "tower", "pyramid"] as const)
	whenNear($(name), async () => {
		try {
			solids ??= import("./solids.ts");
			(await solids)[name]($(name));
		} catch (error) {
			console.error(error);
			const p = document.createElement("p");
			p.textContent = "This scene needs WebGL, which isn’t available in this browser.";
			$(name).replaceChildren(p);
		}
	});

if (import.meta.env.PROD) inject();
