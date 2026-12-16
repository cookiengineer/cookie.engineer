
import { CollidesWith } from "./CollidesWith.mjs";

const InterpolateTransform = (transform, prev_x, prev_y, current_x, current_y, time) => {

	return {
		position: {
			x: prev_x + (current_x - prev_x) * time,
			y: prev_y + (current_y - prev_y) * time,
			z: transform.position.z || 0
		},
		angle: transform.angle || 0
	};

};

export const SweepCollider = function(collider, transform, prev_x, prev_y, target, target_transform) {

	let distance = Math.hypot(transform.position.x - prev_x, transform.position.y - prev_y);
	let steps    = Math.max(1, Math.min(256, Math.ceil(distance / 4)));
	let first    = null;

	for (let s = 1; s <= steps; s++) {

		let time  = s / steps;
		let moved = InterpolateTransform(transform, prev_x, prev_y, transform.position.x, transform.position.y, time);

		if (CollidesWith(collider, moved, target, target_transform) === true) {
			first = time;
			break;
		}

	}

	if (first === null) {
		return null;
	}

	let low  = Math.max(0, first - (1 / steps));
	let high = first;

	if (CollidesWith(collider, InterpolateTransform(transform, prev_x, prev_y, transform.position.x, transform.position.y, low), target, target_transform) === true) {
		high = low;
		low  = 0;
	}

	for (let i = 0; i < 20; i++) {

		let mid  = (low + high) / 2;
		let test = InterpolateTransform(transform, prev_x, prev_y, transform.position.x, transform.position.y, mid);

		if (CollidesWith(collider, test, target, target_transform) === true) {
			high = mid;
		} else {
			low = mid;
		}

	}

	return {
		time: high,
		x:    prev_x + (transform.position.x - prev_x) * high,
		y:    prev_y + (transform.position.y - prev_y) * high,
		z:    transform.position.z || 0
	};

};
