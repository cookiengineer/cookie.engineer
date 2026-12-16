
import { Avatar     } from "../avatar/Avatar.mjs";
import { Game       } from "./Game.mjs";
import { LoadModel      } from "../common/model/LoadModel.mjs";
import { LoadGameAssets } from "../game-common/LoadAssets.mjs";

export const Init = (avatar, wrapper, options) => {

	avatar  = typeof avatar === "object" && avatar instanceof Avatar ? avatar  : null;
	wrapper = typeof wrapper === "object"                            ? wrapper : null;
	options = typeof options === "object" && options !== null        ? options : {};

	let onFatal = typeof options.onFatal === "function" ? options.onFatal : null;

	const base = new URL(".", import.meta.url);

	return new Promise((resolve, reject) => {

		return Promise.all([
			LoadGameAssets(),

			// Optional WebGL 3D Assets (fall back to sprites when unavailable)
			LoadModel("Spaceship", new URL("./entities/Spaceship.glb", base)),
			LoadModel("Cookie_A", new URL("./entities/CookieA.glb", base)),
			LoadModel("Cookie_B", new URL("./entities/CookieB.glb", base)),
			LoadModel("Cookie_C", new URL("./entities/CookieC.glb", base)),
			LoadModel("MeteorSand1",  new URL("./entities/MeteorSand1.glb", base)),
			LoadModel("MeteorSand2",  new URL("./entities/MeteorSand2.glb", base)),
			LoadModel("MeteorSand3",  new URL("./entities/MeteorSand3.glb", base)),
			LoadModel("MeteorSand4",  new URL("./entities/MeteorSand4.glb", base)),
			LoadModel("MeteorStone1", new URL("./entities/MeteorStone1.glb", base)),
			LoadModel("MeteorStone2", new URL("./entities/MeteorStone2.glb", base)),
			LoadModel("MeteorStone3", new URL("./entities/MeteorStone3.glb", base)),
			LoadModel("MeteorStone4", new URL("./entities/MeteorStone4.glb", base)),
			LoadModel("Lazer", new URL("./entities/Lazer.glb", base)),
			LoadModel("StarDestroyer", new URL("./entities/StarDestroyer.glb", base)),
			LoadModel("StarDestroyerCannon", new URL("./entities/StarDestroyerCannon.glb", base))
		]).then(() => {

			let width  = window.innerWidth;
			let height = window.innerHeight;

			let game;
			try {
				game = new Game(avatar, wrapper, width, height);
			} catch (err) {
				reject(err);
				return;
			}

			let disposed       = false;
			let pointer_timer  = null;
			let previous_state = {
				IsGameRunning: avatar.IsGameRunning,
				OnGameStart:   avatar.OnGameStart
			};

			const on_context_lost = (event) => {

				event.preventDefault();

				if (disposed === false && onFatal !== null) {
					onFatal(new Error("WebGL context lost"));
				}

			};

			const on_shader_error = () => {

				if (disposed === false && onFatal !== null) {
					onFatal(new Error("WebGL shader compilation failed"));
				}

			};

			const on_pointerdown = (event) => {

				pointer_timer = setTimeout(() => {

					pointer_timer = null;

					if (disposed === true) {
						return;
					}

					if (window.innerWidth >= 800) {

						if (game.running === false) {

							game.avatar.Speak("me-want-cookies", () => {
								if (disposed === false) {
									game.consent.Show();
								}
							});

						}

					}

				}, 250);

				event.stopPropagation();
				event.preventDefault();

			};

			const on_resize = () => {
				if (disposed === false) {
					game.ResizeTo(window.innerWidth, window.innerHeight);
				}
			};

			game.canvas.addEventListener("webglcontextlost", on_context_lost, false);

			if (game.renderer !== undefined && game.renderer.renderer !== undefined && game.renderer.renderer.debug !== undefined) {
				game.renderer.renderer.debug.onShaderError = on_shader_error;
			}

			if (onFatal !== null && game.renderer !== undefined && typeof game.renderer.Render === "function") {

				let render = game.renderer.Render;

				game.renderer.Render = function(...args) {

					if (disposed === true) {
						return;
					}

					try {
						return render.apply(this, args);
					} catch (err) {
						onFatal(err);
					}

				};

			}

			game.Dispose = () => {

				if (disposed === true) {
					return;
				}

				disposed = true;

				if (pointer_timer !== null) {
					clearTimeout(pointer_timer);
					pointer_timer = null;
				}

				document.removeEventListener("pointerdown", on_pointerdown, true);
				window.removeEventListener("resize", on_resize);
				game.canvas.removeEventListener("webglcontextlost", on_context_lost, false);

				if (game.renderer !== undefined && game.renderer.renderer !== undefined && game.renderer.renderer.debug !== undefined) {
					game.renderer.renderer.debug.onShaderError = null;
				}

				avatar.IsGameRunning = previous_state.IsGameRunning;
				avatar.OnGameStart   = previous_state.OnGameStart;

				if (game.consent !== undefined && game.consent.element !== undefined && game.consent.element.parentNode !== null) {
					game.consent.element.parentNode.removeChild(game.consent.element);
				}

				if (game.dialog !== undefined && typeof game.dialog.Hide === "function") {
					game.dialog.Hide();
				}

				game.Destroy();

				if (game.renderer !== undefined && typeof game.renderer.Dispose === "function") {
					game.renderer.Dispose();
				}

			};

			avatar.IsGameRunning = () => {
				return game.IsRunning();
			};

			avatar.OnGameStart = () => {

				game.Init();
				game.UnlockSecret();
				game.Start("level1");

			};

			document.addEventListener("pointerdown", on_pointerdown, {
				capture: true,
				once:    true
			});

			wrapper.appendChild(game.consent.element);

			window.addEventListener("resize", on_resize);

			resolve(game);

		}).catch((err) => {
			reject(err);
		});

	});

};
