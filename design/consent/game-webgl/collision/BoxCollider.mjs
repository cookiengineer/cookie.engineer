
export const BoxCollider = function(width, height, depth, offset_x, offset_y, offset_z) {

	width    = typeof width    === "number" ? width    : 1;
	height   = typeof height   === "number" ? height   : 1;
	depth    = typeof depth    === "number" ? depth    : 1;
	offset_x = typeof offset_x === "number" ? offset_x : 0;
	offset_y = typeof offset_y === "number" ? offset_y : 0;
	offset_z = typeof offset_z === "number" ? offset_z : 0;

	this.type   = "box";
	this.width  = width;
	this.height = height;
	this.depth  = depth;
	this.offset = {
		x: offset_x,
		y: offset_y,
		z: offset_z
	};

};
