
import { Init as InitAvatar } from "./avatar/Init.mjs";
import { LoadGame } from "./game.mjs";

(() => {

	let figure = document.querySelector("figure#avatar");

	InitAvatar(figure).then((avatar) => {

		LoadGame(avatar, document.body).then((game) => {

			window.Refuse = () => {

				game.Init();
				game.UnlockSecret();

				if (game.IsFinished() === true) {
					game.Start("secret");
				} else {
					game.Start("level1");
				}

			};

		});

	});

})();

