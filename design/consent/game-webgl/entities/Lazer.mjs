
import { CapsuleCollider } from "../collision/CapsuleCollider.mjs";

export const Lazer = function(owner, x, y, speed_x, speed_y, length, health) {

	speed_x = typeof speed_x === "number" ? speed_x : 0;
	speed_y = typeof speed_y === "number" ? speed_y : 0;
	length  = typeof length  === "number" ? length  : 10;
	health  = typeof health  === "number" ? health  : 1;

	this.position = {
		x: x,
		y: y
	};
	this.previous = {
		x: x,
		y: y
	};

	this.scale  = 0;
	this.health = health;
	this.width  = 8;
	this.height = length;
	this.owner  = owner;
	this.hits   = [];
	this.collider = new CapsuleCollider(length, 4);

	this.speed = {
		x: speed_x,
		y: speed_y
	};

	this.angle = Math.atan2(this.speed.y, this.speed.x) * 180 / Math.PI;
	this.angle = (this.angle % 360 + 360) % 360;

};

Lazer.prototype = {

	Hit: function() {

		this.health -= 1;

		if (this.health < 0) {
			this.health = 0;
		}

	},

	Render: function(ctx, delta) {

		let rad    = this.angle * Math.PI / 180;
		let length = this.scale * this.height;

		ctx.save();
		ctx.translate(this.position.x, this.position.y);
		ctx.rotate(rad + Math.PI / 2);
		ctx.globalAlpha = 1.0;
		ctx.fillStyle = "#ff0f5a";
		ctx.fillRect(
			-(this.width / 2),
			0,
			this.width,
			length
		);
		ctx.globalAlpha = 1.0;

		ctx.restore();

	},

	Update: function(delta, width, height) {

		let dt = delta / 1000;

		this.previous.x = this.position.x;
		this.previous.y = this.position.y;

		if (this.scale < 1) {

			this.scale += dt * 4;

			if (this.scale > 1) {
				this.scale = 1;
			}

		}

		this.position.x = this.position.x + (this.speed.x * dt);
		this.position.y = this.position.y + (this.speed.y * dt);

		this.angle = Math.atan2(this.speed.y, this.speed.x) * 180 / Math.PI;
		this.angle = (this.angle % 360 + 360) % 360;

		if (this.position.x < (-width / 2) || this.position.x > (+width / 2)) {
			this.health = 0.0;
		}

		if (this.position.y < (-height / 2) || this.position.y > (+height / 2)) {
			this.health = 0.0;
		}

	},

};
