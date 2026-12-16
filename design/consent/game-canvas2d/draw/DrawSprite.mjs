
import * as THREE from "../../vendor/three/three.module.js";

const textures = new WeakMap();

export const GetSpriteTexture = function(renderer, image, options) {

	options = typeof options === "object" && options !== null ? options : {};

	let cache_key = options.key || null;

	if (cache_key !== null && renderer.sprite_textures.has(cache_key) === true) {
		return renderer.sprite_textures.get(cache_key);
	}

	let texture = textures.get(image) || null;

	if (texture === null) {
		texture = new THREE.Texture(image);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.minFilter    = THREE.LinearFilter;
		texture.magFilter    = THREE.LinearFilter;
		texture.generateMipmaps = false;
		texture.needsUpdate  = true;
		textures.set(image, texture);
	}

	if (typeof options.sprite_x === "number" && typeof options.sprite_y === "number") {

		let width  = options.sprite_width  || 128;
		let height = options.sprite_height || 128;
		let image_width  = options.image_width  || image.width;
		let image_height = options.image_height || image.height;

		texture = texture.clone();
		texture.repeat.set(width / image_width, height / image_height);
		texture.offset.set(
			options.sprite_x / image_width,
			1.0 - ((options.sprite_y + height) / image_height)
		);
		texture.needsUpdate = true;

		if (cache_key !== null) {
			renderer.sprite_textures.set(cache_key, texture);
		}

	}

	return texture;

};

export const DrawSprite = function(renderer, image, width, height, options) {

	options = typeof options === "object" && options !== null ? options : {};

	let texture  = GetSpriteTexture(renderer, image, options);
	let material = new THREE.MeshStandardMaterial({
		map:         texture,
		transparent: true,
		depthWrite:  false,
		side:        THREE.DoubleSide,
		roughness:   1.0,
		metalness:   0.0,
		toneMapped:  false
	});

	let geometry = new THREE.PlaneGeometry(width, height);
	let mesh     = new THREE.Mesh(geometry, material);

	mesh.position.z = typeof options.z === "number" ? options.z : 1;

	if (typeof options.opacity === "number") {
		material.opacity = options.opacity;
	}

	if (typeof options.blending === "number") {
		material.blending = options.blending;
	}

	mesh.userData.kind = "sprite";

	return mesh;

};
