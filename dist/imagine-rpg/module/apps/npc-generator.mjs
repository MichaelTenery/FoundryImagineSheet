// @START (CODE)
// @MARKER NPC GENERATOR WINDOW
//==================================================================================================================
// The Quick NPC window: race, class, title, kind of person, how many -- and Create. Each NPC is a full
// character, made by the character generator's own rules (module/npc-gen-rules.mjs fills in the choices)
// and raised to the asked-for title by the level-up code's own commits (@MARKER AUTO ADVANCE below), so
// an NPC can be played, levelled and fought exactly as a player character is.
//
// Game Masters: a Create NPC button in the Actors directory, or from a macro:
//     game.imagine.generateNpc()
//     game.imagine.quickNpc({ race: "Human", className: "Fighter", title: 3, count: 4 })
//==================================================================================================================

import { buildNpcState, listNpcClasses, pickAdvanceAttribute, spreadSkillPoints, NPC_TYPES } from "../npc-gen-rules.mjs";
import { choicesFromState } from "../chargen-view.mjs";
import { assembleCharacter } from "../chargen-rules.mjs";
import { explainAvailability } from "../availability.mjs";
import { provideStartingLore } from "../starting-lore.mjs";
import { addExperience, commitGoal, commitTitle } from "../advancement.mjs";
import { buildGoalStep, buildTitleStep, newLevelUpWorking } from "../levelup-view.mjs";
import { resolveGoalAdvance, getTitleEndurance, getTitleByGoal } from "../advancement-rules.mjs";
import { GOAL_EXP } from "../advancement-tables.mjs";
import { applySheetTheme } from "../sheet-theme.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;

const NPC_PACKS = { races: "world.imagine-races", classes: "world.imagine-classes", skills: "world.imagine-skills",
	equipment: "world.imagine-equipment", armor: "world.imagine-armor", weapons: "world.imagine-weapons" };

// The content, loaded once per session: the same packs the character generator reads.
var tmpNpcContent = null;

	// This is the function which rolls one die with Foundry's own random source.
	function tmpDie(tmpsides) { return Math.ceil(CONFIG.Dice.randomUniform() * tmpsides) || 1; }

	async function tmpLoadContent() {
		if (tmpNpcContent) { return tmpNpcContent; }
		var tmpcontent = { races: [], classes: [], skills: [], equipment: [], armor: [], weapons: [] };
		for (const [tmpkey, tmpid] of Object.entries(NPC_PACKS)) {
			var tmppack = game.packs.get(tmpid);
			if (!tmppack) { continue; }
			tmpcontent[tmpkey] = (await tmppack.getDocuments()).map(tmpdoc => tmpdoc.toObject());
		}
		tmpNpcContent = tmpcontent;
		return tmpcontent;
	}

	function tmpAvailability() {
		var tmprules = game.imagine.getAvailabilityRules();
		return (tmpdoc) => explainAvailability(tmpdoc, tmprules).available;
	}

	function tmpShopOptions() {
		var tmpcustom = null;
		try { tmpcustom = game.settings.get("imagine-rpg", "customAlignments") ?? null; } catch (tmperr) { tmpcustom = null; }
		return { isGM: true, customAlignments: tmpcustom, classCustomization: false };
	}

	// @MARKER AUTO ADVANCE
	// This is the function which raises a new character to a title as the level-up window would, one goal at
	// a time: add the goal's experience; take a title the moment it is due, its Endurance rolled; roll each
	// goal's attribute (an "any attribute" goes on the best one not at its maximum); spread the goal's skill
	// points over the class skills that may take them. Each commit is the window's own (module/advancement.mjs).
	export async function advanceToTitle(tmpactor, tmptarget) {
		var tmpgoal = Math.max(1, parseInt(tmptarget) || 1);
		for (var tmpguard = 0; tmpguard < 400; tmpguard++) {
			var tmpid = tmpactor.system.identity;
			var tmptitles = parseInt(tmpid.titlesToRaise) || 0;
			var tmpgoals = parseInt(tmpid.goalsToRaise) || 0;
			if (tmptitles > 0 && (parseInt(tmpid.titleToLevel) || 0) <= getTitleByGoal(tmpid.goalToLevel)) {
				var tmptitlestep = buildTitleStep(tmpactor, newLevelUpWorking()).titleStep;
				await commitTitle(tmpactor, getTitleEndurance(tmptitlestep?.enduranceFormula, tmptitlestep?.title, tmpDie), { notify: false });
				continue;
			}
			if (tmpgoals > 0) {
				var tmpwork = newLevelUpWorking();
				var tmpstep = buildGoalStep(tmpactor, tmpwork);
				var tmppick = pickAdvanceAttribute(tmpstep.attributeChoices, tmpactor.system.attributes);
				var tmppicked = tmpstep.goalPlan.rolls.map(tmpr => tmpr.anyAttribute ? tmppick : tmpr.key);
				var tmpnaturals = tmpstep.goalPlan.rolls.map(tmpr => tmpr.chance >= 100 ? 1 : tmpDie(100));
				var tmprolls = resolveGoalAdvance(tmpstep.goalPlan, tmpnaturals, tmppicked);
				var tmpspends = spreadSkillPoints(tmpstep.skillPoints.remaining, tmpstep.skillPoints.skills);
				await commitGoal(tmpactor, tmprolls, tmpspends, { notify: false });
				continue;
			}
			if ((parseInt(tmpid.title) || 0) >= tmpgoal) { return true; }
			var tmpnext = GOAL_EXP[String((parseInt(tmpid.goal) || 0) + 1)];
			if (tmpnext === undefined) { return false; }
			var tmpplan = await addExperience(tmpactor, Math.max(1, tmpnext - (parseInt(tmpid.exp) || 0)), { notify: false });
			if (!tmpplan?.accepted) { return false; }
		}
		return false;
	}

	// @MARKER MAKE ONE
	// This is the function which makes one NPC and returns the actor, or null.
	//   tmprequest  { name, gender, race, className, charType, title, kit, lore, folder,
	//                 dualClass, className2 }
	export async function makeNpc(tmprequest) {
		var tmpcontent = await tmpLoadContent();
		if (!tmpcontent.races.length || !tmpcontent.classes.length) {
			ui.notifications.error("The races and classes are not in this world yet. Import the content first (Game Master Tools).");
			return null;
		}
		var tmpbuilt = buildNpcState(tmprequest, tmpcontent, tmpDie, tmpAvailability(), tmpShopOptions());
		var tmpassembled = assembleCharacter(choicesFromState(tmpbuilt.state, tmpbuilt.derived), tmpcontent, tmpDie);
		// Unlinked, as before: one NPC may be dropped as several tokens, each wounded on its own. A player's
		// character is linked (shouldLinkCharacterToken, chargen-view.mjs).
		var tmpactor = await Actor.create({ ...tmpassembled.actor, items: tmpassembled.items, folder: tmprequest.folder ?? null,
			prototypeToken: { ...tmpassembled.actor.prototypeToken, actorLink: false },
			flags: { "imagine-rpg": { startingMoney: "Quick NPC.", npc: true } } }, { imagineGenerated: true });
		if (!tmpactor) { return null; }
		if (tmpbuilt.state.randomLore) {
			try { await provideStartingLore(tmpactor); } catch (tmperr) { console.error("Imagine RPG | NPC starting lore failed", tmperr); }
		}
		var tmptitle = parseInt(tmprequest.title) || 1;
		if (tmptitle > 1) {
			try { await advanceToTitle(tmpactor, tmptitle); }
			catch (tmperr) {
				console.error("Imagine RPG | NPC advancement failed", tmperr);
				tmpbuilt.notes.push("Could not raise it past title " + tmpactor.system.identity.title + " (see the console).");
			}
		}
		await ChatMessage.create({
			speaker: ChatMessage.getSpeaker(),
			whisper: ChatMessage.getWhisperRecipients("GM").map(tmpu => tmpu.id),
			content: `<div class="imagine-chat"><h3>NPC: ${foundry.utils.escapeHTML(tmpactor.name)}</h3>
				<p>${foundry.utils.escapeHTML(tmpbuilt.state.race1)} ${foundry.utils.escapeHTML(tmpbuilt.state.className)}${tmpbuilt.state.className2 ? "/" + foundry.utils.escapeHTML(tmpbuilt.state.className2) : ""},
				title ${tmpactor.system.identity.title}, ${foundry.utils.escapeHTML(tmpbuilt.state.alignment || "no alignment")}.</p>
				${tmpbuilt.notes.length ? `<ul>${tmpbuilt.notes.map(tmpn => `<li>${foundry.utils.escapeHTML(tmpn)}</li>`).join("")}</ul>` : ""}</div>`
		});
		return tmpactor;
	}

export default class ImagineNpcGenerator extends HandlebarsApplicationMixin(ApplicationV2) {

	static DEFAULT_OPTIONS = {
		id: "imagine-npc-generator",
		tag: "form",
		classes: ["imagine", "npc-generator"],
		window: { title: "Imagine RPG — Quick NPC", resizable: true },
		position: { width: 480, height: "auto" },
		form: { handler: ImagineNpcGenerator.#onSubmit, submitOnChange: false, closeOnSubmit: false },
		actions: { createNpc: ImagineNpcGenerator.#onCreate }
	};

	static PARTS = { body: { template: "systems/imagine-rpg/templates/apps/npc-generator.hbs" } };

	// What the form held, kept across the re-render a race change causes (the class list follows the race).
	#request = { name: "", gender: "", race: "", className: "", charType: "adventurer", title: 1, count: 1, kit: true, lore: true,
	             dualClass: false, className2: "" };
	#busy = false;

	_onRender(context, options) {
		super._onRender?.(context, options);
		applySheetTheme(this.element);
		this.element.querySelector("[name=race]")?.addEventListener("change", () => { this.#capture(); this.#request.className = ""; this.#request.className2 = ""; this.render(); });
		// @MARKER DUAL CLASS -- the second-class list shows only while the tick is on
		this.element.querySelector("[name=dualClass]")?.addEventListener("change", () => { this.#capture(); this.render(); });
	}

	#capture() {
		var tmpel = this.element.elements;
		if (!tmpel) { return; }
		for (const tmpkey of ["name", "gender", "race", "className", "className2", "charType"]) { if (tmpel[tmpkey]) { this.#request[tmpkey] = tmpel[tmpkey].value; } }
		this.#request.title = Math.max(1, Math.min(20, parseInt(tmpel.title?.value) || 1));
		this.#request.count = Math.max(1, Math.min(20, parseInt(tmpel.count?.value) || 1));
		this.#request.kit = !!tmpel.kit?.checked;
		this.#request.lore = !!tmpel.lore?.checked;
		this.#request.dualClass = !!tmpel.dualClass?.checked;
	}

	async _prepareContext(options) {
		var tmpcontext = await super._prepareContext(options);
		var tmpcontent = await tmpLoadContent();
		var tmpavail = tmpAvailability();
		var tmpr = this.#request;
		tmpcontext.request = tmpr;
		tmpcontext.missing = !tmpcontent.races.length || !tmpcontent.classes.length;
		tmpcontext.races = tmpcontent.races.filter(tmpd => tmpavail(tmpd)).map(tmpd => tmpd.name).sort((a, b) => a.localeCompare(b))
			.map(tmpn => ({ name: tmpn, selected: tmpn == tmpr.race }));
		tmpcontext.classes = (tmpr.race ? listNpcClasses(tmpcontent, tmpr.race, tmpavail)
			: tmpcontent.classes.filter(tmpd => tmpavail(tmpd)).map(tmpd => tmpd.name).sort((a, b) => a.localeCompare(b)))
			.map(tmpn => ({ name: tmpn, selected: tmpn == tmpr.className }));
		// @MARKER DUAL CLASS -- any class but the first and the GME; the builder also drops the first's other paths
		tmpcontext.classes2 = tmpcontext.classes.filter(tmpc => tmpc.name != tmpr.className
				&& !(tmpcontent.classes.find(tmpd => tmpd.name == tmpc.name)?.system?.nonClassed))
			.map(tmpc => ({ name: tmpc.name, selected: tmpc.name == tmpr.className2 }));
		tmpcontext.types = NPC_TYPES.map(tmpt => ({ ...tmpt, selected: tmpt.key == tmpr.charType }));
		tmpcontext.genders = ["", "Male", "Female"].map(tmpg => ({ value: tmpg, label: tmpg || "Any", selected: tmpg == tmpr.gender }));
		return tmpcontext;
	}

	static async #onSubmit() { return; }

	static async #onCreate(event, target) {
		event.preventDefault();
		if (this.#busy) { return; }
		this.#capture();
		this.#busy = true;
		target.disabled = true;
		try {
			var tmpmade = [];
			var tmpfolder = null;
			if (this.#request.count > 1) {
				tmpfolder = await Folder.create({ name: `${this.#request.race || "Mixed"} ${this.#request.className || "NPCs"} x${this.#request.count}`,
					type: "Actor" });
			}
			for (var tmpi = 0; tmpi < this.#request.count; tmpi++) {
				var tmpname = this.#request.name ? (this.#request.count > 1 ? `${this.#request.name} ${tmpi + 1}` : this.#request.name) : "";
				ui.notifications.info(`Making NPC ${tmpi + 1} of ${this.#request.count}...`);
				var tmpactor = await makeNpc({ ...this.#request, name: tmpname, folder: tmpfolder?.id ?? null });
				if (tmpactor) { tmpmade.push(tmpactor); }
			}
			ui.notifications.info(`${tmpmade.length} NPC${tmpmade.length == 1 ? "" : "s"} made.`);
			if (tmpmade.length == 1) { tmpmade[0].sheet.render(true); }
		} catch (tmperr) {
			console.error("Imagine RPG | NPC creation failed", tmperr);
			ui.notifications.error("The NPC could not be made (see the console).");
		} finally {
			this.#busy = false;
			if (target.isConnected) { target.disabled = false; }
		}
	}
}

// @MARKER DIRECTORY BUTTON
// A Create NPC button beside Create Character and Create Creature, for Game Masters.
export function registerNpcGeneratorButton() {
	Hooks.on("renderActorDirectory", (tmpapp, tmphtml) => {
		if (!game.user.isGM) { return; }
		var tmproot = (tmphtml instanceof HTMLElement) ? tmphtml : tmphtml[0];
		var tmpheader = tmproot?.querySelector(".header-actions");
		if (!tmpheader || tmpheader.querySelector(".imagine-npcgen-button")) { return; }
		var tmpbutton = document.createElement("button");
		tmpbutton.type = "button";
		tmpbutton.className = "imagine-npcgen-button";
		tmpbutton.innerHTML = `<i class="fa-solid fa-user-group"></i> Create NPC`;
		tmpbutton.addEventListener("click", () => new ImagineNpcGenerator().render(true));
		tmpheader.append(tmpbutton);
	});
}
// @END (CODE)
