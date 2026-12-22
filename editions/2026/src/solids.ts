// The 3D scenes. Loaded on demand, because Three.js outweighs the rest of the page.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import * as eca from "./eca.ts";
import { $, calm, choice, getRule, onRule, onTheme, ruleInput, setRule } from "./ui.ts";

type Stage = {
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	canvas: HTMLCanvasElement;
	colours: () => { ink: THREE.Color; hit: THREE.Color; bg: THREE.Color };
};

/** Renderer, light, camera and dragging. `frame` returns true while something is still moving. */
function stage(box: HTMLElement, eye: [number, number, number], frame?: () => boolean): Stage & { wake: () => void } {
	const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
	const canvas = renderer.domElement;
	box.append(canvas);
	const scene = new THREE.Scene();
	scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a6d2, 1.5));
	const sun = new THREE.DirectionalLight(0xffffff, 2.6);
	sun.position.set(-4, 5, 3);
	const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 1000);
	camera.position.set(...eye);
	camera.add(sun); // The light follows the viewer, so no side is ever lost in the dark.
	scene.add(camera);

	const controls = new OrbitControls(camera, canvas);
	controls.enableZoom = false; // Scrolling must scroll the page.
	controls.enablePan = false;
	controls.enableDamping = true;
	controls.autoRotate = !calm;
	controls.autoRotateSpeed = 0.8;
	canvas.style.touchAction = "pan-y";
	controls.addEventListener("start", () => (controls.autoRotate = false));

	let running = false;
	let visible = false;
	const loop = () => {
		if (!visible) {
			running = false;
			return;
		}
		const moving = frame?.() ?? false;
		const turned = controls.update();
		renderer.render(scene, camera);
		if (moving || turned || controls.autoRotate) requestAnimationFrame(loop);
		else running = false;
	};
	const wake = () => {
		if (running || !visible) return;
		running = true;
		requestAnimationFrame(loop);
	};
	controls.addEventListener("start", wake);
	controls.addEventListener("change", wake);
	new IntersectionObserver((e) => {
		visible = e.at(-1)!.isIntersecting;
		wake();
	}).observe(box);
	new ResizeObserver(() => {
		const { clientWidth: w, clientHeight: h } = box;
		if (!w || !h) return;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		renderer.setSize(w, h);
		camera.aspect = w / h;
		// On narrow screens widen the view instead of cropping the sides.
		camera.fov = w < h ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(16)) / camera.aspect)) : 32;
		camera.updateProjectionMatrix();
		wake();
	}).observe(box);

	const colours = () => {
		const s = getComputedStyle(box);
		let el: HTMLElement = box;
		while (getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)" && el.parentElement) el = el.parentElement;
		return {
			ink: new THREE.Color(s.color),
			hit: new THREE.Color(s.caretColor),
			bg: new THREE.Color(getComputedStyle(el).backgroundColor),
		};
	};
	return { scene, camera, canvas, colours, wake };
}

export function cube(box: HTMLElement) {
	const group = new THREE.Group();
	const corners: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>[] = [];
	const { scene, camera, canvas, colours, wake } = stage(box, [4.6, 1.5, 9.4], () => {
		let moving = false;
		for (const [i, m] of corners.entries()) {
			const target = (getRule() >> i) & 1 ? 1 : 0.55;
			const next = m.scale.x + (target - m.scale.x) * 0.2;
			m.scale.setScalar(Math.abs(target - next) < 0.002 ? target : next);
			moving ||= m.scale.x !== target;
		}
		return moving;
	});

	// Stand the cube on its "all off" corner.
	const up = new THREE.Vector3(0, 1, 0);
	group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), up);
	scene.add(group);

	const { ink, bg } = colours();
	const spot = (i: number) =>
		new THREE.Vector3(i & 4 ? 1 : -1, i & 2 ? 1 : -1, i & 1 ? 1 : -1).multiplyScalar(1.15);
	const edges: THREE.Vector3[] = [];
	for (let i = 0; i < 8; i++)
		for (const b of [1, 2, 4]) if (!(i & b)) edges.push(spot(i), spot(i | b));
	const lines = new THREE.LineSegments(
		new THREE.BufferGeometry().setFromPoints(edges),
		new THREE.LineBasicMaterial({ color: ink }),
	);
	group.add(lines);

	for (let i = 0; i < 8; i++) {
		const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), new THREE.MeshLambertMaterial());
		m.position.copy(spot(i));
		m.userData.i = i;
		group.add(m);
		corners.push(m);

		// A label showing the three cells this corner stands for.
		const c = document.createElement("canvas");
		c.width = 192;
		c.height = 64;
		const g = c.getContext("2d")!;
		g.fillStyle = `#${bg.getHexString()}`;
		g.fillRect(0, 0, 192, 64);
		g.strokeStyle = g.fillStyle = `#${ink.getHexString()}`;
		g.lineWidth = 6;
		[4, 2, 1].forEach((b, k) => {
			g.strokeRect(12 + k * 60, 8, 48, 48);
			if (i & b) g.fillRect(12 + k * 60, 8, 48, 48);
		});
		const texture = new THREE.CanvasTexture(c);
		texture.colorSpace = THREE.SRGBColorSpace;
		const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
		label.scale.set(0.66, 0.22, 1);
		label.position.copy(spot(i).applyQuaternion(group.quaternion));
		const pole = i === 0 || i === 7;
		if (pole) label.position.y += i ? 0.66 : -0.66;
		else label.position.y += i === 1 || i === 2 || i === 4 ? -0.66 : 0.66;
		scene.add(label);
	}

	onRule((rule) => {
		const c = colours();
		const off = c.bg.clone().lerp(c.ink, 0.3);
		for (const [i, m] of corners.entries())
			m.material.color.copy((rule >> i) & 1 ? c.hit : off);
		wake();
	});
	onTheme(() => setRule(getRule()));

	const ray = new THREE.Raycaster();
	let down = [0, 0];
	canvas.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
	canvas.addEventListener("click", (e) => {
		if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
		const r = canvas.getBoundingClientRect();
		ray.setFromCamera(
			new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
			camera,
		);
		const hit = ray.intersectObjects(corners)[0];
		if (hit) setRule(getRule() ^ (1 << hit.object.userData.i));
	});
}

/** Many small blocks in one draw call. */
function blocks(scene: THREE.Scene, place: { matrix: THREE.Matrix4; shade: number }[], from: THREE.Color, to: THREE.Color) {
	const mesh = new THREE.InstancedMesh(
		new THREE.BoxGeometry(1, 1, 1),
		new THREE.MeshLambertMaterial(),
		Math.max(1, place.length),
	);
	mesh.count = place.length;
	const c = new THREE.Color();
	place.forEach((p, i) => {
		mesh.setMatrixAt(i, p.matrix);
		mesh.setColorAt(i, c.lerpColors(from, to, p.shade));
	});
	scene.add(mesh);
	return () => {
		scene.remove(mesh);
		mesh.geometry.dispose();
		mesh.material.dispose();
		mesh.dispose();
	};
}

export function tower(box: HTMLElement) {
	const COLS = 180;
	const ROWS = 84;
	const { scene, colours, wake } = stage(box, [0, 56, 158]);
	let start: "single" | "random" = "single";
	let clear = () => {};
	const draw = () => {
		clear();
		const first = start === "single" ? eca.single(COLS) : eca.randomRow(COLS, 22);
		const radius = COLS / (2 * Math.PI);
		const turn = new THREE.Matrix4();
		const place: { matrix: THREE.Matrix4; shade: number }[] = [];
		eca.evolve(getRule(), first, ROWS).forEach((row, t) =>
			row.forEach((on, x) => {
				if (!on) return;
				// Face the first cell towards the viewer.
				const angle = ((x - COLS / 2) / COLS) * 2 * Math.PI;
				const matrix = new THREE.Matrix4().makeTranslation(0, ROWS / 2 - t, radius);
				place.push({ matrix: matrix.premultiply(turn.makeRotationY(angle)), shade: t / ROWS });
			}),
		);
		const { ink, hit } = colours();
		clear = blocks(scene, place, ink, hit);
		wake();
	};
	ruleInput("tower-rule");
	onRule(draw);
	onTheme(draw);
	choice({ single: "tower-single", random: "tower-random" }, (v) => {
		start = v;
		draw();
	});
}

export function pyramid(box: HTMLElement) {
	const { scene, camera, colours, wake } = stage(box, [1.5, 1.1, 2.4]);
	const home = camera.position.clone().normalize();
	const layers = $<HTMLInputElement>("layers");
	const cut = $<HTMLInputElement>("cut");
	let rule = 0b000010; // On when exactly one of the five is on.
	let clear = () => {};
	let framed = 0;

	const draw = () => {
		clear();
		const n = Number(layers.value);
		$("layers-out").textContent = String(n);
		const { size, sheets } = eca.grow2d(rule, n);
		const keep = (z: number) => !cut.checked || z <= n;
		const at = (t: number, y: number, x: number) =>
			t >= 0 && t < n && x >= 0 && y >= 0 && x < size && y < size && keep(y) ? sheets[t][y * size + x] : 0;
		const place: { matrix: THREE.Matrix4; shade: number }[] = [];
		let total = 0;
		for (let t = 0; t < n; t++)
			for (let y = 0; y < size; y++)
				for (let x = 0; x < size; x++) {
					if (!sheets[t][y * size + x]) continue;
					total++;
					if (!keep(y)) continue;
					// Blocks boxed in on all six sides can't be seen.
					if (at(t - 1, y, x) && at(t + 1, y, x) && at(t, y - 1, x) && at(t, y + 1, x) && at(t, y, x - 1) && at(t, y, x + 1)) continue;
					place.push({
						matrix: new THREE.Matrix4().makeTranslation(x - n, n / 2 - t, y - n),
						shade: t / n,
					});
				}
		const { ink, hit } = colours();
		clear = blocks(scene, place, ink, hit);
		$("pyramid-say").textContent = `${total.toLocaleString("en")} live cells`;
		if (framed !== n) {
			// Keep the angle the reader chose; only step back as the solid grows.
			const direction = framed ? camera.position.clone().normalize() : home;
			camera.position.copy(direction.multiplyScalar(n * 3.2 + 6));
			framed = n;
		}
		wake();
	};

	const counts = $("counts");
	for (let k = 1; k <= 5; k++) {
		const b = document.createElement("button");
		b.type = "button";
		b.textContent = String(k);
		b.ariaPressed = String(((rule >> k) & 1) === 1);
		b.addEventListener("click", () => {
			rule ^= 1 << k;
			b.ariaPressed = String(((rule >> k) & 1) === 1);
			draw();
		});
		counts.append(b);
	}
	layers.addEventListener("input", draw);
	cut.addEventListener("change", draw);
	onTheme(draw);
	draw();
}
