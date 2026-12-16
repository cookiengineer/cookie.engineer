
const TransformPoint = (point, transform) => {

	let rad = (transform.angle || 0) * (Math.PI / 180);
	let cos = Math.cos(rad);
	let sin = Math.sin(rad);

	return {
		x: transform.position.x + (point.x * cos - point.y * sin),
		y: transform.position.y + (point.x * sin + point.y * cos),
		z: (transform.position.z || 0) + (point.z || 0)
	};

};

const InversePoint = (point, transform) => {

	let rad = (transform.angle || 0) * (Math.PI / 180);
	let cos = Math.cos(rad);
	let sin = Math.sin(rad);
	let dx  = point.x - transform.position.x;
	let dy  = point.y - transform.position.y;

	return {
		x:  dx * cos + dy * sin,
		y: -dx * sin + dy * cos,
		z:  point.z - (transform.position.z || 0)
	};

};

const ColliderCenter = (collider, transform) => {

	return TransformPoint(collider.offset, transform);

};

const ColliderEnd = (collider, transform) => {

	return TransformPoint({
		x: collider.offset.x + collider.length,
		y: collider.offset.y,
		z: collider.offset.z
	}, transform);

};

const SphereToSphere = (a, transform_a, b, transform_b) => {

	let pa = ColliderCenter(a, transform_a);
	let pb = ColliderCenter(b, transform_b);
	let dx = pa.x - pb.x;
	let dy = pa.y - pb.y;
	let dz = pa.z - pb.z;
	let r  = a.radius + b.radius;

	return (dx * dx + dy * dy + dz * dz) <= (r * r);

};

const SphereToBox = (a, transform_a, b, transform_b) => {

	let pa = ColliderCenter(a, transform_a);
	let pb = ColliderCenter(b, transform_b);
	let dx = pa.x - pb.x;
	let dy = pa.y - pb.y;
	let dz = pa.z - pb.z;
	let rad = (transform_b.angle || 0) * (Math.PI / 180);
	let cos = Math.cos(rad);
	let sin = Math.sin(rad);
	let lx  =  dx * cos + dy * sin;
	let ly  = -dx * sin + dy * cos;
	let lz  =  dz;
	let hx  = b.width  / 2;
	let hy  = b.height / 2;
	let hz  = b.depth  / 2;

	let cx = Math.max(-hx, Math.min(lx, hx));
	let cy = Math.max(-hy, Math.min(ly, hy));
	let cz = Math.max(-hz, Math.min(lz, hz));
	let ddx = lx - cx;
	let ddy = ly - cy;
	let ddz = lz - cz;

	return (ddx * ddx + ddy * ddy + ddz * ddz) <= (a.radius * a.radius);

};

const PointToBoxDistanceSquared = (px, py, pz, hx, hy, hz) => {

	let dx = Math.max(Math.abs(px) - hx, 0);
	let dy = Math.max(Math.abs(py) - hy, 0);
	let dz = Math.max(Math.abs(pz) - hz, 0);

	return dx * dx + dy * dy + dz * dz;

};

const SegmentToBoxDistanceSquared = (start, end, hx, hy, hz) => {

	// Squared distance from a segment to an AABB is convex along the segment.
	let low  = 0;
	let high = 1;

	for (let i = 0; i < 48; i++) {

		let a = low + (high - low) / 3;
		let b = high - (high - low) / 3;
		let da = PointToBoxDistanceSquared(
			start.x + (end.x - start.x) * a,
			start.y + (end.y - start.y) * a,
			start.z + (end.z - start.z) * a,
			hx, hy, hz
		);
		let db = PointToBoxDistanceSquared(
			start.x + (end.x - start.x) * b,
			start.y + (end.y - start.y) * b,
			start.z + (end.z - start.z) * b,
			hx, hy, hz
		);

		if (da < db) {
			high = b;
		} else {
			low = a;
		}

	}

	let t = (low + high) / 2;

	return PointToBoxDistanceSquared(
		start.x + (end.x - start.x) * t,
		start.y + (end.y - start.y) * t,
		start.z + (end.z - start.z) * t,
		hx, hy, hz
	);

};

const CapsuleToSphere = (a, transform_a, b, transform_b) => {

	let start = ColliderCenter(a, transform_a);
	let end   = ColliderEnd(a, transform_a);
	let p     = ColliderCenter(b, transform_b);
	let dx    = end.x - start.x;
	let dy    = end.y - start.y;
	let dz    = end.z - start.z;
	let len2  = dx * dx + dy * dy + dz * dz;
	let t     = 0;

	if (len2 > 0.0000001) {
		t = ((p.x - start.x) * dx + (p.y - start.y) * dy + (p.z - start.z) * dz) / len2;
		t = Math.max(0, Math.min(1, t));
	}

	let cx = start.x + dx * t;
	let cy = start.y + dy * t;
	let cz = start.z + dz * t;
	let ex = p.x - cx;
	let ey = p.y - cy;
	let ez = p.z - cz;
	let r  = a.radius + b.radius;

	return (ex * ex + ey * ey + ez * ez) <= (r * r);

};

const CapsuleToBox = (a, transform_a, b, transform_b) => {

	let start = InversePoint(ColliderCenter(a, transform_a), transform_b);
	let end   = InversePoint(ColliderEnd(a, transform_a), transform_b);
	let dist2 = SegmentToBoxDistanceSquared(start, end, b.width / 2, b.height / 2, b.depth / 2);

	return dist2 <= (a.radius * a.radius);

};

const SeparatedOnAxis = (axis, center_a, a, center_b, b, axes_a, axes_b) => {

	let len = Math.hypot(axis.x, axis.y, axis.z);

	if (len < 0.0000001) {
		return false;
	}

	let nx = axis.x / len;
	let ny = axis.y / len;
	let nz = axis.z / len;
	let ra = Math.abs(nx * axes_a.x.x + ny * axes_a.x.y + nz * axes_a.x.z) * a.width / 2
	       + Math.abs(nx * axes_a.y.x + ny * axes_a.y.y + nz * axes_a.y.z) * a.height / 2
	       + Math.abs(nx * axes_a.z.x + ny * axes_a.z.y + nz * axes_a.z.z) * a.depth / 2;
	let rb = Math.abs(nx * axes_b.x.x + ny * axes_b.x.y + nz * axes_b.x.z) * b.width / 2
	       + Math.abs(nx * axes_b.y.x + ny * axes_b.y.y + nz * axes_b.y.z) * b.height / 2
	       + Math.abs(nx * axes_b.z.x + ny * axes_b.z.y + nz * axes_b.z.z) * b.depth / 2;
	let d  = Math.abs((center_b.x - center_a.x) * nx + (center_b.y - center_a.y) * ny + (center_b.z - center_a.z) * nz);

	return d > (ra + rb);

};

const BoxToBox = (a, transform_a, b, transform_b) => {

	let ca = ColliderCenter(a, transform_a);
	let cb = ColliderCenter(b, transform_b);

	let angle_axes = (angle) => {

		let rad = angle * (Math.PI / 180);
		let cos = Math.cos(rad);
		let sin = Math.sin(rad);

		return {
			x: { x: cos, y: sin, z: 0 },
			y: { x: -sin, y: cos, z: 0 },
			z: { x: 0, y: 0, z: 1 }
		};

	};

	let axes_a = angle_axes(transform_a.angle || 0);
	let axes_b = angle_axes(transform_b.angle || 0);
	let list_a = [ axes_a.x, axes_a.y, axes_a.z ];
	let list_b = [ axes_b.x, axes_b.y, axes_b.z ];
	let axes   = list_a.concat(list_b);

	for (let i = 0; i < 3; i++) {
		for (let j = 0; j < 3; j++) {
			let u = list_a[i];
			let v = list_b[j];
			let c = {
				x: u.y * v.z - u.z * v.y,
				y: u.z * v.x - u.x * v.z,
				z: u.x * v.y - u.y * v.x
			};
			if (Math.hypot(c.x, c.y, c.z) > 0.0000001) {
				axes.push(c);
			}
		}
	}

	for (let i = 0; i < axes.length; i++) {
		if (SeparatedOnAxis(axes[i], ca, a, cb, b, axes_a, axes_b) === true) {
			return false;
		}
	}

	return true;

};

export const CollidesWith = function(a, transform_a, b, transform_b) {

	if (a === null || a === undefined || b === null || b === undefined) {
		return false;
	}

	if (a.type === "sphere" && b.type === "sphere") {
		return SphereToSphere(a, transform_a, b, transform_b);
	} else if (a.type === "sphere" && b.type === "box") {
		return SphereToBox(a, transform_a, b, transform_b);
	} else if (a.type === "box" && b.type === "sphere") {
		return SphereToBox(b, transform_b, a, transform_a);
	} else if (a.type === "box" && b.type === "box") {
		return BoxToBox(a, transform_a, b, transform_b);
	} else if (a.type === "capsule" && b.type === "sphere") {
		return CapsuleToSphere(a, transform_a, b, transform_b);
	} else if (a.type === "sphere" && b.type === "capsule") {
		return CapsuleToSphere(b, transform_b, a, transform_a);
	} else if (a.type === "capsule" && b.type === "box") {
		return CapsuleToBox(a, transform_a, b, transform_b);
	} else if (a.type === "box" && b.type === "capsule") {
		return CapsuleToBox(b, transform_b, a, transform_a);
	}

	return false;

};
