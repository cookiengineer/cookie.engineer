
export const AttachDebugBridge = function(game) {

	game.testing = false;

	game.Step = function(delta) {

		this.Update(delta);

	};

	game.Draw = function() {

		this.Render(16);

	};

};
