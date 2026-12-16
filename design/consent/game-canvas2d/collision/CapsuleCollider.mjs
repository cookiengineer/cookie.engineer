
export const CapsuleCollider = function(length, radius, offset_x, offset_y, offset_z) {

	length   = typeof length   === "number" ? length   : 1;
	radius   = typeof radius   === "number" ? radius   : 1;
	offset_x = typeof offset_x === "number" ? offset_x : 0;
	offset_y = typeof offset_y === "number" ? offset_y : 0;
	offset_z = typeof offset_z === "number" ? offset_z : 0;

	// The capsule starts at its local offset and extends along local +X.
	this.type   = "capsule";
	this.length = length;
	this.radius = radius;
	this.offset = {
		x: offset_x,
		y: offset_y,
		z: offset_z
	};

};
