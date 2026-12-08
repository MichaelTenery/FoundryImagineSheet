// @START (CODE)
// @MARKER MODIFIERS WINDOW
//==================================================================================================================
// The Modifiers window: the ledger of every bonus and penalty a character carries, with where each came from
// and how long it lasts (module/modifier-rules.mjs has the rules; actor-character.mjs @MARKER APPLY LEDGER
// adds the totals in). Three lists:
//     Temporary   spells, potions, blessings ... each may run out by itself on the world clock
//     Permanent   a Clearcap eaten, a wish, a curse that stays
//     Equipment   what equipped items add (edited on the item; shown here so the total is explained)
//
// Asked for at the table (2026-12): a Clearcap's +10% Magic Resistance had nowhere to go. His Temporary
// Modifiers panel (temp-modifiers.mjs) is kept as it is -- this adds the list behind it, it does not
// replace it.
//
// Open it from the sheet header's Modifiers button, or from a macro:
//     game.imagine.modifiers(actor)
//==================================================================================================================

import { buildModifiersView, newModifier, parseConsumableModifiers, findExpired, describeTarget,
	MODIFIER_TARGETS, MODIFIER_SOURCES, DURATION_UNITS } from "../modifier-rules.mjs";
import { applySheetTheme } from "../sheet-theme.mjs";

const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api;

	// This is the function which escapes text for HTML written by hand.
	function tmpEscape(tmptext) {
		return String(tmptext ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
	}

	// This is the function which builds the target dropdown, grouped, with one free "Single skill" choice.
	function tmpTargetOptions(tmpselected) {
		var tmphtml = "";
		var tmpgroup = "";
		for (const tmpt of MODIFIER_TARGETS) {
			if (tmpt.group != tmpgroup) {
				if (tmpgroup) { tmphtml += "</optgroup>"; }
				tmpgroup = tmpt.group;
				tmphtml += `<optgroup label="${tmpgroup}">`;
			}
			tmphtml += `<option value="${tmpt.key}" ${tmpt.key == tmpselected ? "selected" : ""}>${tmpt.label}</option>`;
		}
		tmphtml += "</optgroup>";
		var tmpskill = String(tmpselected ?? "").startsWith("skill:");
		tmphtml += `<option value="skill:" ${tmpskill ? "selected" : ""}>One skill (name it)...</option>`;
		return tmphtml;
	}

	// This is the function which builds the rows of the add/edit form: one modifier per row.
	function tmpFormRows(tmplist) {
		return tmplist.map((tmpm, tmpi) => {
			var tmpskill = String(tmpm.target ?? "").startsWith("skill:") ? tmpm.target.slice(6) : "";
			return `<tr data-row="${tmpi}">
				<td><input type="checkbox" name="use${tmpi}" checked></td>
				<td><input type="text" name="name${tmpi}" value="${tmpEscape(tmpm.name)}"></td>
				<td><select name="source${tmpi}">${MODIFIER_SOURCES.map(tmps =>
					`<option value="${tmps.key}" ${tmps.key == tmpm.source ? "selected" : ""}>${tmps.label}</option>`).join("")}</select></td>
				<td><select name="target${tmpi}">${tmpTargetOptions(tmpm.target)}</select>
					<input type="text" name="skill${tmpi}" value="${tmpEscape(tmpskill)}" placeholder="skill name"></td>
				<td><input type="number" name="amount${tmpi}" value="${parseInt(tmpm.amount) || 0}" style="width:4em"></td>
				<td><select name="kind${tmpi}"><option value="temp" ${tmpm.kind != "perm" ? "selected" : ""}>Temporary</option>
					<option value="perm" ${tmpm.kind == "perm" ? "selected" : ""}>Permanent</option></select></td>
				<td><input type="text" name="duration${tmpi}" value="${tmpEscape(tmpm.duration)}" placeholder="as written" style="width:7em"><br>
					<input type="number" name="for${tmpi}" value="" min="0" style="width:3.5em" placeholder="#">
					<select name="unit${tmpi}"><option value="">no expiry</option>${Object.keys(DURATION_UNITS).map(tmpu =>
						`<option value="${tmpu}">${tmpu}</option>`).join("")}</select></td>
			</tr>`;
		}).join("");
	}

	// This is the function which reads the form rows back into ledger rows. A temporary row given a time
	// runs out that long after NOW on the world clock.
	function tmpReadRows(tmpform, tmpcount) {
		var tmpout = [];
		var tmpel = tmpform.elements;
		for (var tmpi = 0; tmpi < tmpcount; tmpi++) {
			if (!tmpel["use" + tmpi]?.checked) { continue; }
			var tmptarget = tmpel["target" + tmpi].value;
			if (tmptarget == "skill:") {
				var tmpskill = String(tmpel["skill" + tmpi].value ?? "").trim();
				if (!tmpskill) { continue; }
				tmptarget = "skill:" + tmpskill;
			}
			var tmpkind = tmpel["kind" + tmpi].value;
			var tmpfor = parseFloat(tmpel["for" + tmpi].value) || 0;
			var tmpunit = tmpel["unit" + tmpi].value;
			var tmpexpires = (tmpkind == "temp" && tmpfor > 0 && DURATION_UNITS[tmpunit])
				? (game.time.worldTime + tmpfor * DURATION_UNITS[tmpunit]) : null;
			var tmpduration = String(tmpel["duration" + tmpi].value ?? "").trim();
			if (!tmpduration && tmpexpires !== null) { tmpduration = tmpfor + " " + tmpunit; }
			if (!tmpduration && tmpkind == "perm") { tmpduration = "Permanent"; }
			tmpout.push(newModifier({
				name: String(tmpel["name" + tmpi].value ?? "").trim(), source: tmpel["source" + tmpi].value,
				kind: tmpkind, target: tmptarget, amount: parseInt(tmpel["amount" + tmpi].value) || 0,
				duration: tmpduration, expiresAt: tmpexpires, active: true
			}));
		}
		return tmpout;
	}

	// @MARKER ADD MODIFIERS DIALOG
	// This is the function which asks what to add, the rows pre-filled (from a herb's words, say), and adds
	// what was ticked to the actor's ledger. Returns the rows added, or [] if nothing was.
	export async function promptAddModifiers(tmpactor, tmpstart, tmptitle, tmpnote) {
		var tmplist = (tmpstart && tmpstart.length) ? tmpstart : [newModifier()];
		var tmpanswer = await DialogV2.prompt({
			window: { title: tmptitle ?? `Add modifier: ${tmpactor.name}` },
			position: { width: 860 },
			content: `${tmpnote ? `<p>${tmpnote}</p>` : ""}
				<table class="imagine-modifier-form"><thead><tr><th></th><th>Name</th><th>Source</th><th>Changes</th>
				<th>Amount</th><th>Kind</th><th>Lasts</th></tr></thead><tbody>${tmpFormRows(tmplist)}</tbody></table>
				<p class="hint">Untick a row to leave it out. Give a temporary one a time to have it fall off by itself
				as game time passes; leave it as "no expiry" to take it off by hand.</p>`,
			rejectClose: false,
			ok: { label: "Add", callback: (tmpe, tmpbutton) => tmpReadRows(tmpbutton.form, tmplist.length) }
		});
		if (!tmpanswer || !tmpanswer.length) { return []; }
		await tmpactor.update({ "system.modifiers": [...(tmpactor.system.modifiers ?? []), ...tmpanswer] });
		await ChatMessage.create({
			speaker: ChatMessage.getSpeaker({ actor: tmpactor }),
			whisper: ChatMessage.getWhisperRecipients("GM").map(tmpu => tmpu.id).concat([game.user.id]),
			content: `<div class="imagine-magic-card"><p><strong>Modifiers added</strong></p><ul>${tmpanswer.map(tmpm =>
				`<li>${tmpEscape(tmpm.name || "Modifier")}: ${(tmpm.amount >= 0 ? "+" : "") + tmpm.amount} ${tmpEscape(describeTarget(tmpm.target))}`
				+ ` (${tmpm.kind == "perm" ? "permanent" : tmpEscape(tmpm.duration || "temporary")})</li>`).join("")}</ul></div>`
		});
		return tmpanswer;
	}

	// @MARKER CONSUMABLE MODIFIERS
	// This is the function which, once a dose of a herb, potion or elixir has been taken, offers what its
	// description says it grants. His descriptions are prose, so the offer is always shown, never applied
	// unseen; if nothing could be read, nothing is asked.
	export async function offerConsumableModifiers(tmpactor, tmpitem) {
		var tmpsource = (tmpitem.system.kind == "herb") ? "herb" : "potion";
		var tmpfound = parseConsumableModifiers(tmpitem.system.description, tmpitem.system.duration, tmpitem.name, tmpsource);
		if (!tmpfound.length) { return []; }
		return await promptAddModifiers(tmpactor, tmpfound, `${tmpitem.name}: add its modifiers?`,
			`<em>${tmpEscape(tmpitem.system.description)}</em>`);
	}

	// @MARKER EXPIRY
	// This is the function which takes run-out temporary modifiers off every character, as the world clock
	// moves. Run by ONE client -- the active Game Master's -- so they come off once.
	export async function expireModifiers(tmpworldtime) {
		if (!game.user.isActiveGM) { return; }
		for (const tmpactor of game.actors) {
			var tmplist = tmpactor.system?.modifiers;
			if (!Array.isArray(tmplist) || !tmplist.length) { continue; }
			var tmpexpired = findExpired(tmplist, tmpworldtime);
			if (!tmpexpired.length) { continue; }
			var tmpids = new Set(tmpexpired.map(tmpm => tmpm.id));
			await tmpactor.update({ "system.modifiers": tmplist.filter(tmpm => !tmpids.has(tmpm.id)) });
			await ChatMessage.create({
				speaker: ChatMessage.getSpeaker({ actor: tmpactor }),
				whisper: ChatMessage.getWhisperRecipients("GM").map(tmpu => tmpu.id),
				content: `<p>${tmpEscape(tmpactor.name)}: ${tmpexpired.map(tmpm => tmpEscape(tmpm.name || describeTarget(tmpm.target))).join(", ")} wore off.</p>`
			});
		}
	}

export default class ImagineModifiers extends HandlebarsApplicationMixin(ApplicationV2) {

	static DEFAULT_OPTIONS = {
		tag: "div",
		classes: ["imagine", "modifiers-window"],
		window: { title: "Modifiers", resizable: true },
		position: { width: 760, height: 620 },
		actions: {
			addModifier:    ImagineModifiers.#onAdd,
			removeModifier: ImagineModifiers.#onRemove,
			toggleModifier: ImagineModifiers.#onToggle,
			makePermanent:  ImagineModifiers.#onMakePermanent,
			clearTemporary: ImagineModifiers.#onClearTemporary,
			openTempPanel:  ImagineModifiers.#onOpenTempPanel
		}
	};

	static PARTS = {
		body: { template: "systems/imagine-rpg/templates/apps/modifiers.hbs", scrollable: [".modifiers-body"] }
	};

	#actor = null;

	static windowId(tmpactor) {
		return `imagine-modifiers-${(tmpactor?.uuid ?? "unknown").replace(/\./g, "-")}`;
	}

	constructor(tmpactor, tmpoptions = {}) {
		super({ ...tmpoptions, id: ImagineModifiers.windowId(tmpactor) });
		this.#actor = tmpactor;
	}

	get title() { return `Modifiers: ${this.#actor?.name ?? ""}`; }

	// This is the function which opens the actor's window, or brings it forward if it is open.
	static open(tmpactor) {
		var tmpexisting = foundry.applications.instances.get(ImagineModifiers.windowId(tmpactor));
		if (tmpexisting) { tmpexisting.bringToFront(); return tmpexisting; }
		return new ImagineModifiers(tmpactor).render(true);
	}

	_onFirstRender(context, options) {
		super._onFirstRender?.(context, options);
		this.#actor.apps[this.id] = this;
	}

	_onClose(options) {
		super._onClose?.(options);
		delete this.#actor.apps[this.id];
	}

	_onRender(context, options) {
		super._onRender?.(context, options);
		applySheetTheme(this.element);
	}

	async _prepareContext(options) {
		var tmpcontext = await super._prepareContext(options);
		var tmpitems = this.#actor.items.filter(tmpi => Array.isArray(tmpi.system?.modifiers) && tmpi.system.modifiers.length)
			.map(tmpi => ({ name: tmpi.name, location: tmpi.system.location, modifiers: tmpi.system.modifiers }));
		Object.assign(tmpcontext, buildModifiersView(this.#actor.system.modifiers, tmpitems, game.time.worldTime));
		tmpcontext.actor = this.#actor;
		tmpcontext.isGM = game.user.isGM;
		return tmpcontext;
	}

	// This is the function which writes the ledger with one row changed by tmpfn (or dropped, if it returns null).
	async #change(tmpid, tmpfn) {
		var tmplist = (this.#actor.system.modifiers ?? []).map(tmpm => (tmpm.id == tmpid) ? tmpfn({ ...tmpm }) : tmpm)
			.filter(tmpm => tmpm);
		await this.#actor.update({ "system.modifiers": tmplist });
	}

	static async #onAdd() { await promptAddModifiers(this.#actor); }

	static async #onRemove(event, target) {
		await this.#change(target.closest("[data-id]")?.dataset.id, () => null);
	}

	static async #onToggle(event, target) {
		await this.#change(target.closest("[data-id]")?.dataset.id, tmpm => Object.assign(tmpm, { active: !tmpm.active }));
	}

	static async #onMakePermanent(event, target) {
		await this.#change(target.closest("[data-id]")?.dataset.id,
			tmpm => Object.assign(tmpm, { kind: "perm", expiresAt: null, duration: "Permanent" }));
	}

	static async #onClearTemporary() {
		var tmpok = await DialogV2.confirm({ window: { title: "Clear temporary modifiers" },
			content: `<p>Take every temporary modifier off ${tmpEscape(this.#actor.name)}? Permanent ones and equipment stay.</p>` });
		if (!tmpok) { return; }
		await this.#actor.update({ "system.modifiers": (this.#actor.system.modifiers ?? []).filter(tmpm => tmpm.kind == "perm") });
	}

	static #onOpenTempPanel() { game.imagine?.tempModifiers?.(this.#actor); }
}
// @END (CODE)
