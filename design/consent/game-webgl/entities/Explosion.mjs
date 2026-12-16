
export const Explosion = function(x, y) {

	let amount  = 7 + Math.floor(Math.random() * 3);
	let maxlife = 0.7;

	this.position = {
		x: x,
		y: y
	};

	this.particles = [];
	this.sparks    = [];
	this.shockwave = {
		life:     0.34,
		maxlife:  0.34,
		radius:   18,
		growth:   620
	};

	for (let p = 0; p < amount; p++) {

		let angle = Math.random() * Math.PI * 2;
		let speed = 44 + Math.random() * 82;
		let life  = 0.72 + Math.random() * 0.48;
		let drag  = 1.2 + Math.random() * 1.2;

		if (life > maxlife) {
			maxlife = life;
		}

		this.particles.push({
			seed:  Math.random() * 100.0,
			life:  life,
			maxlife: life,
			age:   0.0,
			r:     18 + Math.random() * 14,
			growth: 38 + Math.random() * 36,
			drag:  drag,
			spin:  (Math.random() - 0.5) * 1.8,
			angle: Math.random() * Math.PI * 2,
			x:     x,
			y:     y,
			z:     (Math.random() - 0.5) * 12,
			vx:    Math.cos(angle) * speed,
			vy:    Math.sin(angle) * speed,
			vz:    -20 + Math.random() * 82
		});

	}

	let spark_amount = 14 + Math.floor(Math.random() * 8);

	for (let s = 0; s < spark_amount; s++) {

		let angle = Math.random() * Math.PI * 2;
		let speed = 90 + Math.random() * 170;
		let life  = 0.28 + Math.random() * 0.42;

		this.sparks.push({
			life:    life,
			maxlife: life,
			x:       x,
			y:       y,
			z:       (Math.random() - 0.5) * 24,
			vx:      Math.cos(angle) * speed,
			vy:      Math.sin(angle) * speed,
			vz:      -30 + Math.random() * 100,
			drag:    2.6 + Math.random() * 1.8,
			width:   1.6 + Math.random() * 1.8,
			length:  8 + Math.random() * 14
		});

	}

	this.life = maxlife;

};

Explosion.prototype = {

	Update: function(delta, width, height) {

		let dt = delta / 1000;

		for (let p = 0; p < this.particles.length; p++) {

			let particle = this.particles[p];
			let damping  = Math.exp(-particle.drag * dt);

			particle.life = particle.life - dt;
			particle.age  = 1.0 - Math.max(0.0, particle.life) / particle.maxlife;
			particle.x    = particle.x + (dt * particle.vx);
			particle.y    = particle.y + (dt * particle.vy);
			particle.z    = particle.z + (dt * particle.vz);
			particle.vx   = particle.vx * damping;
			particle.vy   = particle.vy * damping;
			particle.vz   = particle.vz * damping;
			particle.r    = particle.r + (dt * particle.growth);
			particle.angle = particle.angle + (dt * particle.spin);

			if (particle.life <= 0.0) {
				this.particles.splice(p, 1);
				p--;
			}

		}

		for (let s = 0; s < this.sparks.length; s++) {

			let spark   = this.sparks[s];
			let damping = Math.exp(-spark.drag * dt);

			spark.life = spark.life - dt;
			spark.x    = spark.x + (dt * spark.vx);
			spark.y    = spark.y + (dt * spark.vy);
			spark.z    = spark.z + (dt * spark.vz);
			spark.vx   = spark.vx * damping;
			spark.vy   = spark.vy * damping;
			spark.vz   = spark.vz * damping;

			if (spark.life <= 0.0) {
				this.sparks.splice(s, 1);
				s--;
			}

		}

		if (this.shockwave.life > 0.0) {
			this.shockwave.life   = Math.max(0.0, this.shockwave.life - dt);
			this.shockwave.radius = this.shockwave.radius + (this.shockwave.growth * dt);
		}

		if (this.particles.length === 0) {
			this.life = 0.0;
		} else {
			let max = 0.0;
			for (let p = 0; p < this.particles.length; p++) {
				if (this.particles[p].life > max) {
					max = this.particles[p].life;
				}
			}
			this.life = max;
		}

	}

};
