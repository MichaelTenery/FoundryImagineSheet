// @START (CODE)
// @MARKER HIDE RULES
//==================================================================================================================
// A character's natural Hide: what their race (or a trait they hold) gives them against every blow.
//
// "Hide isn't showing on the character sheet (ala races like Taurian) nor being handled when doing damage. Hide is
// after armor but removes 1 for 1 from the remaining damage after armor." (W. Michael Tenery III, 2026-12-09.)
// The damage code already took body.hide off after armour (resolveAreaDamage, combat-rules.mjs); nothing ever
// worked the figure out for a character, so it stood at 0.
//
// Ported from his ability switch (sheet-worker.js:46416-46510, the Hide cases) and setBodyHeaderValues (102700):
//   a flat Hide(N)                 N points
//   a Hide that grows with END     one point per so many Endurance, rounded up, at least 1, up to a ceiling
//   a Famorian's evoked Hide       Thick Skin, one point per title, at most 10
//   his temporary modifier         added on top when it is above 0 (body.hide, the Temporary Modifiers panel)
// Where a character has more than one Hide the strongest counts; they do not add (his 48060: "only drop all the
// weaker ones").
//
// Hide(Scales/Shell) is NOT here, on purpose: his switch records two figures for it (10 and 20) that his header
// never reads, so it gives nothing on his sheet. Left for him to say what the two are.
//
// Nothing here talks to Foundry or rolls a die.
//==================================================================================================================

// His abilities dictionary's own figures, as the abilities pack carries them (value1, value2).
//
//      ability name                     points, or END per point      the most it gives (0: a flat figure)
export const HIDE_ABILITIES = {
	"Hide(4)":                          [ 4, 0 ],
	"Hide(5)":                          [ 5, 0 ],
	"Hide(6)":                          [ 6, 0 ],
	"Hide(8)":                          [ 8, 0 ],
	"Hide(10)":                         [ 10, 0 ],
	"Hide(15)":                         [ 15, 0 ],
	"Hide(20)":                         [ 20, 0 ],
	"Hide(1/1)":                        [ 1, 30 ],
	"Hide(1/2)":                        [ 2, 30 ],
	"Hide(1/3)":                        [ 3, 25 ],
	"Hide(1/4)":                        [ 4, 20 ],
	"Hide(1/5)":                        [ 5, 15 ],
	"Hide(1/6)":                        [ 6, 10 ],
	"Hide(Bark)":                       [ 4, 20 ],
	"Hide(Bone)":                       [ 2, 30 ],
	"Hide(Carapace)":                   [ 2, 30 ],
	"Hide(Chitinous)":                  [ 2, 30 ],
	"Hide(Crystal)":                    [ 2, 30 ],
	"Hide(Crystal Plant Fiber)":        [ 2, 20 ],
	"Hide(Crystal Plant Fibers)":       [ 2, 30 ],
	"Hide(Feathers)":                   [ 6, 15 ],
	"Hide(Feathers/Fur)":               [ 6, 15 ],
	"Hide(Feathers/Scales)":            [ 3, 30 ],
	"Hide(Fibrous)":                    [ 5, 15 ],
	"Hide(Fur)":                        [ 5, 20 ],
	"Hide(Scale)":                      [ 3, 20 ],
	"Hide(Scales)":                     [ 3, 20 ],
	"Hide(Scales/Feathers)":            [ 3, 30 ],
	"Hide(Skin)":                       [ 6, 20 ]
};

	// This is the function which works one Hide out from its two figures: [points, 0] is flat, [END per point,
	// ceiling] grows with Endurance -- his parseInt((END/per)+0.99)||1, then the ceiling.
	export function resolveHideFigures(tmpvalue, tmpmost, tmpendurance) {
		var tmpfirst = parseInt(tmpvalue) || 0;
		var tmpceiling = parseInt(tmpmost) || 0;
		if (tmpfirst <= 0) { return 0; }
		if (tmpceiling <= 0) { return tmpfirst; }
		var tmphide = parseInt(((parseInt(tmpendurance) || 0) / tmpfirst) + 0.99) || 1;
		return Math.min(tmphide, tmpceiling);
	}

	// This is the function which says what natural Hide a character has.
	//
	//   tmpinput = {
	//       abilities:     the race's ability names
	//       traits:        the character's own ability traits, [{ name, canonicalName, value1, value2 }]
	//       endurance:     the character's Endurance
	//       thickSkin:     a Famorian who has evoked Hide
	//       title:         the character's title, for the evoked Hide
	//   }
	//
	// Returns { points, source } -- source names the Hide that won, "" for none.
	export function getNaturalHide(tmpinput) {
		var tmpbest = { points: 0, source: "" };
		var tmpoffer = (tmppoints, tmpsource) => {
			if (tmppoints > tmpbest.points) { tmpbest = { points: tmppoints, source: tmpsource }; }
		};

		for (const tmpname of tmpinput?.abilities ?? []) {
			var tmprow = HIDE_ABILITIES[tmpname];
			// A homebrew race may name a flat figure of its own, "Hide(12)".
			var tmpflat = /^Hide\((\d+)\)$/.exec("" + tmpname);
			if (!tmprow && tmpflat) { tmprow = [ parseInt(tmpflat[1]), 0 ]; }
			if (tmprow) { tmpoffer(resolveHideFigures(tmprow[0], tmprow[1], tmpinput.endurance), tmpname); }
		}

		// A trait the character holds carries its own figures, so a Game Master's own Hide needs no code.
		for (const tmptrait of tmpinput?.traits ?? []) {
			var tmpname2 = "" + (tmptrait.canonicalName || tmptrait.name || "");
			if (!tmpname2.startsWith("Hide") || tmpname2 == "Hide(Scales/Shell)") { continue; }
			tmpoffer(resolveHideFigures(tmptrait.value1, tmptrait.value2, tmpinput.endurance), tmpname2);
		}

		if (tmpinput?.thickSkin) {
			tmpoffer(Math.min(Math.max(1, parseInt(tmpinput.title) || 0), 10), "Hide Thick Skin");
		}
		return tmpbest;
	}

// @MARKER ADD NEW hide functions HERE
// @END (CODE)
