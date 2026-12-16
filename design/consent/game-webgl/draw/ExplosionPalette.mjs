
// Color stops sampled from the original Explosion.png glow.
export const ExplosionStops = [
	{ at: 0.00, color: [ 255, 254, 238 ] },
	{ at: 0.18, color: [ 255, 251, 195 ] },
	{ at: 0.36, color: [ 254, 241,  55 ] },
	{ at: 0.52, color: [ 254, 196,  29 ] },
	{ at: 0.68, color: [ 254, 102,  29 ] },
	{ at: 0.82, color: [ 250,  72,  35 ] },
	{ at: 0.93, color: [ 244,  53,  42 ] },
	{ at: 1.00, color: [ 200,  20,  39 ] }
];

export const ExplosionColor = function(temperature) {

	temperature = Math.max(0.0, Math.min(1.0, temperature));

	for (let s = 0; s < ExplosionStops.length - 1; s++) {

		let a = ExplosionStops[s];
		let b = ExplosionStops[s + 1];

		if (temperature >= a.at && temperature <= b.at) {

			let f = (temperature - a.at) / (b.at - a.at);

			return [
				a.color[0] + (b.color[0] - a.color[0]) * f,
				a.color[1] + (b.color[1] - a.color[1]) * f,
				a.color[2] + (b.color[2] - a.color[2]) * f
			];

		}

	}

	return ExplosionStops[ExplosionStops.length - 1].color;

};
