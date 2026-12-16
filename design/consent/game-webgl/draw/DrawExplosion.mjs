
import * as THREE from "../../vendor/three/three.module.js";
import { ExplosionColor } from "./ExplosionPalette.mjs";

const max_fireballs = 16;
const max_sparks    = 40;

const fire_vertex = `
	attribute vec3 iPosition;
	attribute float iSize;
	attribute float iTemp;
	attribute float iAlpha;
	attribute float iSeed;
	attribute float iRotation;
	uniform float uSizeScale;
	varying vec2 vUv;
	varying float vTemp;
	varying float vAlpha;
	varying float vSeed;
	void main() {
		vUv = uv;
		vTemp = iTemp;
		vAlpha = iAlpha;
		vSeed = iSeed;
		vec4 mv = modelViewMatrix * vec4(iPosition, 1.0);
		float c = cos(iRotation);
		float s = sin(iRotation);
		vec2 p = position.xy * iSize * uSizeScale;
		p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
		mv.xy += p;
		gl_Position = projectionMatrix * mv;
	}
`;

const fire_fragment = `
	uniform float uTime;
	varying vec2 vUv;
	varying float vTemp;
	varying float vAlpha;
	varying float vSeed;
	float hash21(vec2 p) {
		return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
	}
	float noise2(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		f = f * f * (3.0 - 2.0 * f);
		float a = hash21(i);
		float b = hash21(i + vec2(1.0, 0.0));
		float c = hash21(i + vec2(0.0, 1.0));
		float d = hash21(i + vec2(1.0, 1.0));
		return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
	}
	float fbm(vec2 p) {
		float v = 0.0;
		float a = 0.55;
		for (int i = 0; i < 3; i++) {
			v += a * noise2(p);
			p = p * 2.07 + vec2(1.7, 3.1);
			a *= 0.5;
		}
		return v;
	}
	vec3 ramp(float t) {
		t = clamp(t, 0.0, 1.0);
		vec3 c0 = vec3(1.000, 0.996, 0.933);
		vec3 c1 = vec3(1.000, 0.984, 0.765);
		vec3 c2 = vec3(0.996, 0.945, 0.216);
		vec3 c3 = vec3(0.996, 0.769, 0.114);
		vec3 c4 = vec3(0.996, 0.400, 0.114);
		vec3 c5 = vec3(0.980, 0.282, 0.137);
		vec3 c6 = vec3(0.957, 0.208, 0.165);
		vec3 c7 = vec3(0.784, 0.078, 0.153);
		if (t < 0.18) return mix(c0, c1, t / 0.18);
		if (t < 0.36) return mix(c1, c2, (t - 0.18) / 0.18);
		if (t < 0.52) return mix(c2, c3, (t - 0.36) / 0.16);
		if (t < 0.68) return mix(c3, c4, (t - 0.52) / 0.16);
		if (t < 0.82) return mix(c4, c5, (t - 0.68) / 0.14);
		if (t < 0.93) return mix(c5, c6, (t - 0.82) / 0.11);
		return mix(c6, c7, (t - 0.93) / 0.07);
	}
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		float r = length(p);
		if (r > 1.0) discard;
		vec2 q = p * 1.9 + vec2(vSeed * 3.17, vSeed * 1.31 + uTime * 0.35);
		float n = fbm(q + fbm(q * 1.37));
		float edge = smoothstep(1.0, 0.18, r + (n - 0.5) * 0.78);
		float temp = clamp(vTemp + r * 0.34 + (n - 0.5) * 0.28 - 0.08, 0.0, 1.0);
		vec3 col = ramp(temp);
		gl_FragColor = vec4(col, edge * vAlpha);
	}
`;

const smoke_fragment = `
	uniform float uTime;
	varying vec2 vUv;
	varying float vTemp;
	varying float vAlpha;
	varying float vSeed;
	float hash21(vec2 p) {
		return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
	}
	float noise2(vec2 p) {
		vec2 i = floor(p);
		vec2 f = fract(p);
		f = f * f * (3.0 - 2.0 * f);
		float a = hash21(i);
		float b = hash21(i + vec2(1.0, 0.0));
		float c = hash21(i + vec2(0.0, 1.0));
		float d = hash21(i + vec2(1.0, 1.0));
		return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
	}
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		float r = length(p);
		if (r > 1.0) discard;
		vec2 q = p * 1.5 + vec2(vSeed * 2.3, vSeed * 4.1 + uTime * 0.22);
		float n = noise2(q + noise2(q * 1.8));
		float edge = smoothstep(1.0, 0.12, r + (n - 0.5) * 0.55);
		float smoke = smoothstep(0.42, 0.78, vTemp) * (1.0 - smoothstep(0.92, 1.0, vTemp));
		vec3 col = mix(vec3(0.19, 0.085, 0.07), vec3(0.055, 0.045, 0.055), n);
		gl_FragColor = vec4(col, edge * smoke * vAlpha * 0.34);
	}
`;

const spark_vertex = `
	attribute vec3 iPosition;
	attribute vec2 iSize;
	attribute float iAngle;
	attribute vec3 iColor;
	attribute float iAlpha;
	varying vec2 vUv;
	varying vec3 vColor;
	varying float vAlpha;
	void main() {
		vUv = uv;
		vColor = iColor;
		vAlpha = iAlpha;
		vec4 mv = modelViewMatrix * vec4(iPosition, 1.0);
		float c = cos(iAngle);
		float s = sin(iAngle);
		vec2 p = position.xy * iSize;
		p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
		mv.xy += p;
		gl_Position = projectionMatrix * mv;
	}
`;

const spark_fragment = `
	varying vec2 vUv;
	varying vec3 vColor;
	varying float vAlpha;
	void main() {
		vec2 p = vUv * 2.0 - 1.0;
		float across = smoothstep(1.0, 0.0, abs(p.y));
		float along  = smoothstep(1.0, 0.0, abs(p.x));
		float hot    = smoothstep(0.5, 0.0, abs(p.y));
		vec3 col = mix(vColor, vec3(1.0, 0.97, 0.80), hot * 0.55);
		gl_FragColor = vec4(col, across * along * vAlpha);
	}
`;

const makeQuadGeometry = (max_instances, attributes) => {

	let geometry = new THREE.InstancedBufferGeometry();

	geometry.setAttribute("position", new THREE.Float32BufferAttribute([
		-0.5, -0.5, 0.0,
		 0.5, -0.5, 0.0,
		 0.5,  0.5, 0.0,
		-0.5,  0.5, 0.0
	], 3));
	geometry.setAttribute("uv", new THREE.Float32BufferAttribute([
		0.0, 0.0,
		1.0, 0.0,
		1.0, 1.0,
		0.0, 1.0
	], 2));
	geometry.setIndex([ 0, 1, 2, 0, 2, 3 ]);

	for (let a = 0; a < attributes.length; a++) {
		let item = attributes[a];
		let array = new Float32Array(max_instances * item.size);
		if (item.dynamic === true) {
			let attr = new THREE.InstancedBufferAttribute(array, item.size);
			attr.setUsage(THREE.DynamicDrawUsage);
			geometry.setAttribute(item.name, attr);
		} else {
			geometry.setAttribute(item.name, new THREE.InstancedBufferAttribute(array, item.size));
		}
	}

	geometry.instanceCount = 0;
	return geometry;

};

export const CreateExplosionView = function(renderer, entity) {

	let group = new THREE.Group();
	let time  = { value: 0.0 };

	let fire_geometry = makeQuadGeometry(max_fireballs, [
		{ name: "iPosition", size: 3, dynamic: true },
		{ name: "iSize",     size: 1, dynamic: true },
		{ name: "iTemp",     size: 1, dynamic: true },
		{ name: "iAlpha",    size: 1, dynamic: true },
		{ name: "iSeed",     size: 1, dynamic: true },
		{ name: "iRotation", size: 1, dynamic: true }
	]);

	let fire_material = new THREE.ShaderMaterial({
		vertexShader:   fire_vertex,
		fragmentShader: fire_fragment,
		uniforms: {
			uTime:      time,
			uSizeScale: { value: 1.0 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   true,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});
	let fire_mesh = new THREE.Mesh(fire_geometry, fire_material);
	fire_mesh.frustumCulled = false;
	fire_mesh.renderOrder   = 20;
	group.add(fire_mesh);

	let smoke_geometry = makeQuadGeometry(max_fireballs, [
		{ name: "iPosition", size: 3, dynamic: true },
		{ name: "iSize",     size: 1, dynamic: true },
		{ name: "iTemp",     size: 1, dynamic: true },
		{ name: "iAlpha",    size: 1, dynamic: true },
		{ name: "iSeed",     size: 1, dynamic: true },
		{ name: "iRotation", size: 1, dynamic: true }
	]);

	let smoke_material = new THREE.ShaderMaterial({
		vertexShader:   fire_vertex,
		fragmentShader: smoke_fragment,
		uniforms: {
			uTime:      time,
			uSizeScale: { value: 1.35 }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   true,
		blending:    THREE.NormalBlending,
		side:        THREE.DoubleSide
	});
	let smoke_mesh = new THREE.Mesh(smoke_geometry, smoke_material);
	smoke_mesh.frustumCulled = false;
	smoke_mesh.renderOrder   = 21;
	group.add(smoke_mesh);

	let spark_geometry = makeQuadGeometry(max_sparks, [
		{ name: "iPosition", size: 3, dynamic: true },
		{ name: "iSize",     size: 2, dynamic: true },
		{ name: "iAngle",    size: 1, dynamic: true },
		{ name: "iColor",    size: 3, dynamic: true },
		{ name: "iAlpha",    size: 1, dynamic: true }
	]);

	let spark_material = new THREE.ShaderMaterial({
		vertexShader:   spark_vertex,
		fragmentShader: spark_fragment,
		transparent: true,
		depthWrite:  false,
		depthTest:   true,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});
	let spark_mesh = new THREE.Mesh(spark_geometry, spark_material);
	spark_mesh.frustumCulled = false;
	spark_mesh.renderOrder   = 22;
	group.add(spark_mesh);

	let shock_geometry = new THREE.RingGeometry(0.94, 1.0, 64);
	let shock_material = new THREE.MeshBasicMaterial({
		color:       0xfec41d,
		transparent: true,
		opacity:     0.8,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide,
		depthTest:   true,
		depthWrite:  false,
		toneMapped:  false
	});
	let shock_mesh = new THREE.Mesh(shock_geometry, shock_material);
	shock_mesh.position.set(entity.position.x, -entity.position.y, 1.5);
	shock_mesh.frustumCulled = false;
	shock_mesh.renderOrder   = 19;
	group.add(shock_mesh);

	group.userData.explosion = {
		time:           time,
		fireGeometry:   fire_geometry,
		smokeGeometry:  smoke_geometry,
		sparkGeometry:  spark_geometry,
		shockwave:      shock_mesh
	};

	return group;

};

export const UpdateExplosionView = function(view, entity, game, delta) {

	let data = view.userData.explosion;
	data.time.value = (game.time || 0) / 1000.0;

	let particles = entity.particles;
	let fire_geometry = data.fireGeometry;
	let smoke_geometry = data.smokeGeometry;

	let f_pos  = fire_geometry.getAttribute("iPosition");
	let f_size = fire_geometry.getAttribute("iSize");
	let f_temp = fire_geometry.getAttribute("iTemp");
	let f_alph = fire_geometry.getAttribute("iAlpha");
	let f_seed = fire_geometry.getAttribute("iSeed");
	let f_rot  = fire_geometry.getAttribute("iRotation");

	let s_pos  = smoke_geometry.getAttribute("iPosition");
	let s_size = smoke_geometry.getAttribute("iSize");
	let s_temp = smoke_geometry.getAttribute("iTemp");
	let s_alph = smoke_geometry.getAttribute("iAlpha");
	let s_seed = smoke_geometry.getAttribute("iSeed");
	let s_rot  = smoke_geometry.getAttribute("iRotation");

	let count = Math.min(particles.length, max_fireballs);

	for (let p = 0; p < count; p++) {

		let particle = particles[p];
		let life_pct = Math.max(0.0, Math.min(1.0, particle.life / particle.maxlife));
		let temp     = Math.max(0.0, Math.min(1.0, 0.06 + particle.age * 0.90));
		let size     = particle.r * 2.05;
		let alpha    = Math.min(1.0, life_pct * 1.55) * Math.min(1.0, 0.35 + particle.age * 8.0) * 0.80;

		let px = particle.x;
		let py = -particle.y;
		let pz = particle.z + 2.0;

		f_pos.setXYZ(p, px, py, pz);
		f_size.setX(p, size);
		f_temp.setX(p, temp);
		f_alph.setX(p, alpha);
		f_seed.setX(p, particle.seed);
		f_rot.setX(p, particle.angle);

		s_pos.setXYZ(p, px, py, pz - 0.5);
		s_size.setX(p, size);
		s_temp.setX(p, temp);
		s_alph.setX(p, alpha);
		s_seed.setX(p, particle.seed);
		s_rot.setX(p, particle.angle);
	}

	fire_geometry.instanceCount = count;
	smoke_geometry.instanceCount = count;

	for (let name of [ "iPosition", "iSize", "iTemp", "iAlpha", "iSeed", "iRotation" ]) {
		fire_geometry.getAttribute(name).needsUpdate = true;
		smoke_geometry.getAttribute(name).needsUpdate = true;
	}

	let sparks = entity.sparks;
	let spark_geometry = data.sparkGeometry;
	let sp_pos   = spark_geometry.getAttribute("iPosition");
	let sp_size  = spark_geometry.getAttribute("iSize");
	let sp_angle = spark_geometry.getAttribute("iAngle");
	let sp_color = spark_geometry.getAttribute("iColor");
	let sp_alph  = spark_geometry.getAttribute("iAlpha");
	let spark_count = Math.min(sparks.length, max_sparks);

	for (let s = 0; s < spark_count; s++) {

		let spark = sparks[s];
		let life_pct = Math.max(0.0, Math.min(1.0, spark.life / spark.maxlife));
		let age      = 1.0 - life_pct;
		let speed    = Math.hypot(spark.vx, spark.vy);
		let color    = ExplosionColor(0.10 + age * 0.82);
		let length   = spark.length + speed * 0.045;

		sp_pos.setXYZ(s, spark.x, -spark.y, spark.z + 2.0);
		sp_size.setXY(s, length, spark.width);
		sp_angle.setX(s, Math.atan2(-spark.vy, spark.vx));
		sp_color.setXYZ(s, color[0] / 255.0, color[1] / 255.0, color[2] / 255.0);
		sp_alph.setX(s, life_pct * 0.95 * 0.80);
	}

	spark_geometry.instanceCount = spark_count;
	for (let name of [ "iPosition", "iSize", "iAngle", "iColor", "iAlpha" ]) {
		spark_geometry.getAttribute(name).needsUpdate = true;
	}

	let shock = data.shockwave;
	let wave = entity.shockwave;

	if (wave.life > 0.0) {
		let progress = 1.0 - wave.life / wave.maxlife;
		let color    = ExplosionColor(0.25 + progress * 0.50);
		shock.visible = true;
		shock.position.set(entity.position.x, -entity.position.y, 1.5);
		shock.scale.set(wave.radius, wave.radius, 1);
		shock.material.opacity = Math.pow(1.0 - progress, 0.60) * 0.72;
		shock.material.color.setRGB(color[0] / 255.0, color[1] / 255.0, color[2] / 255.0, THREE.SRGBColorSpace);
	} else {
		shock.visible = false;
	}

};
