
import {
	BufferAttribute,
	BufferGeometry,
	ClampToEdgeWrapping,
	DoubleSide,
	FrontSide,
	Group,
	LinearFilter,
	LinearMipmapLinearFilter,
	LinearMipmapNearestFilter,
	LinearSRGBColorSpace,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	MirroredRepeatWrapping,
	NearestFilter,
	NearestMipmapLinearFilter,
	NearestMipmapNearestFilter,
	RepeatWrapping,
	SRGBColorSpace,
	Texture
} from "../Three.js";

const COMPONENT_TYPES = {
	5120: Int8Array,
	5121: Uint8Array,
	5122: Int16Array,
	5123: Uint16Array,
	5125: Uint32Array,
	5126: Float32Array
};

const TYPE_SIZES = {
	SCALAR: 1,
	VEC2: 2,
	VEC3: 3,
	VEC4: 4,
	MAT2: 4,
	MAT3: 9,
	MAT4: 16
};

const WRAP_MODES = {
	33071: ClampToEdgeWrapping,
	33648: MirroredRepeatWrapping,
	10497: RepeatWrapping
};

const FILTER_MODES = {
	9728: NearestFilter,
	9729: LinearFilter,
	9984: NearestMipmapNearestFilter,
	9985: LinearMipmapNearestFilter,
	9986: NearestMipmapLinearFilter,
	9987: LinearMipmapLinearFilter
};

export const GLBLoader = function() {};

GLBLoader.prototype = {

	load: function(url, onLoad, onProgress, onError) {

		fetch(url.toString(), {
			credentials: "same-origin"
		}).then((response) => {

			if (response.ok === false) {
				throw new Error("Failed to load " + url + ": " + response.status);
			}

			return response.arrayBuffer();

		}).then((buffer) => {
			return this.parse(buffer);
		}).then((gltf) => {
			if (typeof onLoad === "function") {
				onLoad(gltf);
			}
		}).catch((err) => {
			if (typeof onError === "function") {
				onError(err);
			}
		});

	},

	parse: function(arrayBuffer) {

		let view = new DataView(arrayBuffer);
		if (view.getUint32(0, true) !== 0x46546c67) {
			throw new Error("Invalid GLB header");
		}

		let offset = 12;
		let json = null;
		let binary = null;
		let total = view.byteLength;

		while (offset + 8 <= total) {

			let length = view.getUint32(offset, true);
			let type   = view.getUint32(offset + 4, true);
			let start  = offset + 8;

			if (type === 0x4e4f534a) {
				let text = new TextDecoder().decode(new Uint8Array(arrayBuffer, start, length));
				json = JSON.parse(text);
			} else if (type === 0x004e4942) {
				binary = new Uint8Array(arrayBuffer, start, length);
			}

			offset = start + length;

		}

		if (json === null) {
			throw new Error("GLB does not contain a JSON chunk");
		}

		return this.build(json, binary);

	},

	readBufferView: function(json, binary, index) {

		let bufferView = json.bufferViews[index];
		let buffer = json.buffers[bufferView.buffer];
		let source = binary;

		if (buffer.uri !== undefined) {
			if (buffer.uri.startsWith("data:")) {
				let base64 = buffer.uri.split(",")[1];
				let raw = atob(base64);
				source = new Uint8Array(raw.length);
				for (let i = 0; i < raw.length; i++) {
					source[i] = raw.charCodeAt(i);
				}
			}
		}

		let start = bufferView.byteOffset || 0;
		return source.subarray(start, start + bufferView.byteLength);

	},

	readAccessor: function(json, binary, index) {

		let accessor = json.accessors[index];
		let bufferView = json.bufferViews[accessor.bufferView];
		let bytes = this.readBufferView(json, binary, accessor.bufferView);
		let source = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
		let data = new DataView(source);
		let ArrayType = COMPONENT_TYPES[accessor.componentType];
		let itemSize = TYPE_SIZES[accessor.type];
		let count = accessor.count;
		let stride = bufferView.byteStride || itemSize * ArrayType.BYTES_PER_ELEMENT;
		let accessorOffset = accessor.byteOffset || 0;
		let result = new ArrayType(count * itemSize);

		for (let i = 0; i < count; i++) {
			for (let j = 0; j < itemSize; j++) {
				let at = accessorOffset + i * stride + j * ArrayType.BYTES_PER_ELEMENT;
				let value;
				switch (accessor.componentType) {
					case 5120: value = data.getInt8(at); break;
					case 5121: value = data.getUint8(at); break;
					case 5122: value = data.getInt16(at, true); break;
					case 5123: value = data.getUint16(at, true); break;
					case 5125: value = data.getUint32(at, true); break;
					default:   value = data.getFloat32(at, true); break;
				}
				result[i * itemSize + j] = value;
			}
		}

		return {
			array: result,
			itemSize: itemSize,
			normalized: accessor.normalized === true
		};

	},

	loadImage: function(json, binary, imageIndex) {

		let image = json.images[imageIndex];
		let bytes = this.readBufferView(json, binary, image.bufferView);
		let blob = new Blob([bytes], { type: image.mimeType || "image/png" });
		let url = URL.createObjectURL(blob);

		return new Promise((resolve, reject) => {

			let element = new Image();
			element.onload = () => {
				URL.revokeObjectURL(url);
				resolve(element);
			};
			element.onerror = (err) => {
				URL.revokeObjectURL(url);
				reject(err);
			};
			element.src = url;

		});

	},

	buildTexture: function(json, image, index) {

		let sampler = json.samplers && json.samplers[index] !== undefined ? json.samplers[index] : {};
		let texture = new Texture(image);
		texture.name = json.textures && json.textures[index] && json.textures[index].name ? json.textures[index].name : "Texture" + index;
		texture.flipY = false;
		texture.colorSpace = SRGBColorSpace;
		texture.wrapS = WRAP_MODES[sampler.wrapS] || RepeatWrapping;
		texture.wrapT = WRAP_MODES[sampler.wrapT] || RepeatWrapping;
		texture.magFilter = FILTER_MODES[sampler.magFilter] || LinearFilter;
		texture.minFilter = FILTER_MODES[sampler.minFilter] || LinearMipmapLinearFilter;
		texture.needsUpdate = true;
		return texture;

	},

	buildMaterial: function(json, textures, index) {

		let source = json.materials && json.materials[index] ? json.materials[index] : {};
		let pbr = source.pbrMetallicRoughness || {};
		let material = new MeshStandardMaterial();
		material.name = source.name || "Material" + index;
		let color = pbr.baseColorFactor || [ 1, 1, 1, 1 ];
		material.color.setRGB(color[0], color[1], color[2], LinearSRGBColorSpace);
		material.roughness = pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 1.0;
		material.metalness = pbr.metallicFactor !== undefined ? pbr.metallicFactor : 1.0;
		let emissive = source.emissiveFactor || [ 0, 0, 0 ];
		material.emissive.setRGB(emissive[0], emissive[1], emissive[2], LinearSRGBColorSpace);
		if (source.extensions && source.extensions.KHR_materials_emissive_strength) {
			material.emissiveIntensity = source.extensions.KHR_materials_emissive_strength.emissiveStrength;
		}
		if (pbr.baseColorTexture && pbr.baseColorTexture.index !== undefined) {
			material.map = textures[pbr.baseColorTexture.index] || null;
		}
		if (source.doubleSided === true) {
			material.side = DoubleSide;
		} else {
			material.side = FrontSide;
		}
		if (source.alphaMode === "BLEND") {
			material.transparent = true;
			material.opacity = color[3];
		} else if (source.alphaMode === "MASK") {
			material.alphaTest = source.alphaCutoff !== undefined ? source.alphaCutoff : 0.5;
			material.opacity = color[3];
		} else {
			material.opacity = color[3];
		}
		return material;

	},

	buildGeometry: function(json, binary, primitive) {

		let geometry = new BufferGeometry();
		let attributes = primitive.attributes || {};

		if (attributes.POSITION !== undefined) {
			let data = this.readAccessor(json, binary, attributes.POSITION);
			geometry.setAttribute("position", new BufferAttribute(data.array, data.itemSize, data.normalized));
		}
		if (attributes.NORMAL !== undefined) {
			let data = this.readAccessor(json, binary, attributes.NORMAL);
			geometry.setAttribute("normal", new BufferAttribute(data.array, data.itemSize, data.normalized));
		}
		if (attributes.TEXCOORD_0 !== undefined) {
			let data = this.readAccessor(json, binary, attributes.TEXCOORD_0);
			geometry.setAttribute("uv", new BufferAttribute(data.array, data.itemSize, data.normalized));
		}
		if (attributes.TANGENT !== undefined) {
			let data = this.readAccessor(json, binary, attributes.TANGENT);
			geometry.setAttribute("tangent", new BufferAttribute(data.array, data.itemSize, data.normalized));
		}
		if (attributes.COLOR_0 !== undefined) {
			let data = this.readAccessor(json, binary, attributes.COLOR_0);
			geometry.setAttribute("color", new BufferAttribute(data.array, data.itemSize, data.normalized));
		}
		if (primitive.indices !== undefined) {
			let data = this.readAccessor(json, binary, primitive.indices);
			geometry.setIndex(new BufferAttribute(data.array, 1));
		}
		return geometry;

	},

	buildMesh: function(json, binary, materials, meshIndex) {

		let source = json.meshes[meshIndex];
		let primitives = source.primitives || [];
		let objects = [];

		for (let p = 0; p < primitives.length; p++) {
			let primitive = primitives[p];
			if (primitive.mode !== undefined && primitive.mode !== 4) {
				continue;
			}
			let geometry = this.buildGeometry(json, binary, primitive);
			let material = primitive.material !== undefined ? materials[primitive.material] : new MeshStandardMaterial();
			let mesh = new Mesh(geometry, material);
			mesh.name = source.name || ("Mesh" + meshIndex);
			if (primitives.length > 1) {
				mesh.name += "_" + p;
			}
			objects.push(mesh);
		}

		if (objects.length === 1) {
			return objects[0];
		}

		let group = new Group();
		group.name = source.name || ("Mesh" + meshIndex);
		for (let object of objects) {
			group.add(object);
		}
		return group;

	},

	buildNode: function(json, binary, meshes, nodeIndex, cache) {

		if (cache[nodeIndex] !== undefined) {
			return cache[nodeIndex];
		}

		let source = json.nodes[nodeIndex];
		let object;

		if (source.mesh !== undefined) {
			object = meshes[source.mesh];
		} else {
			object = new Group();
		}

		object.name = source.name || ("Node" + nodeIndex);

		if (source.matrix !== undefined) {
			object.applyMatrix4(new Matrix4().fromArray(source.matrix));
		} else {
			if (source.translation !== undefined) {
				object.position.fromArray(source.translation);
			}
			if (source.rotation !== undefined) {
				object.quaternion.fromArray(source.rotation);
			}
			if (source.scale !== undefined) {
				object.scale.fromArray(source.scale);
			}
		}

		cache[nodeIndex] = object;

		if (source.children !== undefined) {
			for (let child of source.children) {
				object.add(this.buildNode(json, binary, meshes, child, cache));
			}
		}

		return object;

	},

	build: async function(json, binary) {

		let images = [];
		if (json.images !== undefined) {
			for (let i = 0; i < json.images.length; i++) {
				images[i] = await this.loadImage(json, binary, i);
			}
		}

		let textures = [];
		if (json.textures !== undefined) {
			for (let i = 0; i < json.textures.length; i++) {
				let source = json.textures[i].source !== undefined ? json.textures[i].source : 0;
				textures[i] = this.buildTexture(json, images[source], i);
			}
		}

		let materials = [];
		if (json.materials !== undefined) {
			for (let i = 0; i < json.materials.length; i++) {
				materials[i] = this.buildMaterial(json, textures, i);
			}
		}

		let meshes = [];
		if (json.meshes !== undefined) {
			for (let i = 0; i < json.meshes.length; i++) {
				meshes[i] = this.buildMesh(json, binary, materials, i);
			}
		}

		let sceneSource = json.scenes && json.scenes[json.scene || 0] ? json.scenes[json.scene || 0] : { nodes: [] };
		let scene = new Group();
		scene.name = sceneSource.name || "Scene";
		let cache = {};
		if (sceneSource.nodes !== undefined) {
			for (let node of sceneSource.nodes) {
				scene.add(this.buildNode(json, binary, meshes, node, cache));
			}
		}

		return {
			scene: scene,
			scenes: [ scene ],
			animations: [],
			asset: json.asset || {}
		};

	}

};
