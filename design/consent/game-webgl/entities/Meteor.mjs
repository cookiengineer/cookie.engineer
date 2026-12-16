
import { GetImage } from "../../common/image/GetImage.mjs";
import { SphereCollider } from "../collision/SphereCollider.mjs";

export const Meteor = function() {

	if (Math.random() >= 0.5) {
		this.kind  = "Stone";
		this.image = GetImage("MeteorStone");
	} else {
		this.kind  = "Sand";
		this.image = GetImage("MeteorSand");
	}

	this.angle   = (Math.random() * 360) | 0;
	this._sprite = {
		x: Math.floor(Math.random() * 2) * 128,
		y: Math.floor(Math.random() * 2) * 128
	};
	this.variant = (this._sprite.y / 128) * 2 + (this._sprite.x / 128);

	// Visual-only 3D tumble parameters. Position and collider stay in the 2D plane.
	this.spin_phase  = Math.random() * Math.PI * 2;
	this.spin_tilt_x = (Math.random() - 0.5) * 0.24;
	this.spin_tilt_y = (Math.random() - 0.5) * 0.20;
	this.spin_drift  = 0.035 + (Math.random() * 0.025);

	this.health = 10;
	this.radius   = 128;
	this.collider = new SphereCollider(128);
	this.position = {
		x: 0,
		y: 0
	};

	this.speed = {
		x: 0,
		y: 30
	};

};

Meteor.prototype = {

	Hit: function() {

		this.health -= 1;

		if (this.health < 0) {
			this.health = 0;
		}

	},

	Render: function(ctx, delta) {

		ctx.save();

		ctx.translate(this.position.x, this.position.y);

		ctx.rotate(this.angle * (Math.PI / 180));

		ctx.drawImage(
			this.image,
			this._sprite.x,
			this._sprite.y,
			128,
			128,
			-1 * this.radius,
			-1 * this.radius,
			2 * this.radius,
			2 * this.radius
		);

		ctx.restore();

	},

	SetPosition: function(x, y) {

		x = typeof x === "number" ? x : this.position.x;
		y = typeof y === "number" ? y : this.position.y;

		this.position.x = x;
		this.position.y = y;

	},

	Update: function(delta, width, height) {

		let dt = delta / 1000;

		this.angle += this.speed.y * dt;
		this.angle  = (this.angle % 360 + 360) % 360;

		this.position.x += (dt * this.speed.x);
		this.position.y += (dt * this.speed.y);

	}

};
