
import { Avatar     } from "../avatar/Avatar.mjs";
import { Game       } from "./Game.mjs";
import { LoadGameAssets } from "../game-common/LoadAssets.mjs";

export const Init = (avatar, wrapper, options) => {

	avatar  = typeof avatar === "object" && avatar instanceof Avatar ? avatar  : null;
	wrapper = typeof wrapper === "object"                            ? wrapper : null;
	options = typeof options === "object" && options !== null        ? options : {};

	return new Promise((resolve, reject) => {

		return LoadGameAssets().then(() => {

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

				avatar.IsGameRunning = previous_state.IsGameRunning;
				avatar.OnGameStart   = previous_state.OnGameStart;

				if (game.consent !== undefined && game.consent.element !== undefined && game.consent.element.parentNode !== null) {
					game.consent.element.parentNode.removeChild(game.consent.element);
				}

				if (game.dialog !== undefined && typeof game.dialog.Hide === "function") {
					game.dialog.Hide();
				}

				game.Destroy();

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
