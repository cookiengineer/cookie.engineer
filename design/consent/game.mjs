
import { Init as InitAvatar } from "./avatar/Init.mjs";

const SupportsWebGL = () => {

	if (typeof window === "undefined" || typeof document === "undefined") {
		return false;
	}

	if (typeof window.WebGL2RenderingContext === "undefined") {
		return false;
	}

	try {

		let canvas = document.createElement("canvas");
		let context = canvas.getContext("webgl2");

		if (context === null) {
			return false;
		}

		let extension = context.getExtension("WEBGL_lose_context");
		if (extension !== null) {
			extension.loseContext();
		}

		return true;

	} catch (err) {
		return false;
	}

};

const LoadBackend = async (name) => {

	if (name === "webgl") {
		return (await import("./game-webgl/Init.mjs")).Init;
	}

	return (await import("./game-canvas2d/Init.mjs")).Init;

};

const CaptureState = (game) => {

	let statistics = {};
	if (game.statistics !== null && typeof game.statistics === "object") {
		for (let [ name, stats ] of Object.entries(game.statistics)) {
			statistics[name] = {
				missed:  stats.missed  || 0,
				killed:  stats.killed  || 0,
				spawned: stats.spawned || 0
			};
		}
	}

	let running = game.running === true;
	let level   = null;

	if (game.level !== null && typeof game.level === "object" && typeof game.level.id === "string") {
		level = game.level.id;
	} else if (running === true) {
		level = "level1";
	}

	return {
		debug:          game.debug === true,
		testing:        game.testing === true,
		running:        running,
		paused:         game.paused === true,
		level:          level,
		statistics:     statistics,
		secretUnlocked: game.levels !== undefined && game.levels !== null ? game.levels.secret !== undefined : false,
		consentVisible: game.consent !== undefined && game.consent !== null && game.consent.element !== null ? game.consent.element.className === "active" : false
	};

};

const RestoreState = (game, snapshot) => {

	if (snapshot === null) {
		return;
	}

	game.debug = snapshot.debug;
	if (snapshot.running === true || snapshot.paused === true) {
		game.testing = snapshot.testing;
	}

	if (snapshot.secretUnlocked === true && typeof game.UnlockSecret === "function") {
		if (game.levels.secret === undefined) {
			game.UnlockSecret();
		}
	}

	if (game.statistics !== null && typeof game.statistics === "object") {
		for (let [ name, stats ] of Object.entries(snapshot.statistics)) {
			game.statistics[name] = {
				missed:  stats.missed,
				killed:  stats.killed,
				spawned: stats.spawned
			};
		}
	}

	if (snapshot.consentVisible === true && game.consent !== undefined && game.consent !== null) {
		game.consent.Show();
	}

	if (snapshot.running === true && typeof snapshot.level === "string") {
		if (typeof game.Init === "function") {
			game.Init();
		}
		if (typeof game.Start === "function") {
			game.Start(snapshot.level);
		}
	}

};

export const LoadGame = (avatar, wrapper, onReady) => {

	let active     = null;
	let generation = 0;
	let disposed   = false;

	const facade = new Proxy({}, {

		get: (target, property) => {

			if (active === null) {
				return undefined;
			}

			let value = active[property];
			if (typeof value === "function") {
				return value.bind(active);
			}

			return value;

		},

		set: (target, property, value) => {

			if (active === null) {
				return false;
			}

			active[property] = value;
			return true;

		},

		has: (target, property) => {

			if (active === null) {
				return false;
			}

			return property in active;

		}

	});

	const DisposeBackend = (game) => {

		if (game === null || typeof game !== "object") {
			return;
		}

		try {

			if (typeof game.Dispose === "function") {
				game.Dispose();
			} else if (typeof game.Destroy === "function") {
				game.Destroy();
			}

		} catch (err) {
			console.warn("Game backend could not be disposed cleanly.", err);
		}

	};

	const Fallback = (failed, reason) => {

		if (disposed === true || active !== failed) {
			return;
		}

		let snapshot = CaptureState(failed);

		generation++;
		active = null;

		console.warn("WebGL game failed, falling back to Canvas2D.", reason);
		DisposeBackend(failed);

		StartBackend("canvas2d", snapshot).then((game) => {

			if (game === null && disposed === false) {
				console.error("Canvas2D game could not be initialized.");
			}

		}).catch((err) => {
			console.error("Canvas2D game could not be initialized.", err);
		});

	};

	const StartBackend = async (name, snapshot) => {

		let token = ++generation;
		let Init  = await LoadBackend(name);

		if (token !== generation || disposed === true) {
			return null;
		}

		let instance    = null;
		let failed      = false;
		let fatal_error = null;

		const onFatal = (error) => {

			if (failed === true || disposed === true || token !== generation) {
				return;
			}

			failed      = true;
			fatal_error = error;

			if (instance !== null) {
				queueMicrotask(() => {
					if (disposed === false && token === generation && instance !== null) {
						Fallback(instance, error);
					}
				});
			}

		};

		let game = await Init(avatar, wrapper, { onFatal: onFatal });

		if (token !== generation || disposed === true) {
			DisposeBackend(game);
			return null;
		}

		if (fatal_error !== null) {
			DisposeBackend(game);
			throw fatal_error;
		}

		if (game === null || typeof game !== "object") {
			throw new Error("Game backend did not return a game instance.");
		}

		instance = game;
		active   = game;

		RestoreState(game, snapshot);

		if (typeof onReady === "function") {
			onReady(game);
		}

		return facade;

	};

	const Boot = async () => {

		if (SupportsWebGL() === true) {

			try {

				let game = await StartBackend("webgl", null);
				if (game !== null) {
					return facade;
				}

			} catch (err) {
				console.warn("WebGL game could not be initialized, falling back to Canvas2D.", err);
			}

		}

		let game = await StartBackend("canvas2d", null);
		if (game === null) {
			throw new Error("Canvas2D game could not be initialized.");
		}

		return facade;

	};

	return Boot();

};

(() => {

	let button_level1 = document.querySelector("button[data-action=\"start-level1\"]");
	let button_level2 = document.querySelector("button[data-action=\"start-level2\"]");
	let button_level3 = document.querySelector("button[data-action=\"start-level3\"]");
	let button_secret = document.querySelector("button[data-action=\"start-secret\"]");
	let start_resized = Array.from(document.querySelectorAll("button[data-action=\"start-resized\"]"));
	let figure        = document.querySelector("figure#avatar");

	if (button_level1 === null || button_level2 === null || button_level3 === null || button_secret === null || figure === null) {
		return;
	}

	let query    = window.location.search || "";
	let debugging = query.includes("?debug") || query.includes("&debug");
	let debug_bridge = null;

	let onReady = (backend) => {

		if (debugging === false) {
			return;
		}

		if (debug_bridge === null) {
			debug_bridge = import("./game-common/DebugBridge.mjs");
		}

		debug_bridge.then((module) => {

			backend.debug = true;
			module.AttachDebugBridge(backend);

		});

	};

	InitAvatar(figure).then((avatar) => {

		LoadGame(avatar, document.body, onReady).then((game) => {

			if (debugging === true) {

				window.AVATAR = avatar;
				window.AVATAR.debug = true;

				window.GAME = game;
				window.GAME.debug = true;

			}

			button_level1.addEventListener("click", () => {

				game.Init();
				game.Start("level1");

			});

			button_level2.addEventListener("click", () => {

				game.Init();

				game.statistics["level1"] = {
					missed:   0,
					killed:  78,
					spawned: 78
				};

				game.Start("level2");

			});

			button_level3.addEventListener("click", () => {

				game.Init();

				game.statistics["level1"] = {
					missed:   0,
					killed:  78,
					spawned: 78
				};
				game.statistics["level2"] = {
					missed:   0,
					killed:  86,
					spawned: 86
				};

				game.Start("level3");

			});

			button_secret.addEventListener("click", () => {

				game.Init();
				game.UnlockSecret();

				game.statistics["level1"] = {
					missed:   0,
					killed:  78,
					spawned: 78
				};
				game.statistics["level2"] = {
					missed:   0,
					killed:  86,
					spawned: 86
				};
				game.statistics["level3"] = {
					missed:   0,
					killed:  17,
					spawned: 17
				};

				game.Start("secret");

			});

			start_resized.forEach((button) => {

				button.addEventListener("click", () => {

					let resolution = button.getAttribute("data-resolution");
					if (resolution !== null) {

						let width  = Number.parseInt(resolution.split("x").shift(), 10);
						let height = Number.parseInt(resolution.split("x").pop(), 10);

						if (Number.isNaN(width) === false && Number.isNaN(height) === false) {

							game.Init();

							game.ResizeTo(width, height);

							game.Start("level1");

						}

					}

				});


			});

		}).catch((err) => {
			console.error("Consent game could not be initialized.", err);
		});

	});

})();
