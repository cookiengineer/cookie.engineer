
import { model_buffers } from "./model_buffers.mjs";

export const GetModel = function(name) {

	if (typeof name === "string" && model_buffers[name] !== undefined) {
		return model_buffers[name];
	}

	return null;

};
