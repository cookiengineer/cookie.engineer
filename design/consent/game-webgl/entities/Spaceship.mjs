
import { GetImage         } from "../../common/image/GetImage.mjs";
import { InterpolateColor } from "../math/InterpolateColor.mjs";
import { BoxCollider } from "../collision/BoxCollider.mjs";

export const Spaceship = function(screen_width, screen_height) {

	this.image = GetImage("Spaceship");

	this.health = 100;
	this.width  = 128;
	this.height = 128;
	this.depth  = 64;
	this.collider = new BoxCollider(128, 128, 64);
	this.position = {
		x: 0,
		y: ((screen_height / 2) - this.height - 32) | 0
	};

	this.exhaust_left         = Spaceship.Exhaust.Idle;
	this.exhaust_right        = Spaceship.Exhaust.Idle;
	this.exhaust_left_target  = Spaceship.Exhaust.Idle;
	this.exhaust_right_target = Spaceship.Exhaust.Idle;

	this.speed = {
		x: 0,
		y: 0
	};
	this.target = {
		x: 0,
		y: 0
	};
	this.resetting      = false;
	this.reset_callback = null;

	// Visual-only banking angles in degrees.
	this.roll         = 0;
	this.pitch        = 0;
	this.roll_target  = 0;
	this.pitch_target = 0;

};

Spaceship.Exhaust = {
	Idle:       0.625,
	Active:     1.0,
	Weak:       0.25,
	Speed:    600.0,
	EnterRate: 10.0,
	LeaveRate:  5.0
};

Spaceship.Banking = {
	Roll:       30.0,
	Pitch:       3.0,
	Speed:     600.0,
	EnterRate:  10.0,
	LeaveRate:   5.0
};

Spaceship.prototype = {

	Hit: function(health) {

		health = typeof health === "number" ? health : 1;

		this.health -= health;

		if (this.health < 0) {
			this.health = 0;
		}

	},

	MoveTo: function(x, y) {

		x = typeof x === "number" ? x : this.position.x;
		y = typeof y === "number" ? y : this.position.y;

		if (x > this.position.x) {

			if (x > this.position.x + this.width / 2) {
				this.speed.x = 600;
				this.target.x = x;
			}

		} else if (x < this.position.x) {

			if (x < this.position.x - this.width / 2) {
				this.speed.x = -600;
				this.target.x = x;
			}

		}

		if (y > this.position.y) {

			if (y > this.position.y + this.height / 2) {
				this.speed.y = 600;
				this.target.y = y;
			}

		} else if (y < this.position.y) {

			if (y < this.position.y - this.height / 2) {
				this.speed.y = -600;
				this.target.y = y;
			}

		}

	},

	Reset: function(screen_width, screen_height, callback) {

		callback = typeof callback === "function" ? callback : null;

		this.health = 1;
		this.roll   = 0;
		this.pitch  = 0;
		this.roll_target  = 0;
		this.pitch_target = 0;
		this.exhaust_left         = Spaceship.Exhaust.Idle;
		this.exhaust_right        = Spaceship.Exhaust.Idle;
		this.exhaust_left_target  = Spaceship.Exhaust.Idle;
		this.exhaust_right_target = Spaceship.Exhaust.Idle;
		this.position.x = 0;
		this.position.y = ((screen_height / 2) + this.height + 64) | 0;

		this.speed.x = 0;
		this.speed.y = -100;

		this.target.x = 0;
		this.target.y = ((screen_height / 2) - (this.height / 2) - 32) | 0;

		this.resetting      = true;
		this.reset_callback = callback;

	},

	SetHealth: function(health) {

		if (health > 0) {
			this.health = health;
		}

	},

	SetPosition: function(x, y) {

		this.position.x = x;
		this.position.y = y;

	},

	Update: function(delta, width, height) {

		let dt = delta / 1000;

		if (this.resetting === true) {

			if (this.health < 100) {
				this.health++;
			}

			if (this.health >= 100 && this.speed.y === 0) {

				this.resetting = false;

				if (this.reset_callback !== null) {
					let callback = this.reset_callback;
					this.reset_callback = null;
					callback();
				}

			}

		}

		this.position.x = this.position.x + (dt * this.speed.x);
		this.position.y = this.position.y + (dt * this.speed.y);

		if (Math.abs(this.target.x - this.position.x) < 8) {
			this.target.x = this.position.x;
			this.speed.x = 0;
		}

		if (Math.abs(this.target.y - this.position.y) < 8) {
			this.target.y = this.position.y;
			this.speed.y = 0;
		}

		let horizontal = this.speed.x / Spaceship.Banking.Speed;

		if (horizontal > 1.0) {
			horizontal = 1.0;
		} else if (horizontal < -1.0) {
			horizontal = -1.0;
		}

		this.roll_target  = horizontal * Spaceship.Banking.Roll;
		this.pitch_target = -Math.abs(horizontal) * Spaceship.Banking.Pitch;

		let rate  = Math.abs(horizontal) > 0.01 ? Spaceship.Banking.EnterRate : Spaceship.Banking.LeaveRate;
		let blend = 1.0 - Math.exp(-rate * dt);

		this.roll  += (this.roll_target  - this.roll)  * blend;
		this.pitch += (this.pitch_target - this.pitch) * blend;

		if (Math.abs(this.roll) < 0.001 && Math.abs(this.roll_target) < 0.001) {
			this.roll = 0;
		}
		if (Math.abs(this.pitch) < 0.001 && Math.abs(this.pitch_target) < 0.001) {
			this.pitch = 0;
		}

		let exhaust_horizontal = this.speed.x / Spaceship.Exhaust.Speed;
		if (exhaust_horizontal > 1.0) {
			exhaust_horizontal = 1.0;
		} else if (exhaust_horizontal < -1.0) {
			exhaust_horizontal = -1.0;
		}

		let exhaust_amplitude  = Spaceship.Exhaust.Active - Spaceship.Exhaust.Idle;
		let exhaust_rate       = Math.abs(exhaust_horizontal) > 0.01 ? Spaceship.Exhaust.EnterRate : Spaceship.Exhaust.LeaveRate;
		let exhaust_blend      = 1.0 - Math.exp(-exhaust_rate * dt);

		this.exhaust_left_target  = Spaceship.Exhaust.Idle + exhaust_horizontal * exhaust_amplitude;
		this.exhaust_right_target = Spaceship.Exhaust.Idle - exhaust_horizontal * exhaust_amplitude;

		this.exhaust_left  += (this.exhaust_left_target  - this.exhaust_left)  * exhaust_blend;
		this.exhaust_right += (this.exhaust_right_target - this.exhaust_right) * exhaust_blend;

		if (Math.abs(exhaust_horizontal) <= 0.01) {
			if (Math.abs(this.exhaust_left - Spaceship.Exhaust.Idle) < 0.001) {
				this.exhaust_left = Spaceship.Exhaust.Idle;
			}
			if (Math.abs(this.exhaust_right - Spaceship.Exhaust.Idle) < 0.001) {
				this.exhaust_right = Spaceship.Exhaust.Idle;
			}
		}

		if (this.position.x > (+width / 2)) {
			this.position.x = (+width / 2);
		} else if (this.position.x < (-width / 2)) {
			this.position.x = (-width / 2);
		}

	}

};
