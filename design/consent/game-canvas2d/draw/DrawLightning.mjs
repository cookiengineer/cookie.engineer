
import * as THREE from "../../vendor/three/three.module.js";

const ribbon_vertex = `
	uniform float uTime;
	uniform float uSeed;
	varying vec2 vUv;
	void main() {
		vUv = uv;
		vec3 p = position;
		p.z += sin(p.x * 0.07 + uTime * 48.0 + uSeed) * 1.2;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	}
`;

const core_fragment = `
	uniform float uPulse;
	uniform float uTime;
	uniform float uSeed;
	varying vec2 vUv;
	void main() {
		float across = vUv.y * 2.0 - 1.0;
		float core = exp(-pow(across / 0.32, 2.0));
		float mid = exp(-pow(across / 0.62, 2.0));
		float flicker = 0.84 + 0.16 * sin(vUv.x * 80.0 - uTime * 70.0 + uSeed);
		vec3 cyan = vec3(0.62, 0.90, 1.0);
		vec3 white = vec3(1.0, 1.0, 1.0);
		vec3 col = mix(cyan, white, core);
		col += vec3(0.15, 0.25, 0.35) * mid;
		float alpha = (core * 0.95 + mid * 0.28) * flicker * uPulse;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;

const halo_fragment = `
	uniform float uPulse;
	uniform float uTime;
	uniform float uSeed;
	varying vec2 vUv;
	void main() {
		float across = vUv.y * 2.0 - 1.0;
		float halo = exp(-pow(across / 0.58, 2.0));
		float flicker = 0.80 + 0.20 * sin(vUv.x * 50.0 - uTime * 55.0 + uSeed * 1.4);
		vec3 col = mix(vec3(0.16, 0.36, 1.0), vec3(0.42, 0.72, 1.0), halo);
		gl_FragColor = vec4(col, halo * 0.58 * flicker * uPulse);
	}
`;

const glow_vertex = `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const glow_fragment = `
	uniform float uPulse;
	uniform float uTime;
	varying vec2 vUv;
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		float d = length(p);
		if (d > 1.0) discard;
		float glow = pow(1.0 - d, 2.4);
		float angle = atan(p.y, p.x);
		float rays = 0.78 + 0.22 * sin(angle * 7.0 + uTime * 11.0 - d * 8.0);
		vec3 col = mix(vec3(0.32, 0.60, 1.0), vec3(0.80, 0.95, 1.0), smoothstep(0.35, 0.9, 1.0 - d));
		col = mix(col, vec3(1.0, 1.0, 1.0), smoothstep(0.65, 1.0, 1.0 - d));
		gl_FragColor = vec4(col, glow * rays * uPulse);
	}
`;

const createRng = function(seed) {
	let t = seed >>> 0;
	return function() {
		t += 0x6D2B79F5;
		let r = Math.imul(t ^ (t >>> 15), 1 | t);
		r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
		return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
	};
};

const subdivide = function(a, b, levels, amplitude, rng, out) {
	if (levels <= 0) {
		out.push(b);
		return;
	}
	let dx = b.x - a.x;
	let dy = b.y - a.y;
	let len = Math.hypot(dx, dy) || 1.0;
	let nx = -dy / len;
	let ny =  dx / len;
	let off = (rng() - 0.5) * amplitude * len;
	let zoff = (rng() - 0.5) * amplitude * len * 1.25;
	let mid = {
		x: (a.x + b.x) * 0.5 + nx * off,
		y: (a.y + b.y) * 0.5 + ny * off,
		z: (a.z + b.z) * 0.5 + zoff
	};
	subdivide(a, mid, levels - 1, amplitude * 0.58, rng, out);
	subdivide(mid, b, levels - 1, amplitude * 0.58, rng, out);
};

const buildBolt = function(origin, target, rng, levels, amplitude, arch) {
	let points = [ { x: origin.x, y: origin.y, z: origin.z } ];
	subdivide(origin, target, levels, amplitude, rng, points);
	for (let i = 0; i < points.length; i++) {
		let t = i / (points.length - 1);
		points[i].z = Math.max(2.0, Math.min(125.0, points[i].z + Math.sin(t * Math.PI) * arch));
	}
	return points;
};

const buildBranch = function(start, rng, length, levels, horizontalSpread) {
	let angle = rng() * Math.PI * 2;
	let dirX = Math.cos(angle) * (horizontalSpread || 1.0);
	let dirY = Math.sin(angle) * (horizontalSpread || 1.0);
	let dz = (rng() - 0.38) * length * 0.9;
	let end = {
		x: start.x + dirX * length,
		y: start.y + dirY * length,
		z: Math.max(2.0, start.z + dz)
	};
	let points = [ { x: start.x, y: start.y, z: start.z } ];
	subdivide(start, end, levels, 0.42, rng, points);
	return points;
};

const makeRibbonGeometry = function(polylines) {
	let positions = [];
	let uvs = [];
	let indices = [];
	let vertex_offset = 0;

	for (let p = 0; p < polylines.length; p++) {
		let entry = polylines[p];
		let points = entry.points;
		let w0 = entry.width_start;
		let w1 = entry.width_end;
		let total = 0.0;
		let lengths = [];
		for (let i = 0; i < points.length - 1; i++) {
			let dx = points[i + 1].x - points[i].x;
			let dy = points[i + 1].y - points[i].y;
			let len = Math.hypot(dx, dy) || 0.001;
			lengths.push(len);
			total += len;
		}
		let distance = 0.0;
		for (let i = 0; i < points.length - 1; i++) {
			let a = points[i];
			let b = points[i + 1];
			let dx = b.x - a.x;
			let dy = b.y - a.y;
			let len = Math.hypot(dx, dy) || 0.001;
			let nx = -dy / len;
			let ny =  dx / len;
			let t0 = total > 0 ? distance / total : 0.0;
			let t1 = total > 0 ? (distance + lengths[i]) / total : 1.0;
			let wa = (w0 + (w1 - w0) * Math.sqrt(t0)) * (1.0 - t0 * 0.42);
			let wb = (w0 + (w1 - w0) * Math.sqrt(t1)) * (1.0 - t1 * 0.42);
			let base = vertex_offset;
			positions.push(
				a.x + nx * wa, a.y + ny * wa, a.z,
				a.x - nx * wa, a.y - ny * wa, a.z,
				b.x + nx * wb, b.y + ny * wb, b.z,
				b.x - nx * wb, b.y - ny * wb, b.z
			);
			uvs.push(t0, 0.0, t0, 1.0, t1, 0.0, t1, 1.0);
			indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
			vertex_offset += 4;
			distance += lengths[i];
		}
	}

	let geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
	geometry.setIndex(indices);
	return geometry;
};

const createVariant = function(origin, target, seed, variant_index) {
	let rng = createRng(seed + variant_index * 7919 + 17);
	let main = buildBolt(origin, target, rng, 5, 0.16, 30.0 + variant_index * 8.0);
	let branches = [];

	for (let bk = 0; bk < 7; bk++) {
		let idx = 2 + Math.floor(rng() * Math.max(1, main.length - 5));
		let length = 26.0 + rng() * 62.0;
		let pts = buildBranch(main[idx], rng, length, 3, 1.0);
		let n = pts.length - 1;
		for (let i = 0; i <= n; i++) {
			let t = i / n;
			pts[i].z = Math.max(2.0, Math.min(125.0, pts[i].z));
			pts[i].width = t;
		}
		branches.push({ points: pts, width_start: 3.0, width_end: 0.55 });
	}

	let impact_origin = { x: target.x, y: target.y, z: Math.max(4.0, target.z) };
	for (let b = 0; b < 11; b++) {
		let angle = (b / 11.0) * Math.PI * 2.0 + rng() * 0.35;
		let length = 34.0 + rng() * 62.0;
		let start = { x: impact_origin.x, y: impact_origin.y, z: 4.0 };
		let end = {
			x: start.x + Math.cos(angle) * length,
			y: start.y + Math.sin(angle) * length,
			z: 4.0 + rng() * 42.0
		};
		let pts = [ { x: start.x, y: start.y, z: start.z } ];
		subdivide(start, end, 2, 0.48, rng, pts);
		branches.push({ points: pts, width_start: 3.0, width_end: 0.50 });
	}

	let core_geometry  = makeRibbonGeometry([ { points: main, width_start: 6.2, width_end: 5.2 } ].concat(branches.map((b) => ({ points: b.points, width_start: b.width_start * 0.42, width_end: b.width_end * 0.42 }))));
	let halo_geometry  = makeRibbonGeometry([ { points: main, width_start: 24.0, width_end: 17.0 } ].concat(branches.map((b) => ({ points: b.points, width_start: b.width_start * 2.30, width_end: b.width_end * 2.30 }))));

	let core_material = new THREE.ShaderMaterial({
		vertexShader:   ribbon_vertex,
		fragmentShader: core_fragment,
		uniforms: {
			uPulse: { value: 0.0 },
			uTime:  { value: 0.0 },
			uSeed:  { value: seed + variant_index * 3.1 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   true,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});
	let halo_material = new THREE.ShaderMaterial({
		vertexShader:   ribbon_vertex,
		fragmentShader: halo_fragment,
		uniforms: {
			uPulse: { value: 0.0 },
			uTime:  { value: 0.0 },
			uSeed:  { value: seed + variant_index * 5.7 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   true,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});

	let group = new THREE.Group();
	let core = new THREE.Mesh(core_geometry, core_material);
	core.frustumCulled = false;
	core.renderOrder = 26;
	group.add(core);
	let halo = new THREE.Mesh(halo_geometry, halo_material);
	halo.frustumCulled = false;
	halo.renderOrder = 25;
	group.add(halo);

	return {
		group: group,
		core: core,
		halo: halo,
		coreMaterial: core_material,
		haloMaterial: halo_material,
		mainPoints: main
	};
};

export const GetLightningPulse = function(entity, time_seconds) {

	let life = Math.max(0.0, Math.min(2.0, entity.life));
	let life_pct = life / 2.0;
	let age = 2.0 - life;
	let fade = Math.pow(life_pct, 0.85);
	let seed = entity.seed !== undefined ? entity.seed : 1.0;
	let burst;

	if (age < 0.12) {
		burst = 1.0;
	} else if (age < 0.50) {
		let k = Math.abs(Math.sin(age * 48.0 + seed));
		burst = 0.25 + 0.75 * Math.pow(k, 1.35);
	} else {
		burst = 0.28 + 0.22 * (0.5 + 0.5 * Math.sin(time_seconds * 34.0 + seed * 2.3));
	}

	let pulse = Math.max(0.0, Math.min(1.0, (0.22 + 0.78 * burst) * fade));
	let variant = age < 0.12 ? 0 : (age < 0.50 ? Math.floor((age * 23.0 + seed * 0.37) * 1.7) % 3 : 0);

	return {
		age:     age,
		lifePct: life_pct,
		fade:    fade,
		pulse:   pulse,
		variant: variant
	};

};

export const CreateLightningView = function(renderer, entity) {

	let group = new THREE.Group();
	let origin = { x: entity.origin.x, y: -entity.origin.y, z: 4.0 };
	let target = { x: entity.position.x, y: -entity.position.y, z: 4.0 };
	let seed = entity.seed !== undefined ? entity.seed : 1.0;
	let variants = [];

	for (let v = 0; v < 3; v++) {
		let variant = createVariant(origin, target, seed, v);
		variant.group.visible = false;
		group.add(variant.group);
		variants.push(variant);
	}

	let glow_material = new THREE.ShaderMaterial({
		vertexShader:   glow_vertex,
		fragmentShader: glow_fragment,
		uniforms: {
			uPulse: { value: 0.0 },
			uTime:  { value: 0.0 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   false,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});
	let impact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow_material);
	impact.position.set(target.x, target.y, 18.0);
	impact.frustumCulled = false;
	impact.renderOrder = 27;
	group.add(impact);

	let origin_glow_material = glow_material.clone();
	origin_glow_material.uniforms = {
		uPulse: { value: 0.0 },
		uTime:  { value: 0.0 }
	};
	let origin_glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), origin_glow_material);
	origin_glow.position.set(origin.x, origin.y, 12.0);
	origin_glow.frustumCulled = false;
	origin_glow.renderOrder = 27;
	group.add(origin_glow);

	group.userData.lightning = {
		variants: variants,
		impact: impact,
		originGlow: origin_glow,
		impactMaterial: glow_material,
		originMaterial: origin_glow_material,
		activeVariant: 0,
		activePoints: variants[0].mainPoints,
		pulse: 0.0,
		seed: seed
	};

	return group;

};

export const UpdateLightningView = function(view, entity, game) {

	let data = view.userData.lightning;
	let time = (game.time || 0) / 1000.0;
	let state = GetLightningPulse(entity, time);
	let variant_index = ((state.variant % data.variants.length) + data.variants.length) % data.variants.length;

	for (let v = 0; v < data.variants.length; v++) {
		let variant = data.variants[v];
		let active = v === variant_index && state.pulse > 0.001;
		variant.group.visible = active;
		if (active) {
			variant.coreMaterial.uniforms.uPulse.value = state.pulse;
			variant.coreMaterial.uniforms.uTime.value = time;
			variant.haloMaterial.uniforms.uPulse.value = state.pulse;
			variant.haloMaterial.uniforms.uTime.value = time;
			data.activeVariant = v;
			data.activePoints = variant.mainPoints;
		}
	}

	data.pulse = state.pulse;
	data.impactMaterial.uniforms.uPulse.value = state.pulse;
	data.impactMaterial.uniforms.uTime.value = time;
	data.originMaterial.uniforms.uPulse.value = state.pulse * 0.55;
	data.originMaterial.uniforms.uTime.value = time;

	let impact_size = 62.0 + 120.0 * state.pulse * (0.35 + 0.65 * state.fade);
	data.impact.scale.set(impact_size, impact_size, 1.0);
	data.impact.position.set(entity.position.x, -entity.position.y, 18.0);
	let origin_size = 32.0 + 58.0 * state.pulse;
	data.originGlow.scale.set(origin_size, origin_size, 1.0);
	data.originGlow.position.set(entity.origin.x, -entity.origin.y, 12.0);

};
