
import { GLTFLoader } from "../../vendor/three/loaders/GLTFLoader.js";
import { model_buffers } from "./model_buffers.mjs";

export const LoadModel = function(name, url) {

	return new Promise((resolve) => {

		let loader = new GLTFLoader();

		loader.load(
			url.toString(),
			(gltf) => {
				model_buffers[name] = gltf;
				resolve(gltf);
			},
			undefined,
			(error) => {
				console.warn("Model \"" + name + "\" could not be loaded, using sprite fallback.", error);
				resolve(null);
			}
		);

	});

};
