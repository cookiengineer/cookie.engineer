
import { GetImage         } from "../../common/image/GetImage.mjs";
import { PlaySoundAt      } from "../../common/sound/PlaySoundAt.mjs";
import { InterpolateColor } from "../math/InterpolateColor.mjs";
import { InterpolateOrbit } from "../math/InterpolateOrbit.mjs";
import { SphereCollider } from "../collision/SphereCollider.mjs";
import { Cookie           } from "./Cookie.mjs";
import { Lazer            } from "./Lazer.mjs";

export const StarDestroyer = function(game) {

	this.game   = game;
	this.image  = GetImage("StarDestroyer");
	this.cannon = GetImage("StarDestroyerCannon");

	this.health = 100;
	this.shield = 200;

	this.action = StarDestroyer.Actions.Idle;
	this.events = {
		charge: null,
		fire:   null,
		idle:   this.game.time,
		hit:    this.game.time - 1000
	};

	this.angle    = 270;
	this.orbiters = [];
	this.radius   = 128 + 28;
	this.collider = new SphereCollider(128 + 28);
	this.position = {
		x: 0,
		y: 0
	};
	this.speed = {
		x: 0,
		y: 30
	};
	this.target = {
		x: null,
		y: null
	};

	// Visual-only 3D tilt. It drifts while idle and eases back to level when aiming.
	this.tilt_phase  = Math.random() * Math.PI * 2;
	this.tilt_bias_x = (Math.random() - 0.5) * 0.16;
	this.tilt_bias_y = (Math.random() - 0.5) * 0.12;
	this.tilt_x      = 0;
	this.tilt_y      = 0;

};

StarDestroyer.Actions = {

	// Randomizer
	Idle:              0,
	RotateCannon:      1,
	SpawnCookieShield: 2,
	SpawnCookieWave:   3,

	// Outside scope of Randomizer
	ChargeCannon: 5,
	FireCannon:   6

};

StarDestroyer.Durations = {

	// Randomizer
	Idle:              3000,
	RotateCannon:      2000,
	SpawnCookieShield: 3000,
	SpawnCookieWave:   5000,

	// Outside scope of Randomizer
	ChargeCannon:      1200,
	FireCannon:        1000

};

StarDestroyer.Cannon = {
	MountY: 180.0,
	MountZ:   0.0,
	Muzzle: 261.0
};

StarDestroyer.prototype = {

	Hit: function() {

		if (this.shield > 0) {

			this.shield -= 1;
			this.events.hit = this.game.time;

		} else if (this.health > 0) {

			this.health -= 1;
			this.events.hit = this.game.time;

		}

	},

	Reset: function() {

		this.health = 100;
		this.shield = 200;
		this.orbiters = [];
		this.target.x = null;
		this.target.y = null;
		this.tilt_x = 0;
		this.tilt_y = 0;

	},

	SetHealth: function(health) {

		if (health > 0) {
			this.health = health;
		}

	},

	SetPosition: function(x, y) {

		x = typeof x === "number" ? x : this.position.x;
		y = typeof y === "number" ? y : this.position.y;

		this.position.x = x;
		this.position.y = y;

	},

	SetShield: function(shield) {

		if (shield > 0) {
			this.shield = shield;
		}

	},

	SetSpeed: function(x, y) {

		x = typeof x === "number" ? x : this.speed.x;
		y = typeof y === "number" ? y : this.speed.y;

		this.speed.x = x;
		this.speed.y = y;

	},

	Update: function(delta, width, height) {

		let dt = delta / 1000;

		for (let o = 0, ol = this.orbiters.length; o < ol; o++) {

			let cookie = this.orbiters[o];

			if (cookie.health <= 0) {
				this.orbiters.splice(o, 1);
				ol--;
				o--;
			}

		}

		if (this.action === StarDestroyer.Actions.Idle) {

			let boundary = (-height / 2) + this.radius + 64;

			if (this.position.y <= boundary) {

				this.angle += 30 * dt;
				this.angle  = (this.angle % 360 + 360) % 360;

				this.position.x += (dt * this.speed.x);
				this.position.y += (dt * this.speed.y);

				this.events.idle = this.game.time + StarDestroyer.Actions.Idle;

			} else {

				this.angle += 30 * dt;
				this.angle  = (this.angle % 360 + 360) % 360;

				if (this.speed.y > 0) {
					this.speed.y = 0;
				}

				if (this.orbiters.length <= 8) {

					this.action      = StarDestroyer.Actions.SpawnCookieShield;
					this.events.idle = this.game.time + StarDestroyer.Durations.SpawnCookieShield;

				} else if (this.game.time < this.events.hit + 2000) {

					this.action      = StarDestroyer.Actions.RotateCannon;
					this.events.idle = this.game.time + StarDestroyer.Durations.RotateCannon;

				} else if (this.game.time > this.events.idle) {

					let action = Math.floor(Math.random() * 4);

					if (action === StarDestroyer.Actions.Idle) {

						this.action      = StarDestroyer.Actions.Idle;
						this.events.idle = this.game.time + StarDestroyer.Durations.Idle;

					} else if (action === StarDestroyer.Actions.RotateCannon) {

						this.action      = StarDestroyer.Actions.RotateCannon;
						this.events.idle = this.game.time + StarDestroyer.Durations.RotateCannon;

					} else if (action === StarDestroyer.Actions.SpawnCookieShield) {

						this.action      = StarDestroyer.Actions.SpawnCookieShield;
						this.events.idle = this.game.time + StarDestroyer.Durations.SpawnCookieShield;

					} else if (action === StarDestroyer.Actions.SpawnCookieWave) {

						this.action      = StarDestroyer.Actions.SpawnCookieWave;
						this.events.idle = this.game.time + StarDestroyer.Durations.SpawnCookieWave;

					}

				}

			}

		} else if (this.action === StarDestroyer.Actions.RotateCannon) {

			// XXX: Give player some time to move
			this.target.x = this.game.player.position.x;
			this.target.y = this.game.player.position.y;

			let dx = this.target.x - this.position.x;
			let dy = this.target.y - this.position.y;

			let target_angle = Math.atan2(dy, dx) * (180 / Math.PI);
			target_angle = (target_angle + 360) % 360;

			let delta_angle = (target_angle - this.angle);
			delta_angle = ((delta_angle + 180) % 360) - 180;

			let rotation_step = 100 * dt; // 100 is rotation speed

			if (Math.abs(delta_angle) <= rotation_step / 2) {

				this.angle = target_angle;
				this.angle = (this.angle % 360 + 360) % 360;

				this.action = StarDestroyer.Actions.ChargeCannon;

			} else {

				this.angle += Math.sign(delta_angle) * rotation_step;
				this.angle  = (this.angle % 360 + 360) % 360;

			}

		} else if (this.action === StarDestroyer.Actions.ChargeCannon) {

			if (this.events.charge === null) {

				PlaySoundAt("StarDestroyerCannonCharge", this.position.x / (width / 2));
				this.events.charge = this.game.time + StarDestroyer.Durations.ChargeCannon;

			} else if (this.game.time > this.events.charge) {

				this.events.charge = null;
				this.action        = StarDestroyer.Actions.FireCannon;

			}

		} else if (this.action === StarDestroyer.Actions.FireCannon) {

			if (this.events.fire === null) {

				if (this.target.x !== null && this.target.y !== null) {

					PlaySoundAt("StarDestroyerCannonLazer", this.position.x / (width / 2));

					let dx  = (this.position.x - this.target.x);
					let dy  = (this.position.y - this.target.y);
					let len = Math.hypot(dx, dy);
					let rad = (this.angle + 90) * (Math.PI / 180);
					let vx  = (dx / len) * -2000;
					let vy  = (dy / len) * -2000;

					let muzzle_y = -StarDestroyer.Cannon.Muzzle;

					this.game.Spawn(new Lazer(
						"enemy",
						this.position.x - muzzle_y * Math.sin(rad),
						this.position.y + muzzle_y * Math.cos(rad),
						vx,
						vy,
						500,
						30
					));

				}

				this.events.fire = this.game.time + StarDestroyer.Durations.FireCannon;

			} else if (this.game.time > this.events.fire) {
				this.events.fire = null;
				this.action      = StarDestroyer.Actions.Idle;
			}

		} else if (this.action === StarDestroyer.Actions.SpawnCookieShield) {

			if (this.orbiters.length <= 8) {

				if (this.orbiters.length > 0) {

					// Despawn in Game Logic
					for (let o = 0, ol = this.orbiters.length; o < ol; o++) {
						this.game.Despawn(this.orbiters[o]);
					}

					this.orbiters = [];

				}

				InterpolateOrbit(this.position.x, this.position.y, this.radius + 72, 32, (cx, cy, radius, angle) => {

					let cookie = new Cookie();

					cookie.OrbitAround(this, radius, 30, angle);
					cookie.SetPosition(cx, cy);
					this.game.Spawn(cookie);
					this.orbiters.push(cookie);

				});

				this.action = StarDestroyer.Actions.Idle;

			} else {

				this.action      = StarDestroyer.Actions.SpawnCookieWave;
				this.events.idle = this.game.time + StarDestroyer.Durations.SpawnCookieWave;

			}

		} else if (this.action === StarDestroyer.Actions.SpawnCookieWave) {

			if (this.game.level.id === "secret") {

				this.target.x = this.game.player.position.x;
				this.target.y = this.game.player.position.y;

				InterpolateOrbit(this.position.x, this.position.y, 32, 4, (cx, cy, radius, angle) => {

					let cookie = new Cookie();

					cookie.SetPosition(cx, cy);
					cookie.MoveTo(this.target.x, this.target.y);

					this.game.Spawn(cookie);

				});

				this.action = StarDestroyer.Actions.Idle;

			} else {
				this.action = StarDestroyer.Actions.Idle;
			}

		}

		let focusing = this.action === StarDestroyer.Actions.RotateCannon
		            || this.action === StarDestroyer.Actions.ChargeCannon
		            || this.action === StarDestroyer.Actions.FireCannon;

		let target_x  = 0.0;
		let target_y  = 0.0;

		if (focusing === false) {
			let time = (this.game.time || 0) / 1000.0;
			target_x = this.tilt_bias_x + Math.sin(time * 0.55 + this.tilt_phase) * 0.06;
			target_y = this.tilt_bias_y + Math.cos(time * 0.43 + this.tilt_phase * 1.3) * 0.05;
		}

		let tilt_rate  = focusing === true ? 9.0 : 2.2;
		let tilt_blend = 1.0 - Math.exp(-tilt_rate * dt);

		this.tilt_x += (target_x - this.tilt_x) * tilt_blend;
		this.tilt_y += (target_y - this.tilt_y) * tilt_blend;

		if (focusing === true && Math.abs(this.tilt_x) < 0.0020) {
			this.tilt_x = 0;
		}
		if (focusing === true && Math.abs(this.tilt_y) < 0.0020) {
			this.tilt_y = 0;
		}

	},

	Render: function(ctx, delta) {

		let shield_percentage = this.shield / 200;

		let f = (this.game.time - this.events.hit) / 200;
		if (f > 1.0) {
			f = 1.0;
		}

		// let color1 = [ 255, 255, 255 ];
		let color1 = [ 180, 220, 255 ];
		let color2 = [ 255,  15,  90 ];
		let color  = InterpolateColor(color1, color2, f);

		ctx.save();
		ctx.translate(this.position.x, this.position.y);

		// Shield Halo
		if (shield_percentage > 0.0) {

			let gradient = ctx.createRadialGradient(
				0, 0, this.radius,
				0, 0, this.radius * 1.3
			);

			gradient.addColorStop(0, "rgba(" + color[0] + "," + color[1] + "," + color[2] + ", 0.3)");
			gradient.addColorStop(1, "rgba(" + color[0] + "," + color[1] + "," + color[2] + ", 0)");

			ctx.globalAlpha = 0.2 + (shield_percentage * 0.8);
			ctx.fillStyle = gradient;
			ctx.beginPath();
			ctx.arc(0, 0, this.radius * 1.3, 0, Math.PI * 2);
			ctx.fill();
			ctx.closePath();

		}

		ctx.rotate((this.angle + 90) * (Math.PI / 180));
		ctx.globalAlpha = 1.0;
		ctx.drawImage(
			this.image,
			0,
			0,
			256,
			256,
			-128,
			-128,
			256,
			256
		);

		// Cannon

		ctx.save();

		if (shield_percentage > 0.0) {
			ctx.shadowColor = "rgba(" + color[0] + "," + color[1] + "," + color[2] + ", 1)";
			ctx.shadowBlur  = (5 + shield_percentage * 15) | 0;
		}

		ctx.translate(0, -160);
		ctx.globalAlpha = 1.0;
		ctx.drawImage(
			this.cannon,
			0,
			0,
			128,
			144,
			-64,
			-72,
			128,
			144
		);
		ctx.restore();

		// Shield Outline
		if (shield_percentage > 0.0) {

			ctx.globalAlpha = 0.2 + (shield_percentage * 0.8);
			ctx.lineWidth = (2 + shield_percentage * 8) | 0;
			ctx.strokeStyle = "rgb(" + color[0] + "," + color[1] + "," + color[2] + ")";
			ctx.shadowColor = "rgba(" + color[0] + "," + color[1] + "," + color[2] + ", 1)";
			ctx.shadowBlur  = (5 + shield_percentage * 15) | 0;

			ctx.beginPath();
			ctx.arc(0, 0, this.radius - (ctx.lineWidth / 2), 0, Math.PI * 2);
			ctx.stroke();
			ctx.closePath();

		}

		// Reset global properties
		ctx.shadowColor = "";
		ctx.shadowBlur = 0;
		ctx.globalAlpha = 1.0;

		ctx.restore();

	}

};
