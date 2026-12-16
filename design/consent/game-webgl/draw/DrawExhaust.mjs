
import * as THREE from "../../vendor/three/three.module.js";

const flame_vertex = `
	uniform float uTime;
	uniform float uSeed;
	uniform float uLength;
	uniform float uWidth;
	uniform float uThrust;
	varying vec2 vUv;
	void main() {
		vUv = uv;
		float t = uv.y;
		float flicker = sin(t * 11.0 - uTime * 26.0 + uSeed) * 0.13
		              + sin(t * 19.0 - uTime * 43.0 + uSeed * 1.7) * 0.06;
		float radius_scale = uWidth * (0.72 + 0.50 * uThrust) * (1.0 + flicker * (0.35 + 0.65 * uThrust));
		vec3 p = position;
		p.x *= radius_scale;
		p.z *= radius_scale;
		p.y *= uLength * (0.30 + 0.85 * uThrust);
		p.x += sin(uTime * 35.0 + uSeed + t * 9.0) * uLength * 0.03 * t * (0.3 + 0.7 * uThrust);
		p.z += cos(uTime * 31.0 + uSeed * 1.3 + t * 7.0) * uLength * 0.025 * t * (0.3 + 0.7 * uThrust);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	}
`;

const flame_fragment = `
	uniform vec3 uHot;
	uniform vec3 uMid;
	uniform vec3 uCool;
	uniform float uTime;
	uniform float uSeed;
	uniform float uThrust;
	uniform float uOpacity;
	varying vec2 vUv;
	void main() {
		float t = vUv.y;
		float pulse = 0.86 + 0.14 * sin(uTime * 29.0 - t * 14.0 + uSeed * 2.1);
		vec3 col = mix(uHot, uMid, smoothstep(0.0, 0.35, t));
		col = mix(col, uCool, smoothstep(0.25, 1.0, t));
		float alpha = (1.0 - smoothstep(0.45, 1.0, t)) * pulse * (0.55 + 0.45 * uThrust);
		alpha += 0.05 * sin(t * 22.0 - uTime * 40.0 + uSeed) * (1.0 - t);
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0) * uOpacity);
	}
`;

const createFlameGeometry = function() {

	let sides = 10;
	let rings = 14;
	let verts = [];
	let uvs = [];
	let indices = [];

	for (let r = 0; r <= rings; r++) {
		let t = r / rings;
		let radius = 0.32 * Math.pow(1.0 - t, 0.75) * (0.9 + 0.15 * Math.sin(t * Math.PI));
		for (let s = 0; s < sides; s++) {
			let angle = (s / sides) * Math.PI * 2;
			verts.push(Math.cos(angle) * radius, -t, Math.sin(angle) * radius);
			uvs.push(s / sides, t);
		}
	}

	for (let r = 0; r < rings; r++) {
		for (let s = 0; s < sides; s++) {
			let n = (s + 1) % sides;
			let a = r * sides + s;
			let b = r * sides + n;
			let c = (r + 1) * sides + n;
			let d = (r + 1) * sides + s;
			indices.push(a, b, d, b, c, d);
		}
	}

	let geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
	geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
	geometry.setIndex(indices);
	return geometry;

};

const rgb = function(r, g, b) {
	return new THREE.Color().setRGB(r / 255.0, g / 255.0, b / 255.0);
};

const createMaterial = function(colors, opacity, seed, time) {

	return new THREE.ShaderMaterial({
		vertexShader:   flame_vertex,
		fragmentShader: flame_fragment,
		uniforms: {
			uHot:     { value: rgb(colors[0][0], colors[0][1], colors[0][2]) },
			uMid:     { value: rgb(colors[1][0], colors[1][1], colors[1][2]) },
			uCool:    { value: rgb(colors[2][0], colors[2][1], colors[2][2]) },
			uTime:    time,
			uSeed:    { value: seed },
			uLength:  { value: 70.0 },
			uWidth:   { value: 14.0 },
			uThrust:  { value: 0.625 },
			uOpacity: { value: opacity }
		},
		transparent: true,
		depthWrite:  false,
		depthTest:   true,
		blending:    THREE.AdditiveBlending,
		side:        THREE.DoubleSide
	});

};

export const CreateExhaustEmitter = function(anchor, seed) {

	let group = new THREE.Group();
	group.position.copy(anchor);

	let time = { value: 0.0 };
	let geometry = createFlameGeometry();
	let outer_material = createMaterial([ [ 127, 231, 255 ], [ 47, 155, 255 ], [ 21, 60, 255 ] ], 0.52, seed, time);
	let inner_material = createMaterial([ [ 232, 251, 255 ], [ 140, 238, 255 ], [ 47, 125, 255 ] ], 0.90, seed + 13.7, time);

	outer_material.uniforms.uLength.value = 74.0;
	outer_material.uniforms.uWidth.value  = 14.0;
	inner_material.uniforms.uLength.value = 52.0;
	inner_material.uniforms.uWidth.value  = 8.0;

	let outer = new THREE.Mesh(geometry, outer_material);
	outer.frustumCulled = false;
	outer.renderOrder   = 15;
	group.add(outer);

	let inner = new THREE.Mesh(geometry, inner_material);
	inner.frustumCulled = false;
	inner.renderOrder   = 16;
	group.add(inner);

	group.userData.exhaust = {
		time:      time,
		materials: [ outer_material, inner_material ]
	};

	return group;

};

export const UpdateExhaustEmitter = function(emitter, thrust, time) {

	let data = emitter.userData.exhaust;

	data.time.value = time;

	for (let m = 0; m < data.materials.length; m++) {
		let material = data.materials[m];
		material.uniforms.uTime.value   = time;
		material.uniforms.uThrust.value = thrust;
	}

};
