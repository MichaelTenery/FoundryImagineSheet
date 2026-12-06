// @START (CODE)
// @MARKER NPC GENERATOR RULES
//==================================================================================================================
// The Quick NPC generator: a person -- a bandit, a town guard, a hedge wizard, a priest of the local temple --
// made in one press, by the SAME rules the character generator uses. Asked for at the table (2026-12): "they
// like the character creator but want something to make NPCs with".
//
// Nothing here is a new rule. It fills in a character generator state (chargen-view.mjs newGeneratorState)
// the way a quick-handed Game Master would -- roll, re-roll until the class is qualified for, take the
// Required social skills and fill the rest, roll the body and looks, take the class's alignment -- and hands
// it to deriveGenerator and choicesFromState, so the actor assembleCharacter builds is the one a player
// would have got by pressing every button themselves. Raising it past first title is the level-up code's
// own (module/apps/npc-generator.mjs, @MARKER AUTO ADVANCE).
//
// No Foundry dependency, as chargen-view.mjs has none: tools/npc-gen-test.html calls it with scripted dice.
//==================================================================================================================

import { newGeneratorState, deriveGenerator, reconcileAlignment, getRequiredSocialSkillNames, colourChoices,
	checkStep, STEPS } from "./chargen-view.mjs";
import { rollAttributeSets, rollHandedness, rollStartingAge, CHARACTER_TYPES } from "./chargen-rules.mjs";
import { rollPhysique } from "./physique-rules.mjs";
import { getSocialSkillRaceMod } from "./social-skill-rules.mjs";
import { isClassBlockedForRaces } from "./race-rules.mjs";

	// How many times the attributes are re-rolled looking for a set the class will take. A Paladin's
	// requirements are steep; past this the class is taken with the override, and the Game Master is told.
	export const NPC_QUALIFY_TRIES = 60;

	// The kinds of person, his character types under the names a Game Master thinks in.
	//     type          label
	export const NPC_TYPES = [
		{ key: "normal",     label: "Commoner (Normal, 5d4)" },
		{ key: "adventurer", label: "Adventurer" },
		{ key: "heroic",     label: "Heroic (best of 2 sets)" },
		{ key: "legendary",  label: "Legendary (best of 3 sets)" }
	];

	// This is the function which picks one of a list with the die, or "" from an empty one.
	function tmpPick(tmplist, tmproll) {
		if (!tmplist || !tmplist.length) { return ""; }
		return tmplist[Math.max(1, Math.min(tmplist.length, tmproll(tmplist.length))) - 1];
	}

	// This is the function which takes n of a list at random, without repeats.
	function tmpTake(tmplist, tmpn, tmproll) {
		var tmppool = [...(tmplist ?? [])];
		var tmpout = [];
		while (tmpout.length < tmpn && tmppool.length) {
			var tmpi = Math.max(1, Math.min(tmppool.length, tmproll(tmppool.length))) - 1;
			tmpout.push(tmppool.splice(tmpi, 1)[0]);
		}
		return tmpout;
	}

	// This is the function which lists the classes a race may take, for the window's dropdown and for
	// "any class": the ones the race is not barred from, and the campaign allows.
	export function listNpcClasses(tmpcontent, tmpracename, tmpisavailable) {
		var tmpavail = tmpisavailable ?? (() => true);
		var tmprace = (tmpcontent.races ?? []).find(tmpd => tmpd.name == tmpracename);
		return (tmpcontent.classes ?? [])
			.filter(tmpd => tmpavail(tmpd))
			.filter(tmpd => !tmprace || !isClassBlockedForRaces(tmpd.system?.blockedRaces, [tmprace.name]))
			.map(tmpd => tmpd.name).sort((a, b) => a.localeCompare(b));
	}

	// @MARKER FILL THE GENERATOR
	// This is the function which builds a finished generator state for one NPC.
	//   tmprequest  { name, gender, race, className, charType, kit, lore }  -- race or className "" for any
	//   tmpcontent  what the character generator loads: { races, classes, skills, equipment, armor, weapons }
	//   tmproll     the die, tmproll(sides) -> 1..sides
	// Returns { state, derived, notes }: notes are what the Game Master should know (an override taken).
	export function buildNpcState(tmprequest, tmpcontent, tmproll, tmpisavailable, tmpoptions) {
		var tmpavail = tmpisavailable ?? (() => true);
		var tmpnotes = [];
		var tmpstate = newGeneratorState();
		// The shop's 1,800 items are not needed to make the choices, and deriveGenerator prices a catalog
		// every time it is called -- so the choosing is done against the content without them.
		var tmplight = { ...tmpcontent, equipment: [], armor: [], weapons: [] };
		var tmpderive = () => deriveGenerator(tmpstate, tmplight, tmpavail, tmpoptions);

		// @MARKER RACE AND CLASS
		var tmpraces = (tmpcontent.races ?? []).filter(tmpd => tmpavail(tmpd)).map(tmpd => tmpd.name);
		tmpstate.race1 = tmprequest.race || tmpPick(tmpraces, tmproll);
		var tmpclasses = listNpcClasses(tmpcontent, tmpstate.race1, tmpavail);
		tmpstate.className = tmprequest.className || tmpPick(tmpclasses, tmproll);
		tmpstate.charType = CHARACTER_TYPES[tmprequest.charType] ? tmprequest.charType : "adventurer";
		tmpstate.gender = tmprequest.gender || tmpPick(["Male", "Female"], tmproll);

		// @MARKER ATTRIBUTES
		// Rolled as the generator rolls them, and rolled again until the class's attribute requirements are
		// met -- a Game Master making a guard captain does not hand-adjust twelve numbers.
		var tmpderived = null;
		for (var tmptry = 0; tmptry < NPC_QUALIFY_TRIES; tmptry++) {
			tmpstate.rolled = rollAttributeSets(tmpstate.charType, tmproll);
			tmpderived = tmpderive();
			if (!tmpderived.classIssues.length) { break; }
		}
		if (tmpderived.classIssues.length) {
			tmpstate.override = true;
			tmpnotes.push(`No roll in ${NPC_QUALIFY_TRIES} qualified for ${tmpstate.className}; taken anyway: `
				+ tmpderived.classIssues.join(" "));
		}

		// @MARKER SKILLS
		// Racial: the race's list, as many as there are slots. Social: the class's Required ones, then its
		// Recommended, then any other the race is not BLOCKED from, up to the slots and the class's "up to".
		var tmpracial = (tmpderived.race?.racialSkills ?? []).map(tmps => tmps.name);
		tmpstate.racialSkillNames = tmpTake(tmpracial, parseInt(tmpderived.slots?.racial) || 0, tmproll);

		var tmpsocialslots = parseInt(tmpderived.slots?.social) || 0;
		var tmprequired = getRequiredSocialSkillNames(tmpderived.klass) ?? [];
		var tmpallowed = (tmpcontent.skills ?? [])
			.filter(tmpd => tmpd.system?.category == "social" && tmpavail(tmpd))
			.map(tmpd => tmpd.name)
			.filter(tmpn => !getSocialSkillRaceMod(tmpn, tmpderived.socialRaceName).blocked);
		var tmpsocial = tmprequired.filter(tmpn => tmpallowed.includes(tmpn));
		var tmplimit = tmpsocialslots;
		if (tmpderived.classSocial?.upTo !== null && tmpderived.classSocial?.upTo !== undefined) {
			tmplimit = Math.min(tmplimit, tmpsocial.length + (parseInt(tmpderived.classSocial.upTo) || 0));
		}
		var tmprecommended = (tmpderived.classSocial?.recommended ?? []).filter(tmpn => tmpallowed.includes(tmpn) && !tmpsocial.includes(tmpn));
		tmpsocial.push(...tmpTake(tmprecommended, Math.max(0, tmplimit - tmpsocial.length), tmproll));
		tmpsocial.push(...tmpTake(tmpallowed.filter(tmpn => !tmpsocial.includes(tmpn)), Math.max(0, tmplimit - tmpsocial.length), tmproll));
		tmpstate.socialSkillNames = tmpsocial;

		// @MARKER DETAILS
		tmpderived = tmpderive();
		tmpstate.handedness = rollHandedness(tmpderived.race?.abilities ?? [], tmproll);
		tmpstate.age = rollStartingAge(tmpderived.race?.ages, tmproll);
		var tmpbody = rollPhysique(tmpderived.raceSourceNames ?? tmpderived.raceNames ?? [],
			tmpderived.finals?.str?.final ?? 0, tmpderived.finals?.agl?.final ?? 0, tmproll);
		if (tmpbody.height) { tmpstate.heightFeet = tmpbody.height.feet; tmpstate.heightInches = tmpbody.height.inchesPart; }
		if (tmpbody.frame) { tmpstate.frame = tmpbody.frame; }
		if (tmpbody.weight) { tmpstate.weight = tmpbody.weight.weight; }
		// A race with no height table (a psyche, an odd form) is still given a body to carry its load: an
		// average man's, which the Game Master can change on the sheet.
		if (!tmpstate.weight || !(tmpstate.heightFeet || tmpstate.heightInches)) {
			tmpstate.heightFeet = tmpstate.heightFeet || 5; tmpstate.heightInches = tmpstate.heightInches || 8;
			tmpstate.weight = tmpstate.weight || 160;
			tmpnotes.push("No height or weight table for this race; 5'8\" and 160 lb were used.");
		}
		var tmpracedocs = [tmpderived.race1, tmpderived.race2].filter(tmpd => tmpd);
		for (const tmpwhich of ["hair", "eyes", "skin"]) {
			var tmpcolours = colourChoices(tmpracedocs, tmpwhich, "").map(tmpo => tmpo.value).filter(tmpv => tmpv && tmpv != "Other");
			tmpstate[tmpwhich] = tmpPick(tmpcolours, tmproll);
		}
		reconcileAlignment(tmpstate, tmpderived);
		if (!tmpstate.alignment) { tmpstate.alignment = tmpPick(tmpderived.alignmentChoices?.alignments ?? [], tmproll); }

		// @MARKER EQUIPMENT
		// His three kit ticks, all on: an NPC is met with what their culture, station and skills would have
		// them carry, and the culture kit is taken INSTEAD of coins, as it is for a player.
		var tmpkit = tmprequest.kit !== false;
		tmpstate.startingKit = { byCulture: tmpkit, byStatus: tmpkit, bySkills: tmpkit };
		tmpstate.randomLore = tmprequest.lore !== false;
		tmpstate.name = String(tmprequest.name ?? "").trim()
			|| `${tmpstate.race1}${tmpstate.className ? " " + tmpstate.className : ""}`;

		// What the character generator would still stop on, step by step -- reported, not refused: the
		// Game Master asked for this NPC and can fix a line on the sheet.
		tmpderived = tmpderive();
		for (var tmpstep = 1; tmpstep < STEPS.length - 1; tmpstep++) {
			var tmpcopy = { ...tmpstate, step: tmpstep };
			var tmpblock = checkStep(tmpcopy, tmpderived);
			if (tmpblock && !/override|Equipment/i.test(tmpblock)) { tmpnotes.push(`${STEPS[tmpstep]}: ${tmpblock}`); }
		}
		return { state: tmpstate, derived: tmpderived, notes: tmpnotes };
	}

	// @MARKER AUTO ADVANCE
	// This is the function which picks the attribute for an "any attribute" goal roll: the highest the
	// character has that is not already at its maximum -- an NPC grows into what it is already good at.
	export function pickAdvanceAttribute(tmpchoices, tmpattributes) {
		var tmpopen = (tmpchoices ?? []).filter(tmpc => !tmpc.atMax);
		if (!tmpopen.length) { return ""; }
		tmpopen.sort((a, b) => (parseInt(tmpattributes?.[b.key]?.value) || 0) - (parseInt(tmpattributes?.[a.key]?.value) || 0));
		return tmpopen[0].key;
	}

	// This is the function which shares a goal's skill points across the class skills that may take them,
	// as evenly as they go, the remainder to the first in the list. [{ itemId, name, points }]
	export function spreadSkillPoints(tmppoints, tmpskills) {
		var tmpn = (tmpskills ?? []).length;
		var tmptotal = parseInt(tmppoints) || 0;
		if (!tmpn || tmptotal < 1) { return []; }
		var tmpeach = Math.floor(tmptotal / tmpn);
		var tmpextra = tmptotal - tmpeach * tmpn;
		return tmpskills.map((tmps, tmpi) => ({ itemId: tmps.id, name: tmps.name, points: tmpeach + (tmpi < tmpextra ? 1 : 0) }))
			.filter(tmps => tmps.points > 0);
	}
// @END (CODE)
