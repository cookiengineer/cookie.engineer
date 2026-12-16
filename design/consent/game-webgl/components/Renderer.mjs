
import * as THREE from "../../vendor/three/three.module.js";
import { GetImage  } from "../../common/image/GetImage.mjs";
import { GetModel  } from "../../common/model/GetModel.mjs";
import { DrawSprite } from "../draw/DrawSprite.mjs";
import { CreateExhaustEmitter, UpdateExhaustEmitter } from "../draw/DrawExhaust.mjs";
import { CreateCannonCharge, UpdateCannonCharge } from "../draw/DrawCannonCharge.mjs";
import { CreateLightningView, UpdateLightningView, GetLightningPulse } from "../draw/DrawLightning.mjs";
import { CreateExplosionView, UpdateExplosionView } from "../draw/DrawExplosion.mjs";
import { ExplosionColor } from "../draw/ExplosionPalette.mjs";
import { InterpolateColor } from "../math/InterpolateColor.mjs";
import { Cookie } from "../entities/Cookie.mjs";
import { CookieEngineer } from "../entities/CookieEngineer.mjs";
import { Explosion } from "../entities/Explosion.mjs";
import { Lazer } from "../entities/Lazer.mjs";
import { Lightning } from "../entities/Lightning.mjs";
import { Meteor } from "../entities/Meteor.mjs";
import { Ripple } from "../entities/Ripple.mjs";
import { Spaceship } from "../entities/Spaceship.mjs";
import { StarDestroyer } from "../entities/StarDestroyer.mjs";

const dotTexture = (() => {

	let canvas = document.createElement("canvas");
	canvas.width  = 32;
	canvas.height = 32;
	let ctx = canvas.getContext("2d");
	let gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
	gradient.addColorStop(0, "rgba(255,255,255,1)");
	gradient.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, 32, 32);

	return new THREE.CanvasTexture(canvas);

})();

const DisposeObject = (object) => {

	if (object.userData.shared === true) {
		return;
	}

	object.traverse((child) => {
		if (child.geometry !== undefined) {
			child.geometry.dispose();
		}
		if (child.material !== undefined) {
			let materials = Array.isArray(child.material) ? child.material : [ child.material ];
			for (let m = 0; m < materials.length; m++) {
				if (materials[m].map !== undefined && materials[m].map !== null && materials[m].map.isCanvasTexture === true) {
					materials[m].map.dispose();
				}
				materials[m].dispose();
			}
		}
	});

};

export const Renderer = function(canvas) {

	this.canvas   = canvas;
	this.renderer = new THREE.WebGLRenderer({
		canvas:     canvas,
		antialias:  true,
		alpha:      false
	});
	this.renderer.setPixelRatio(1);
	this.renderer.setClearColor(0x000000, 1);
	this.renderer.outputColorSpace = THREE.SRGBColorSpace;
	this.renderer.toneMapping      = THREE.NoToneMapping;
	this.renderer.autoClear        = false;

	this.scene  = new THREE.Scene();
	this.camera = new THREE.PerspectiveCamera(45, 1, 1, 10000);

	this.ambient = new THREE.AmbientLight(0xffffff, 1.1);
	this.sun     = new THREE.DirectionalLight(0xffffff, 1.5);
	this.sun.position.set(250, 300, 900);
	this.rim     = new THREE.DirectionalLight(0x88aaff, 0.7);
	this.rim.position.set(-400, -300, 500);
	this.scene.add(this.ambient);
	this.scene.add(this.sun);
	this.scene.add(this.rim);

	this.background_scene  = new THREE.Scene();
	this.background_camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
	this.star_positions    = new Float32Array(300 * 3);
	this.star_geometry     = new THREE.BufferGeometry();
	this.star_geometry.setAttribute("position", new THREE.BufferAttribute(this.star_positions, 3));
	this.star_material = new THREE.PointsMaterial({
		color:       0xffffff,
		size:        4,
		sizeAttenuation: false,
		map:         dotTexture,
		transparent: true,
		depthTest:   false,
		depthWrite:  false
	});
	this.stars = new THREE.Points(this.star_geometry, this.star_material);
	this.background_scene.add(this.stars);

	this.sprite_textures = new Map();
	this.views           = new Map();
	this.world_width     = 1280;
	this.world_height    = 960;
	this.viewport_width  = 1280;
	this.viewport_height = 960;
	this.raycaster       = new THREE.Raycaster();
	this.spin_axis       = new THREE.Vector3(0, 0, 1);
	this.bank_roll_axis  = new THREE.Vector3(0, 1, 0);
	this.bank_pitch_axis = new THREE.Vector3(1, 0, 0);
	this.bank_roll_quat  = new THREE.Quaternion();
	this.bank_pitch_quat = new THREE.Quaternion();
	this.star_z_axis      = new THREE.Vector3(0, 0, 1);
	this.star_z_quat      = new THREE.Quaternion();
	this.star_tilt_x_quat = new THREE.Quaternion();
	this.star_tilt_y_quat = new THREE.Quaternion();
	this.plane           = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
	this.pointer         = new THREE.Vector2();
	this.world_point     = new THREE.Vector3();

	this.lazer_lights = [];
	for (let l = 0; l < 10; l++) {
		let light = new THREE.PointLight(0xff3b78, 0.0, 340.0, 2.0);
		light.position.set(0, 0, 24);
		this.scene.add(light);
		this.lazer_lights.push(light);
	}

	this.explosion_lights = [];
	for (let l = 0; l < 10; l++) {
		let light = new THREE.PointLight(0xffffff, 0.0, 360.0, 2.0);
		light.position.set(0, 0, 24);
		this.scene.add(light);
		this.explosion_lights.push(light);
	}

	this.ripple_lights = [];
	for (let l = 0; l < 10; l++) {
		let light = new THREE.PointLight(0xb4dcff, 0.0, 320.0, 2.0);
		light.position.set(0, 0, 24);
		this.scene.add(light);
		this.ripple_lights.push(light);
	}

	this.lightning_lights = [];
	for (let l = 0; l < 8; l++) {
		let light = new THREE.PointLight(0xbfe6ff, 0.0, 340.0, 2.0);
		light.position.set(0, 0, 24);
		this.scene.add(light);
		this.lightning_lights.push(light);
	}
	this.aura_phases = new WeakMap();

	this.debug_geometry = new THREE.BufferGeometry();
	this.debug_material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1.0, depthTest: false });
	this.debug_lines    = new THREE.LineSegments(this.debug_geometry, this.debug_material);
	this.debug_lines.frustumCulled = false;
	this.debug_lines.renderOrder = 100;
	this.scene.add(this.debug_lines);

};

Renderer.prototype = {

	ResizeTo: function(width, height) {

		this.viewport_width  = width;
		this.viewport_height = height;
		this.world_width     = width;
		this.world_height    = height;

		this.canvas.width  = width;
		this.canvas.height = height;

		this.renderer.setSize(width, height, false);
		this.camera.aspect = width / height;

		let distance = (height / 2) / Math.tan((this.camera.fov * Math.PI / 180) / 2);
		this.distance = distance;
		this.camera.near = Math.max(1, distance - 3000);
		this.camera.far  = distance + 5000;
		this.camera.updateProjectionMatrix();

		this.background_camera.left   = -width / 2;
		this.background_camera.right  =  width / 2;
		this.background_camera.top    =  height / 2;
		this.background_camera.bottom = -height / 2;
		this.background_camera.updateProjectionMatrix();

	},

	ScreenToWorld: function(client_x, client_y) {

		let rect = this.canvas.getBoundingClientRect();
		let x    = ((client_x - rect.left) / rect.width) * 2 - 1;
		let y    = -((client_y - rect.top) / rect.height) * 2 + 1;

		this.pointer.set(x, y);
		this.raycaster.setFromCamera(this.pointer, this.camera);

		let point = this.raycaster.ray.intersectPlane(this.plane, this.world_point);

		if (point !== null) {
			return { x: point.x, y: -point.y };
		}

		return { x: 0, y: 0 };

	},

	ProjectPoint: function(x, y, z) {

		let width  = this.viewport_width;
		let height = this.viewport_height;
		let cam_x  = this.camera.position.x;
		let scale  = this.distance / (this.distance - (z || 0));

		return {
			x: (x - cam_x) * scale + (width / 2),
			y: y * scale + (height / 2)
		};

	},

	CreateCookie: function(entity) {

		let names = [ "Cookie_A", "Cookie_B", "Cookie_C" ];
		let name  = names[entity.variant % names.length];
		let model = GetModel(name);

		if (model !== null) {

			let original = model.scene.getObjectByName(name) || null;

			if (original === null) {
				model.scene.traverse((child) => {
					if (original === null && child.isMesh === true) {
						original = child;
					}
				});
			}

			if (original !== null) {

				let group = new THREE.Group();
				let pivot = new THREE.Group();

				pivot.rotation.x = Math.PI / 2;
				pivot.add(original.clone(true));
				group.add(pivot);
				group.userData.kind    = "model";
				group.userData.shared  = true;

				return group;

			}

		}

		return DrawSprite(this, GetImage("Cookie"), 32, 32, { z: 1 });

	},

	CreateMeteor: function(entity) {

		let name  = "Meteor" + entity.kind + (entity.variant + 1);
		let model = GetModel(name);

		if (model !== null) {

			let original = model.scene.getObjectByName(name) || null;

			if (original === null) {
				model.scene.traverse((child) => {
					if (original === null && child.isMesh === true) {
						original = child;
					}
				});
			}

			if (original !== null) {

				let group = new THREE.Group();
				let pivot = new THREE.Group();

				pivot.rotation.x = Math.PI / 2;
				pivot.add(original.clone(true));
				group.add(pivot);
				group.userData.kind    = "model";
				group.userData.shared  = true;

				return group;

			}

		}

		let sprite = DrawSprite(this, entity.image, entity.radius * 2, entity.radius * 2, {
			z:         1,
			key:       "Meteor:" + entity.image.src + ":" + entity._sprite.x + ":" + entity._sprite.y,
			sprite_x:  entity._sprite.x,
			sprite_y:  entity._sprite.y,
			sprite_width:  128,
			sprite_height: 128,
			image_width:  256,
			image_height: 256
		});
		sprite.userData.kind = "sprite";
		return sprite;

	},

	CreateSpaceship: function(entity, game) {

		let group = new THREE.Group();
		let bank  = new THREE.Group();
		let model = GetModel("Spaceship");
		let scene = null;

		group.add(bank);
		group.userData.bank = bank;

		if (model !== null) {

			let pivot = new THREE.Group();
			scene = model.scene.clone(true);

			pivot.rotation.x = Math.PI / 2;
			pivot.scale.setScalar(55);
			pivot.add(scene);
			bank.add(pivot);
			group.userData.shared = true;

		} else {

			let sprite = DrawSprite(this, GetImage("Spaceship"), 128, 128, { z: 2 });
			bank.add(sprite);

		}

		let anchors = { left: [], right: [] };

		if (scene !== null) {

			bank.updateMatrixWorld(true);

			let engine_specs = [
				[ "left",  "Engine_NozzleRecess_Upper_Left" ],
				[ "left",  "Engine_NozzleRecess_Lower_Left" ],
				[ "right", "Engine_NozzleRecess_Upper_Right" ],
				[ "right", "Engine_NozzleRecess_Lower_Right" ]
			];

			for (let e = 0; e < engine_specs.length; e++) {
				let side = engine_specs[e][0];
				let name = engine_specs[e][1];
				let node = scene.getObjectByName(name) || null;

				if (node === null) {
					scene.traverse((child) => {
						if (node === null && typeof child.name === "string" && child.name.indexOf(name) !== -1) {
							node = child;
						}
					});
				}

				if (node !== null) {
					let box = new THREE.Box3().setFromObject(node);
					let center = new THREE.Vector3();
					box.getCenter(center);
					anchors[side].push(center);
				}
			}

			if (anchors.left.length !== 2 || anchors.right.length !== 2) {
				anchors.left  = [ new THREE.Vector3(-13.9, -68.4, 14.6), new THREE.Vector3(-13.9, -68.4, 2.97) ];
				anchors.right = [ new THREE.Vector3( 13.9, -68.4, 14.6), new THREE.Vector3( 13.9, -68.4, 2.97) ];
			}

		} else {
			anchors.left  = [ new THREE.Vector3(-16.0, -54.0, 1.0) ];
			anchors.right = [ new THREE.Vector3( 16.0, -54.0, 1.0) ];
		}

		let exhaust = { left: [], right: [] };
		let seed = 1.0;

		for (let side of [ "left", "right" ]) {
			for (let a = 0; a < anchors[side].length; a++) {
				let emitter = CreateExhaustEmitter(anchors[side][a], seed);
				bank.add(emitter);
				exhaust[side].push(emitter);
				seed += 7.31;
			}
		}

		group.userData.exhaust = exhaust;

		return group;

	},

	CreateStarDestroyer: function(entity) {

		let group = new THREE.Group();
		let planet_model = GetModel("StarDestroyer");
		let cannon_model = GetModel("StarDestroyerCannon");
		let planet_kind  = "sprite";
		let cannon_kind  = "sprite";

		if (planet_model !== null) {

			let original = planet_model.scene.getObjectByName("StarDestroyer") || null;

			if (original === null) {
				planet_model.scene.traverse((child) => {
					if (original === null && child.isMesh === true) {
						original = child;
					}
				});
			}

			if (original !== null) {
				let pivot = new THREE.Group();
				pivot.rotation.x = Math.PI / 2;
				pivot.add(original.clone(true));
				group.add(pivot);
				planet_kind = "model";
			}

		}

		if (planet_kind === "sprite") {
			let main = DrawSprite(this, GetImage("StarDestroyer"), 256, 256, { z: 1 });
			group.add(main);
		}

		let cannon_mount = new THREE.Group();
		let cannon_pivot = null;

		if (cannon_model !== null) {

			let original = cannon_model.scene.getObjectByName("StarDestroyerCannon") || null;

			if (original === null) {
				cannon_model.scene.traverse((child) => {
					if (original === null && child.isMesh === true) {
						original = child;
					}
				});
			}

			if (original !== null) {
				cannon_pivot = new THREE.Group();
				cannon_pivot.rotation.x = Math.PI / 2;
				cannon_pivot.add(original.clone(true));
				cannon_mount.add(cannon_pivot);
				cannon_mount.position.set(0, StarDestroyer.Cannon.MountY, StarDestroyer.Cannon.MountZ);
				cannon_kind = "model";
			}

		}

		if (cannon_kind === "sprite") {
			let sprite = DrawSprite(this, GetImage("StarDestroyerCannon"), 128, 144, { z: 2 });
			cannon_mount.add(sprite);
			cannon_mount.position.set(0, StarDestroyer.Cannon.MountY, 2);
		}

		group.add(cannon_mount);

		let tip_offset = 72.0;
		if (cannon_pivot !== null) {
			let tip_box = new THREE.Box3().setFromObject(cannon_pivot);
			let computed = tip_box.max.y - cannon_mount.position.y;
			if (isFinite(computed) && computed > 10.0) {
				tip_offset = computed;
			}
		}

		let cannon_charge = CreateCannonCharge(this, entity);
		cannon_charge.position.set(0, tip_offset, 0);
		cannon_mount.add(cannon_charge);
		group.userData.cannonCharge = cannon_charge;

		let shield_group = new THREE.Group();
		let shield_geometry = new THREE.RingGeometry(entity.radius - 2, entity.radius + 2, 64);
		let shield_material = new THREE.MeshBasicMaterial({
			color:       0xb4dcff,
			transparent: true,
			opacity:     0,
			blending:    THREE.AdditiveBlending,
			side:        THREE.DoubleSide,
			depthTest:   false,
			depthWrite:  false
		});
		let shield = new THREE.Mesh(shield_geometry, shield_material);
		shield.position.z = 3;
		shield_group.add(shield);

		let halo_material = new THREE.ShaderMaterial({
			uniforms: {
				uColor:   { value: new THREE.Color(0xb4dcff) },
				uOpacity: { value: 0.0 },
				uRadius:  { value: entity.radius }
			},
			vertexShader: `
				varying vec2 vPos;
				void main() {
					vPos = position.xy;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: `
				uniform vec3 uColor;
				uniform float uOpacity;
				uniform float uRadius;
				varying vec2 vPos;
				void main() {
					float d = length(vPos) / uRadius;
					float a = exp(-pow((d - 1.0) / 0.105, 2.0));
					if (a < 0.004) discard;
					gl_FragColor = vec4(uColor, a * uOpacity);
				}
			`,
			transparent: true,
			blending:    THREE.AdditiveBlending,
			depthTest:   false,
			depthWrite:  false,
			side:        THREE.DoubleSide
		});
		let shield_halo = new THREE.Mesh(new THREE.RingGeometry(entity.radius * 0.78, entity.radius * 1.25, 64), halo_material);
		shield_halo.position.z = 2.5;
		shield_group.add(shield_halo);

		group.add(shield_group);
		group.userData.shield = shield_group;
		group.userData.shieldMain = shield;
		group.userData.shieldHalo = shield_halo;

		return group;

	},

	CreateCookieEngineer: function(entity, game) {

		let group    = new THREE.Group();
		let texture  = new THREE.CanvasTexture(game.avatar.canvas);
		texture.colorSpace = THREE.SRGBColorSpace;
		let geometry = new THREE.PlaneGeometry(256, 256);
		let material = new THREE.MeshStandardMaterial({
			map:         texture,
			transparent: true,
			depthWrite:  false,
			side:        THREE.DoubleSide,
			roughness:   1.0,
			metalness:   0.0,
			toneMapped:  false
		});
		let mesh = new THREE.Mesh(geometry, material);
		mesh.position.z = 2;
		group.add(mesh);
		group.userData.texture = texture;

		return group;

	},

	CreateLazer: function(entity) {

		let group = new THREE.Group();
		let model = GetModel("Lazer");

		if (model !== null) {

			let original = model.scene.getObjectByName("Lazer") || null;

			if (original === null) {
				model.scene.traverse((child) => {
					if (original === null && child.isMesh === true) {
						original = child;
					}
				});
			}

			if (original !== null) {

				let pivot = new THREE.Group();

				pivot.rotation.x = Math.PI / 2;
				pivot.add(original.clone(true));
				group.add(pivot);
				group.userData.beam  = pivot;
				group.userData.kind  = "model";
				group.userData.shared = true;

				return group;

			}

		}

		let geometry = new THREE.PlaneGeometry(1, 1);
		let material = new THREE.MeshBasicMaterial({
			color:      0xff0f5a,
			transparent: true,
			opacity:    0.95,
			side:       THREE.DoubleSide,
			depthTest:  false,
			depthWrite: false,
			toneMapped: false
		});
		let mesh = new THREE.Mesh(geometry, material);
		mesh.position.z = 0;
		group.add(mesh);
		group.userData.beam = mesh;
		group.userData.kind = "generated";

		return group;

	},

	CreateLightning: function(entity) {

		return CreateLightningView(this, entity);

	},

	CreateExplosion: function(entity) {

		return CreateExplosionView(this, entity);

	},

	CreateRipple: function(entity) {

		let group = new THREE.Group();
		let geometry = new THREE.RingGeometry(0.94, 1.0, 64);
		let material = new THREE.MeshBasicMaterial({
			color:       0xb4dcff,
			transparent: true,
			opacity:     1,
			blending:    THREE.AdditiveBlending,
			side:        THREE.DoubleSide,
			depthTest:   false,
			depthWrite:  false
		});
		let mesh = new THREE.Mesh(geometry, material);
		mesh.position.z = 4;
		group.add(mesh);

		let halo_geometry = new THREE.RingGeometry(0.86, 1.14, 64);
		let halo_material = new THREE.MeshBasicMaterial({
			color:       0xb4dcff,
			transparent: true,
			opacity:     0.35,
			blending:    THREE.AdditiveBlending,
			side:        THREE.DoubleSide,
			depthTest:   false,
			depthWrite:  false
		});
		let halo = new THREE.Mesh(halo_geometry, halo_material);
		halo.position.z = 3.8;
		group.add(halo);
		group.userData.ripple = { main: mesh, halo: halo };
		return group;

	},

	CreateView: function(entity, game) {

		if (entity instanceof Spaceship) {
			return this.CreateSpaceship(entity, game);
		} else if (entity instanceof StarDestroyer) {
			return this.CreateStarDestroyer(entity);
		} else if (entity instanceof CookieEngineer) {
			return this.CreateCookieEngineer(entity, game);
		} else if (entity instanceof Meteor) {
			return this.CreateMeteor(entity);
		} else if (entity instanceof Cookie) {
			return this.CreateCookie(entity);
		} else if (entity instanceof Lazer) {
			return this.CreateLazer(entity);
		} else if (entity instanceof Lightning) {
			return this.CreateLightning(entity);
		} else if (entity instanceof Explosion) {
			return this.CreateExplosion(entity);
		} else if (entity instanceof Ripple) {
			return this.CreateRipple(entity);
		}

		return null;

	},

	UpdateView: function(entity, view, game, delta) {

		if (entity instanceof Spaceship) {

			view.position.set(entity.position.x, -entity.position.y, 0);

			let bank = view.userData.bank;

			if (bank !== undefined) {
				let roll_rad  = (entity.roll || 0) * (Math.PI / 180);
				let pitch_rad = (entity.pitch || 0) * (Math.PI / 180);

				this.bank_roll_quat.setFromAxisAngle(this.bank_roll_axis, roll_rad);
				this.bank_pitch_quat.setFromAxisAngle(this.bank_pitch_axis, pitch_rad);
				bank.quaternion.copy(this.bank_roll_quat).multiply(this.bank_pitch_quat);
			}

			let exhaust = view.userData.exhaust;
			let time    = (game.time || 0) / 1000.0;

			if (exhaust !== undefined) {
				for (let l = 0; l < exhaust.left.length; l++) {
					UpdateExhaustEmitter(exhaust.left[l], entity.exhaust_left, time);
				}
				for (let r = 0; r < exhaust.right.length; r++) {
					UpdateExhaustEmitter(exhaust.right[r], entity.exhaust_right, time);
				}
			}

		} else if (entity instanceof StarDestroyer) {

			view.position.set(entity.position.x, -entity.position.y, 0);
			this.star_z_quat.setFromAxisAngle(this.star_z_axis, -(entity.angle + 90) * (Math.PI / 180));
			this.star_tilt_x_quat.setFromAxisAngle(this.bank_pitch_axis, entity.tilt_x || 0);
			this.star_tilt_y_quat.setFromAxisAngle(this.bank_roll_axis, entity.tilt_y || 0);
			view.quaternion.copy(this.star_tilt_x_quat).multiply(this.star_tilt_y_quat).multiply(this.star_z_quat);

			let shield_state = this.GetShieldState(entity, game);
			let shield_group = view.userData.shield;
			let shield_main  = view.userData.shieldMain;
			let shield_halo  = view.userData.shieldHalo;

			if (shield_state.pct > 0) {
				let color = shield_state.color;
				shield_group.visible = true;
				shield_main.material.opacity = (0.2 + shield_state.pct * 0.8) * shield_state.pulse;
				shield_main.material.color.setRGB(color[0] / 255.0, color[1] / 255.0, color[2] / 255.0, THREE.SRGBColorSpace);
				shield_halo.material.uniforms.uColor.value.setRGB(color[0] / 255.0, color[1] / 255.0, color[2] / 255.0, THREE.SRGBColorSpace);
				shield_halo.material.uniforms.uOpacity.value = (0.22 + shield_state.pct * 0.65) * shield_state.pulse * 0.85;
			} else {
				shield_group.visible = false;
			}

			let cannon_charge = view.userData.cannonCharge;
			if (cannon_charge !== undefined) {
				UpdateCannonCharge(cannon_charge, entity, game);
			}

		} else if (entity instanceof CookieEngineer) {

			view.position.set(entity.position.x, -entity.position.y, 0);
			view.userData.texture.needsUpdate = true;

		} else if (entity instanceof Meteor) {

			view.position.set(entity.position.x, -entity.position.y, 0);

			if (view.userData.kind === "model") {

				// Spin around an axis close to Z, matching the old planar rotation direction.
				// The small orthogonal tilt drifts slowly so different 3D facets catch the light.
				let time    = (game.time || 0) / 1000;
				let phase   = entity.spin_phase || 0;
				let drift   = entity.spin_drift || 0;
				let tilt_x  = (entity.spin_tilt_x || 0) + Math.sin(time * 0.75 + phase) * drift;
				let tilt_y  = (entity.spin_tilt_y || 0) + Math.cos(time * 0.55 + phase * 1.3) * drift;

				this.spin_axis.set(tilt_x, tilt_y, 1.0).normalize();
				view.quaternion.setFromAxisAngle(this.spin_axis, -entity.angle * (Math.PI / 180));

			} else {
				view.rotation.z = -entity.angle * (Math.PI / 180);
			}

		} else if (entity instanceof Cookie) {

			view.position.set(entity.position.x, -entity.position.y, 0);
			view.rotation.z = -entity.angle * (Math.PI / 180);

			if (view.userData.kind === "model") {
				let scale = Math.max(0.001, Math.min(1, entity.alpha));
				view.scale.set(scale, scale, scale);
			} else {
				view.material.opacity = entity.alpha;
			}

		} else if (entity instanceof Lazer) {

			view.position.set(entity.position.x, -entity.position.y, 3);
			view.rotation.z = -entity.angle * (Math.PI / 180);

			let visual_length = Math.max(0.001, entity.scale * entity.height);
			let beam = view.userData.beam;

			if (view.userData.kind === "model") {
				beam.scale.set(visual_length, 1, 1);
			} else {
				beam.scale.set(visual_length, entity.width, 1);
				beam.position.x = visual_length / 2;
			}

		} else if (entity instanceof Lightning) {

			UpdateLightningView(view, entity, game);

		} else if (entity instanceof Explosion) {

			UpdateExplosionView(view, entity, game, delta);

		} else if (entity instanceof Ripple) {

			view.position.set(entity.position.x, -entity.position.y, 4);
			view.scale.set(entity.radius, entity.radius, 1);
			let ripple = view.userData.ripple;
			let life   = Math.max(0, entity.life);
			ripple.main.material.opacity = life;
			ripple.halo.material.opacity = life * 0.35;

		}

	},

	UpdateLazerLights: function(game) {

		let slot = 0;
		let active = game.running === true ? game.entities.lazers : [];

		for (let l = 0; l < active.length && slot < this.lazer_lights.length; l++) {
			let lazer = active[l];

			if ((lazer instanceof Lazer) === false) {
				continue;
			}

			let length = Math.max(10, lazer.scale * lazer.height);
			let angle  = (lazer.angle || 0) * (Math.PI / 180);
			let dir_x  = Math.cos(angle);
			let dir_y  = -Math.sin(angle);
			let stops  = length > 100 ? [ 0.18, 0.50, 0.82 ] : [ 0.50 ];

			for (let s = 0; s < stops.length && slot < this.lazer_lights.length; s++) {
				let t = stops[s];
				let light = this.lazer_lights[slot];
				light.position.set(
					lazer.position.x + dir_x * length * t,
					-lazer.position.y + dir_y * length * t,
					24
				);
				light.intensity = 90000.0;
				light.distance  = 340.0;
				slot++;
			}
		}

		for (let l = slot; l < this.lazer_lights.length; l++) {
			this.lazer_lights[l].intensity = 0.0;
		}

	},

	UpdateExplosionLights: function(game) {

		let candidates = [];
		let effects = game.running === true ? game.entities.effects : [];

		for (let e = 0; e < effects.length; e++) {
			let explosion = effects[e];
			if ((explosion instanceof Explosion) === false) {
				continue;
			}
			for (let p = 0; p < explosion.particles.length; p++) {
				let particle = explosion.particles[p];
				let energy   = Math.max(0.0, particle.life / particle.maxlife);
				candidates.push({
					particle: particle,
					energy:   energy,
					age:      particle.age
				});
			}
		}

		candidates.sort((a, b) => b.energy - a.energy);

		for (let l = 0; l < this.explosion_lights.length; l++) {
			let light = this.explosion_lights[l];
			if (l < candidates.length) {
				let candidate = candidates[l];
				let particle  = candidate.particle;
				let temp      = Math.max(0.0, Math.min(1.0, 0.06 + candidate.age * 0.90));
				let color     = ExplosionColor(temp);
				light.position.set(particle.x, -particle.y, particle.z + 22.0);
				light.color.setRGB(color[0] / 255.0, color[1] / 255.0, color[2] / 255.0, THREE.SRGBColorSpace);
				light.intensity = 44000.0 * Math.pow(candidate.energy, 1.1);
				light.distance  = 360.0;
			} else {
				light.intensity = 0.0;
			}
		}

	},

	GetShieldState: function(entity, game) {

		let phase = this.aura_phases.get(entity);
		if (phase === undefined) {
			phase = Math.random() * Math.PI * 2;
			this.aura_phases.set(entity, phase);
		}

		let time = (game.time || 0) / 1000.0;
		let pct  = Math.max(0.0, Math.min(1.0, entity.shield / 200.0));
		let wave = 0.78 + 0.22 * Math.sin(time * 3.0 + phase);
		let since_hit = (game.time || 0) - (entity.events.hit || 0);
		let flash = since_hit >= 0 && since_hit < 200 ? 1.0 - (since_hit / 200.0) : 0.0;
		let color = InterpolateColor([ 180, 220, 255 ], [ 255, 15, 90 ], flash);

		return {
			phase: phase,
			time:  time,
			pct:   pct,
			pulse: wave,
			flash: flash,
			color: color
		};

	},

	UpdateRippleLights: function(game) {

		let effects = game.running === true ? game.entities.effects : [];
		let slot = 0;

		for (let e = 0; e < effects.length && slot < this.ripple_lights.length; e++) {
			let ripple = effects[e];
			if ((ripple instanceof Ripple) === false) continue;

			let life = Math.max(0.0, Math.min(1.0, ripple.life));
			let light = this.ripple_lights[slot];
			light.position.set(ripple.position.x, -ripple.position.y, 20.0);
			light.color.setRGB(180 / 255.0, 220 / 255.0, 255 / 255.0, THREE.SRGBColorSpace);
			light.intensity = 42000.0 * Math.pow(life, 1.15);
			light.distance  = 240.0 + ripple.radius * 2.2;
			slot++;
		}

		for (let l = slot; l < this.ripple_lights.length; l++) {
			this.ripple_lights[l].intensity = 0.0;
		}

	},

	UpdateLightningLights: function(game) {

		let active = game.running === true ? game.entities.lazers : [];
		let slot = 0;
		let time = (game.time || 0) / 1000.0;

		for (let l = 0; l < active.length && slot < this.lightning_lights.length; l++) {
			let lightning = active[l];
			if ((lightning instanceof Lightning) === false) continue;

			let view = this.views.get(lightning);
			let data = view !== undefined ? view.userData.lightning : undefined;
			if (data === undefined) continue;

			let state = GetLightningPulse(lightning, time);
			if (state.pulse <= 0.001) continue;

			let points = data.activePoints;
			if (points === undefined || points.length === 0) continue;

			let indices = [
				0,
				Math.floor((points.length - 1) / 3),
				Math.floor((points.length - 1) * 2 / 3),
				points.length - 1
			];
			let multipliers = [ 0.62, 0.74, 0.86, 1.0 ];
			let hot = Math.max(0.0, Math.min(1.0, state.pulse * 1.15));

			for (let k = 0; k < indices.length && slot < this.lightning_lights.length; k++) {
				let point = points[indices[k]];
				let light = this.lightning_lights[slot];
				light.position.set(point.x, point.y, point.z + 10.0);
				light.color.setRGB(
					(0.36 + 0.58 * hot),
					(0.58 + 0.36 * hot),
					1.0,
					THREE.SRGBColorSpace
				);
				light.intensity = 65000.0 * state.pulse * multipliers[k];
				light.distance  = 340.0;
				slot++;
			}
		}

		for (let l = slot; l < this.lightning_lights.length; l++) {
			this.lightning_lights[l].intensity = 0.0;
		}

	},

	UpdateStarfield: function(game) {

		let width  = this.viewport_width;
		let height = this.viewport_height;
		let particles = game.starfield.particles;
		let attr = this.star_geometry.getAttribute("position");

		for (let p = 0; p < particles.length && p < attr.count; p++) {
			let particle = particles[p];
			attr.setXYZ(p, particle.x - width / 2, height / 2 - particle.y, 0);
		}
		attr.needsUpdate = true;
		this.star_material.opacity = game.starfield.alpha;

	},

	UpdateDebug: function(game) {

		if (game.debug !== true) {
			this.debug_lines.visible = false;
			return;
		}

		this.debug_lines.visible = true;
		let positions = [];
		let colors    = [];
		let world_w   = game.camera.world.width;
		let world_h   = game.camera.world.height;

		let addSegment = (x1, y1, z1, x2, y2, z2, r, g, b) => {
			positions.push(x1, -y1, z1, x2, -y2, z2);
			colors.push(r, g, b, r, g, b);
		};

		addSegment(-world_w / 2 + 2, -world_h / 2, 6, -world_w / 2 + 2, world_h / 2, 6, 1, 1, 0);
		addSegment( world_w / 2 - 2, -world_h / 2, 6,  world_w / 2 - 2, world_h / 2, 6, 1, 1, 0);

		let entities = [ game.player ].concat(game.entities.enemies, game.entities.lazers);
		for (let e = 0; e < entities.length; e++) {
			let entity = entities[e];
			if (entity === null || entity.collider === undefined) {
				continue;
			}
			let collider = entity.collider;
			let angle = (entity.angle || 0) * Math.PI / 180;
			let cos = Math.cos(angle);
			let sin = Math.sin(angle);
			let transform = (lx, ly) => ({
				x: entity.position.x + lx * cos - ly * sin,
				y: entity.position.y + lx * sin + ly * cos
			});

			if (collider.type === "sphere") {
				let steps = 24;
				for (let s = 0; s < steps; s++) {
					let a1 = (Math.PI * 2 / steps) * s;
					let a2 = (Math.PI * 2 / steps) * (s + 1);
					let x1 = entity.position.x + Math.cos(a1) * collider.radius;
					let y1 = entity.position.y + Math.sin(a1) * collider.radius;
					let x2 = entity.position.x + Math.cos(a2) * collider.radius;
					let y2 = entity.position.y + Math.sin(a2) * collider.radius;
					addSegment(x1, y1, 7, x2, y2, 7, 0, 1, 0);
				}
			} else if (collider.type === "box") {
				let hw = collider.width / 2;
				let hh = collider.height / 2;
				let corners = [
					transform(-hw, -hh), transform(hw, -hh),
					transform(hw, hh), transform(-hw, hh)
				];
				for (let c = 0; c < 4; c++) {
					let a = corners[c];
					let b = corners[(c + 1) % 4];
					addSegment(a.x, a.y, 7, b.x, b.y, 7, 0, 1, 0);
				}
			} else if (collider.type === "capsule") {
				let a = transform(collider.offset.x, collider.offset.y);
				let b = transform(collider.offset.x + collider.length, collider.offset.y);
				addSegment(a.x, a.y, 7, b.x, b.y, 7, 0, 1, 0);
				let r = collider.radius;
				for (let s = 0; s < 12; s++) {
					let a1 = (Math.PI * 2 / 12) * s;
					let a2 = (Math.PI * 2 / 12) * (s + 1);
					addSegment(a.x + Math.cos(a1) * r, a.y + Math.sin(a1) * r, 7, a.x + Math.cos(a2) * r, a.y + Math.sin(a2) * r, 7, 0, 1, 0);
					addSegment(b.x + Math.cos(a1) * r, b.y + Math.sin(a1) * r, 7, b.x + Math.cos(a2) * r, b.y + Math.sin(a2) * r, 7, 0, 1, 0);
				}
			}
		}

		this.debug_geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
		this.debug_geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

	},

	Dispose: function() {

		for (let [ entity, view ] of this.views) {
			this.scene.remove(view);
			DisposeObject(view);
		}
		this.views.clear();

		for (let texture of this.sprite_textures.values()) {
			texture.dispose();
		}
		this.sprite_textures.clear();

		this.star_geometry.dispose();
		this.star_material.dispose();
		this.debug_geometry.dispose();
		this.debug_material.dispose();

		this.renderer.dispose();

		let context = this.renderer.getContext();
		if (context !== null && context.isContextLost() === false && typeof this.renderer.forceContextLoss === "function") {
			this.renderer.forceContextLoss();
		}

	},

	Render: function(game, delta) {

		let width  = game.canvas.width;
		let height = game.canvas.height;

		if (width !== this.viewport_width || height !== this.viewport_height) {
			this.ResizeTo(width, height);
		}

		this.world_width  = game.camera.world.width;
		this.world_height = game.camera.world.height;
		this.background_camera.left   = -width / 2;
		this.background_camera.right  =  width / 2;
		this.background_camera.top    =  height / 2;
		this.background_camera.bottom = -height / 2;
		this.background_camera.updateProjectionMatrix();

		let shake_x = 0;
		let shake_y = 0;

		if (game.running === true && game.events.shake.start !== null) {
			shake_x = (Math.random() - 0.5) * game.events.shake.intensity;
			shake_y = (Math.random() - 0.5) * game.events.shake.intensity;
		}

		this.camera.position.set(game.camera.position.x + shake_x, shake_y, this.distance);
		this.camera.lookAt(game.camera.position.x + shake_x, shake_y, 0);
		this.camera.updateMatrixWorld();

		this.UpdateStarfield(game);

		let active = [];
		if (game.running === true) {
			active.push(game.player);
			for (let e = 0; e < game.entities.enemies.length; e++) {
				active.push(game.entities.enemies[e]);
			}
			for (let l = 0; l < game.entities.lazers.length; l++) {
				active.push(game.entities.lazers[l]);
			}
			for (let e = 0; e < game.entities.effects.length; e++) {
				active.push(game.entities.effects[e]);
			}
		}

		let seen = new Set();

		for (let a = 0; a < active.length; a++) {
			let entity = active[a];
			if (entity === null || entity === undefined) {
				continue;
			}
			seen.add(entity);
			let view = this.views.get(entity);
			if (view === undefined) {
				view = this.CreateView(entity, game);
				if (view !== null) {
					this.views.set(entity, view);
					this.scene.add(view);
				}
			}
			if (view !== null && view !== undefined) {
				this.UpdateView(entity, view, game, delta);
			}
		}

		for (let [ entity, view ] of this.views) {
			if (seen.has(entity) === false) {
				this.scene.remove(view);
				DisposeObject(view);
				this.views.delete(entity);
			}
		}

		this.UpdateDebug(game);
		this.UpdateLazerLights(game);
		this.UpdateExplosionLights(game);
		this.UpdateRippleLights(game);
		this.UpdateLightningLights(game);

		this.renderer.clear();
		this.renderer.render(this.background_scene, this.background_camera);
		this.renderer.clearDepth();
		this.renderer.render(this.scene, this.camera);

	}

};
