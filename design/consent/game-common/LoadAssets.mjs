
import { LoadImage  } from "../common/image/LoadImage.mjs";
import { LoadMusic  } from "../common/music/LoadMusic.mjs";
import { LoadSound  } from "../common/sound/LoadSound.mjs";
import { LoadSpeech } from "../common/speech/LoadSpeech.mjs";

const base = new URL(".", import.meta.url);

export const SpeechURLs = {
	"consent": {
		config: new URL("./speeches/consent.json", base),
		audio:  [ new URL("./speeches/consent.m4a", base), new URL("./speeches/consent.mp3", base), new URL("./speeches/consent.opus", base) ]
	},
	"game-level1": {
		config: new URL("./speeches/game-level1.json", base),
		audio:  [ new URL("./speeches/game-level1.m4a", base), new URL("./speeches/game-level1.mp3", base), new URL("./speeches/game-level1.opus", base) ]
	},
	"game-level2": {
		config: new URL("./speeches/game-level2.json", base),
		audio:  [ new URL("./speeches/game-level2.m4a", base), new URL("./speeches/game-level2.mp3", base), new URL("./speeches/game-level2.opus", base) ]
	},
	"game-level3": {
		config: new URL("./speeches/game-level3.json", base),
		audio:  [ new URL("./speeches/game-level3.m4a", base), new URL("./speeches/game-level3.mp3", base), new URL("./speeches/game-level3.opus", base) ]
	},
	"game-over": {
		config: new URL("./speeches/game-over.json", base),
		audio:  [ new URL("./speeches/game-over.m4a", base), new URL("./speeches/game-over.mp3", base), new URL("./speeches/game-over.opus", base) ]
	},
	"game-secret": {
		config: new URL("./speeches/game-secret.json", base),
		audio:  [ new URL("./speeches/game-secret.m4a", base), new URL("./speeches/game-secret.mp3", base), new URL("./speeches/game-secret.opus", base) ]
	},
	"me-want-cookies": {
		config: new URL("./speeches/me-want-cookies.json", base),
		audio:  [ new URL("./speeches/me-want-cookies.m4a", base), new URL("./speeches/me-want-cookies.mp3", base), new URL("./speeches/me-want-cookies.opus", base) ]
	},
	"no-consent": {
		config: new URL("./speeches/no-consent.json", base),
		audio:  [ new URL("./speeches/no-consent.m4a", base), new URL("./speeches/no-consent.mp3", base), new URL("./speeches/no-consent.opus", base) ]
	}
};

export const LoadGameAssets = () => {

	let loads = [

		LoadMusic("game-boss",   [ new URL("./music/game-boss.m4a", base),   new URL("./music/game-boss.mp3", base),   new URL("./music/game-boss.opus", base)   ]),
		LoadMusic("game-level",  [ new URL("./music/game-level.m4a", base),  new URL("./music/game-level.mp3", base),  new URL("./music/game-level.opus", base)  ]),
		LoadMusic("game-over",   [ new URL("./music/game-over.m4a", base),   new URL("./music/game-over.mp3", base),   new URL("./music/game-over.opus", base)   ]),
		LoadMusic("game-secret", [ new URL("./music/game-secret.m4a", base), new URL("./music/game-secret.mp3", base), new URL("./music/game-secret.opus", base) ]),
		LoadMusic("game-start",  [ new URL("./music/game-start.m4a", base),  new URL("./music/game-start.mp3", base),  new URL("./music/game-start.opus", base)  ]),

		// Game Sounds
		LoadSound("damage",    [ new URL("./sounds/damage.m4a", base),    new URL("./sounds/damage.mp3", base),    new URL("./sounds/damage.opus", base)    ]),
		LoadSound("explosion", [ new URL("./sounds/explosion.m4a", base), new URL("./sounds/explosion.mp3", base), new URL("./sounds/explosion.opus", base) ]),
		LoadSound("lazer",     [ new URL("./sounds/lazer.m4a", base),     new URL("./sounds/lazer.mp3", base),     new URL("./sounds/lazer.opus", base)     ]),
		LoadSound("ripple",    [ new URL("./sounds/ripple.m4a", base),    new URL("./sounds/ripple.mp3", base),    new URL("./sounds/ripple.opus", base)    ]),

		// Game Entities
		LoadImage("gui/Status",          new URL("./entities/gui/Status.png", base)         ),
		LoadImage("Cookie",              new URL("./entities/Cookie.png", base)             ),
		LoadImage("Explosion",           new URL("./entities/Explosion.png", base)          ),
		LoadImage("MeteorSand",          new URL("./entities/MeteorSand.png", base)         ),
		LoadImage("MeteorStone",         new URL("./entities/MeteorStone.png", base)        ),
		LoadImage("Spaceship",           new URL("./entities/Spaceship.png", base)          ),
		LoadImage("StarDestroyer",       new URL("./entities/StarDestroyer.png", base)      ),
		LoadImage("StarDestroyerCannon", new URL("./entities/StarDestroyerCannon.png", base)),

		// Game Entity Sounds
		LoadSound("CookieEngineerCharge",      [ new URL("./entities/CookieEngineerCharge.m4a", base),      new URL("./entities/CookieEngineerCharge.mp3", base),      new URL("./entities/CookieEngineerCharge.opus", base)      ]),
		LoadSound("CookieEngineerLightning",   [ new URL("./entities/CookieEngineerLightning.m4a", base),   new URL("./entities/CookieEngineerLightning.mp3", base),   new URL("./entities/CookieEngineerLightning.opus", base)   ]),
		LoadSound("StarDestroyerCannonCharge", [ new URL("./entities/StarDestroyerCannonCharge.m4a", base), new URL("./entities/StarDestroyerCannonCharge.mp3", base), new URL("./entities/StarDestroyerCannonCharge.opus", base) ]),
		LoadSound("StarDestroyerCannonLazer",  [ new URL("./entities/StarDestroyerCannonLazer.m4a", base),  new URL("./entities/StarDestroyerCannonLazer.mp3", base),  new URL("./entities/StarDestroyerCannonLazer.opus", base)  ])

	];

	for (let [ name, speech ] of Object.entries(SpeechURLs)) {
		loads.push(LoadSpeech(name, speech.config, speech.audio));
	}

	return Promise.all(loads);

};
