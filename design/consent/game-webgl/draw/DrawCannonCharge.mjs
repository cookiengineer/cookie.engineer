
import * as THREE from "../../vendor/three/three.module.js";
import { StarDestroyer } from "../entities/StarDestroyer.mjs";

const particle_vertex = `
	attribute vec4 iOrbit;
	attribute vec4 iMeta;
	uniform float uElapsed;
	uniform float uProgress;
	uniform float uTime;
	varying vec2 vUv;
	varying float vAlpha;
	varying float vHot;
	void main() {
		vUv = uv;
		float activation = iMeta.z;
		float visible = smoothstep(activation, activation + 0.12, uProgress);
		float cycle = fract(uElapsed * iOrbit.w + iMeta.w);
		float radius = iOrbit.y * pow(1.0 - cycle, 1.35);
		float swirl = cycle * (3.6 + iOrbit.w * 2.0) + uElapsed * 1.4 + iMeta.x * 6.28318;
		float angle = iOrbit.x + swirl;
		float z = iOrbit.z * sin(cycle * 3.14159) + sin(uTime * 7.0 + iMeta.x * 8.0) * 2.0;
		vec3 center = vec3(cos(angle) * radius, sin(angle) * radius, z);
		vec4 mv = modelViewMatrix * vec4(center, 1.0);
		float size = iMeta.y * (0.55 + 0.65 * visible) * (1.0 + cycle * 0.5);
		vec2 p = position.xy * size;
		mv.xy += p;
		gl_Position = projectionMatrix * mv;
		float fade_in = smoothstep(0.0, 0.10, cycle);
		float fade_out = 1.0 - smoothstep(0.82, 1.0, cycle);
		vAlpha = visible * fade_in * fade_out * (0.55 + 0.45 * uProgress);
		vHot = smoothstep(0.30, 1.0, cycle);
	}
`;

const particle_fragment = `
	uniform float uProgress;
	varying vec2 vUv;
	varying float vAlpha;
	varying float vHot;
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		float d = length(p);
		if (d > 1.0) discard;
		float glow = pow(1.0 - d, 2.2);
		vec3 cool = vec3(0.32, 0.62, 1.0);
		vec3 hot = vec3(0.78, 0.96, 1.0);
		vec3 white = vec3(1.0, 0.98, 1.0);
		vec3 col = mix(cool, hot, vHot);
		col = mix(col, white, smoothstep(0.72, 1.0, vHot) * (0.45 + 0.45 * uProgress));
		col = mix(col, vec3(1.0, 0.62, 0.82), uProgress * vHot * 0.28);
		gl_FragColor = vec4(col, glow * vAlpha);
	}
`;

const core_vertex = `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;

const core_fragment = `
	uniform float uProgress;
	uniform float uTime;
	varying vec2 vUv;
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		float d = length(p);
		if (d > 1.0) discard;
		float glow = pow(1.0 - d, 2.6);
		float angle = atan(p.y, p.x);
		float rays = 0.78 + 0.22 * sin(angle * 6.0 + uTime * 8.0 - d * 9.0);
		vec3 edge = vec3(0.30, 0.60, 1.0);
		vec3 mid = vec3(0.72, 0.93, 1.0);
		vec3 hot = vec3(1.0, 0.98, 1.0);
		vec3 col = mix(edge, mid, smoothstep(0.25, 0.8, 1.0 - d));
		col = mix(col, hot, smoothstep(0.55, 1.0, 1.0 - d));
		col = mix(col, vec3(1.0, 0.60, 0.80), uProgress * 0.38);
		float alpha = (glow * rays) * (0.18 + 0.82 * uProgress);
		gl_FragColor = vec4(col, alpha);
	}
`;

const hash = function(value) {
	let x = Math.sin(value * 12.9898 + 4.1414) * 43758.5453;
	return x - Math.floor(x);
};

export const CreateCannonCharge = function(renderer, entity) {

	let group = new THREE.Group();
	let phase_offset = (entity.position.x + entity.position.y) * 0.013;

	let count = 56;
	let base = new THREE.PlaneGeometry(1, 1);
	let geometry = new THREE.InstancedBufferGeometry();

	geometry.setAttribute("position", base.getAttribute("position"));
	geometry.setAttribute("uv", base.getAttribute("uv"));
	geometry.setIndex(base.getIndex());

	let orbits = new Float32Array(count * 4);
	let metas  = new Float32Array(count * 4);

	for (let i = 0; i < count; i++) {
		let seed = hash(i + 1.0 + phase_offset);
		let seed2 = hash(i * 3.17 + 7.3 + phase_offset);
		let seed3 = hash(i * 5.71 + 11.9 + phase_offset);
		let angle  = i * 2.39996;
		let radius = 46.0 + seed2 * 86.0;
		let height = (seed3 - 0.5) * 34.0;
		let speed  = 0.85 + seed * 0.95;
		orbits[i * 4 + 0] = angle;
		orbits[i * 4 + 1] = radius;
		orbits[i * 4 + 2] = height;
		orbits[i * 4 + 3] = speed;
		metas[i * 4 + 0] = seed3;
		metas[i * 4 + 1] = 3.0 + seed2 * 5.0;
		metas[i * 4 + 2] = seed * 0.72;
		metas[i * 4 + 3] = seed2;
	}

	let orbit_attr = new THREE.InstancedBufferAttribute(orbits, 4);
	let meta_attr  = new THREE.InstancedBufferAttribute(metas, 4);
	orbit_attr.setUsage(THREE.DynamicDrawUsage);
	meta_attr.setUsage(THREE.DynamicDrawUsage);
	geometry.setAttribute("iOrbit", orbit_attr);
	geometry.setAttribute("iMeta", meta_attr);
	geometry.instanceCount = count;

	let particle_material = new THREE.ShaderMaterial({
		vertexShader:   particle_vertex,
		fragmentShader: particle_fragment,
		uniforms: {
			uElapsed:  { value: 0.0 },
			uProgress: { value: 0.0 },
			uTime:     { value: 0.0 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   false,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});

	let particles = new THREE.Mesh(geometry, particle_material);
	particles.frustumCulled = false;
	particles.renderOrder   = 18;
	group.add(particles);

	let core_material = new THREE.ShaderMaterial({
		vertexShader:   core_vertex,
		fragmentShader: core_fragment,
		uniforms: {
			uProgress: { value: 0.0 },
			uTime:     { value: 0.0 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   false,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});
	let core = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), core_material);
	core.position.z = 5;
	core.frustumCulled = false;
	core.renderOrder   = 19;
	group.add(core);

	group.visible = false;
	group.userData.charge = {
		particles: particles,
		core:      core,
		particleMaterial: particle_material,
		coreMaterial:     core_material
	};

	return group;

};

export const UpdateCannonCharge = function(charge, entity, game) {

	let charging = entity.action === StarDestroyer.Actions.ChargeCannon && entity.events.charge !== null;
	let data = charge.userData.charge;

	if (charging === false) {
		charge.visible = false;
		data.particleMaterial.uniforms.uProgress.value = 0.0;
		data.particleMaterial.uniforms.uElapsed.value  = 0.0;
		data.coreMaterial.uniforms.uProgress.value     = 0.0;
		data.core.scale.set(1.0, 1.0, 1.0);
		return;
	}

	let duration = StarDestroyer.Durations.ChargeCannon;
	let remaining = entity.events.charge - (game.time || 0);
	let elapsed_seconds = Math.max(0.0, Math.min(duration, duration - remaining)) / 1000.0;
	let progress = Math.max(0.0, Math.min(1.0, elapsed_seconds / (duration / 1000.0)));
	let time = (game.time || 0) / 1000.0;

	charge.visible = true;

	data.particleMaterial.uniforms.uElapsed.value  = elapsed_seconds;
	data.particleMaterial.uniforms.uProgress.value = progress;
	data.particleMaterial.uniforms.uTime.value     = time;
	data.coreMaterial.uniforms.uProgress.value     = progress;
	data.coreMaterial.uniforms.uTime.value         = time;

	let pulse = 1.0 + Math.sin(time * (10.0 + progress * 12.0)) * (0.025 + progress * 0.06);
	let core_size = (8.0 + 38.0 * progress) * pulse;
	data.core.scale.set(core_size, core_size, 1.0);

};
