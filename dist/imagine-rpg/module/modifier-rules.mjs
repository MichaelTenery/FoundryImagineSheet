// @START (CODE)
// @MARKER MODIFIER LEDGER RULES
//==================================================================================================================
// The Modifiers ledger: every bonus or penalty a character carries, written down WITH WHERE IT CAME FROM.
//
// His sheet has two places a modifier can go -- the attr_perm_*_mod / attr_tmp_*_mod boxes, and the
// "Add/Remove Temporary Modifiers" panel (module/apps/temp-modifiers.mjs) -- and both hold ONE figure per
// row. That is fine at his table, where the player remembers why the figure is there; it is not fine when a
// Clearcap's +10% Magic Resistance (permanent), a Bless (an hour) and a ring (while worn) all land on the
// same row and one of them has to come off. The ledger is the list behind those figures:
//
//     name      what it is                 "Clearcap", "Bless", "Ring of Warding"
//     source    where it came from         "herb", "spell", "potion", "blessing", "equipment", "other"
//     kind      temp | perm                temporary ones may carry an expiry; permanent ones never expire
//     target    what it changes            a key from MODIFIER_TARGETS below ("res.magic", "attr.str", ...)
//     amount    the signed figure          +10, -2
//     duration  his words, for the table  "1 hour", "until dawn", "Permanent"
//     expiresAt world time in seconds when a temporary one falls off by itself (null: only by hand)
//     active    a tick, so a modifier can be set aside without being forgotten
//
// The ledger ADDS to his boxes; it never writes into them. Nothing a player typed before is touched.
// Items (weapons, armour, equipment) carry a ledger of their own, which counts only while EQUIPPED.
// No Foundry dependency: the window, the character model and tools/modifiers-test.html all call these.
//==================================================================================================================

	// @MARKER MODIFIER TARGETS
	// What a modifier may change. The key is what is stored; group and label are what the window shows.
	//     key                    group             label
	export const MODIFIER_TARGETS = [
		{ key: "attr.str",        group: "Attribute",      label: "Strength" },
		{ key: "attr.agl",        group: "Attribute",      label: "Agility" },
		{ key: "attr.vit",        group: "Attribute",      label: "Vitality" },
		{ key: "attr.int",        group: "Attribute",      label: "Intelligence" },
		{ key: "attr.wis",        group: "Attribute",      label: "Wisdom" },
		{ key: "attr.knw",        group: "Attribute",      label: "Knowledge" },
		{ key: "attr.app",        group: "Attribute",      label: "Appearance" },
		{ key: "attr.chm",        group: "Attribute",      label: "Charm" },
		{ key: "attr.soc",        group: "Attribute",      label: "Social Status" },
		{ key: "attr.aur",        group: "Attribute",      label: "Aura" },
		{ key: "attr.pty",        group: "Attribute",      label: "Piety" },
		{ key: "attr.wil",        group: "Attribute",      label: "Will Force" },
		{ key: "char.endurance",  group: "Characteristic", label: "Endurance" },
		{ key: "char.perception", group: "Characteristic", label: "Perception" },
		{ key: "char.affinity",   group: "Characteristic", label: "Affinity" },
		{ key: "char.fortune",    group: "Characteristic", label: "Fortune" },
		{ key: "res.magic",       group: "Resistance",     label: "Magic Resistance" },
		{ key: "res.illusion",    group: "Resistance",     label: "Illusion Resistance" },
		{ key: "res.control",     group: "Resistance",     label: "Control Resistance" },
		{ key: "res.poison",      group: "Resistance",     label: "Poison Resistance" },
		{ key: "res.disease",     group: "Resistance",     label: "Disease Resistance" },
		{ key: "res.all",         group: "Resistance",     label: "All Resistances" },
		{ key: "combat.melee",    group: "Combat",         label: "Melee to hit" },
		{ key: "combat.missile",  group: "Combat",         label: "Missile to hit" },
		{ key: "combat.damage",   group: "Combat",         label: "Melee damage" },
		{ key: "combat.defense",  group: "Combat",         label: "Defense (lower is better)" },
		{ key: "combat.init",     group: "Combat",         label: "Initiative" },
		{ key: "skill.all",       group: "Skill",          label: "All skills (%)" }
		// A single skill is "skill:<Skill Name>" -- free, since a character may hold any of hundreds.
	];

	//     source       label
	export const MODIFIER_SOURCES = [
		{ key: "spell",     label: "Spell" },
		{ key: "invocation",label: "Invocation / Blessing" },
		{ key: "potion",    label: "Potion / Elixir" },
		{ key: "herb",      label: "Herb" },
		{ key: "equipment", label: "Equipment" },
		{ key: "other",     label: "Other" }
	];

	// This is the function which names a target for a person, "skill:Climb" included.
	export function describeTarget(tmpkey) {
		tmpkey = String(tmpkey ?? "");
		if (tmpkey.startsWith("skill:")) { return tmpkey.slice(6) + " (skill)"; }
		var tmprow = MODIFIER_TARGETS.find(tmpt => tmpt.key == tmpkey);
		return tmprow ? tmprow.label : tmpkey;
	}

	// This is the function which gives a fresh, blank modifier, with a short random id.
	export function newModifier(tmpover) {
		return Object.assign({
			id: Math.random().toString(36).slice(2, 10),
			name: "", source: "other", kind: "temp", target: "res.magic", amount: 0,
			duration: "", expiresAt: null, active: true
		}, tmpover ?? {});
	}

	// This is the function which gathers every modifier that counts right now: the character's own, and
	// those of each item that is equipped. Each comes back with an `origin` -- "" for the character's own,
	// the item's name otherwise -- so the window can say where an equipment bonus lives.
	//   tmpitems = [{ name, location, modifiers: [...] }]
	export function collectModifiers(tmpown, tmpitems) {
		var tmplist = [];
		for (const tmpm of (tmpown ?? [])) { tmplist.push(Object.assign({}, tmpm, { origin: "" })); }
		for (const tmpitem of (tmpitems ?? [])) {
			if (tmpitem.location && tmpitem.location != "equipped") { continue; }
			for (const tmpm of (tmpitem.modifiers ?? [])) {
				tmplist.push(Object.assign({ source: "equipment", kind: "perm" }, tmpm, { origin: tmpitem.name }));
			}
		}
		return tmplist;
	}

	// This is the function which totals the ACTIVE modifiers by target. "res.all" is spread onto all five
	// resistances here, so the model has only one place to look per figure.
	export function sumModifiers(tmplist) {
		var tmptotals = {};
		for (const tmpm of (tmplist ?? [])) {
			if (!tmpm || tmpm.active === false) { continue; }
			var tmpamount = parseInt(tmpm.amount) || 0;
			if (!tmpamount || !tmpm.target) { continue; }
			var tmpkeys = (tmpm.target == "res.all")
				? ["res.magic", "res.illusion", "res.control", "res.poison", "res.disease"]
				: [tmpm.target];
			for (const tmpk of tmpkeys) { tmptotals[tmpk] = (tmptotals[tmpk] || 0) + tmpamount; }
		}
		return tmptotals;
	}

	// This is the function which reads one total, 0 where there is none.
	export function getModifierTotal(tmptotals, tmpkey) { return parseInt(tmptotals?.[tmpkey]) || 0; }

	// This is the function which lists the temporary modifiers whose time has run out.
	export function findExpired(tmplist, tmpworldtime) {
		return (tmplist ?? []).filter(tmpm => tmpm.kind == "temp" && tmpm.expiresAt !== null
			&& tmpm.expiresAt !== undefined && Number(tmpm.expiresAt) <= Number(tmpworldtime));
	}

	// @MARKER DURATION UNITS
	//     unit        seconds
	export const DURATION_UNITS = {
		"rounds":   10,          // a round is ten seconds
		"minutes":  60,
		"hours":    3600,
		"days":     86400
	};

	// @MARKER CONSUMABLE PARSER
	// What a herb, potion or elixir's description says it does, read as modifiers to OFFER -- the window
	// always shows them for the player to accept or change, because his descriptions are prose, not data.
	// Words he uses for each target, longest first so "Magic Resistance" wins over "Magic".
	//     words                                         target
	const CONSUMABLE_WORDS = [
		[["magic resistance", "magic resist", "mr"],       "res.magic"],
		[["illusion resistance", "illusion resist", "ir"], "res.illusion"],
		[["control resistance", "control resist", "cr"],   "res.control"],
		[["poison resistance", "poison resist", "pr"],     "res.poison"],
		[["disease resistance", "disease resist", "dr"],   "res.disease"],
		[["all resistances", "all resists"],               "res.all"],
		[["endurance", "end"],                             "char.endurance"],
		[["perception"],                                   "char.perception"],
		[["affinity"],                                     "char.affinity"],
		[["fortune"],                                      "char.fortune"],
		[["initiative"],                                   "combat.init"],
		[["strength", "str"],                              "attr.str"],
		[["agility", "agl"],                               "attr.agl"],
		[["vitality", "vit"],                              "attr.vit"],
		[["intelligence", "int"],                          "attr.int"],
		[["wisdom", "wis"],                                "attr.wis"],
		[["knowledge", "knw"],                             "attr.knw"],
		[["appearance", "app"],                            "attr.app"],
		[["charm", "chm"],                                 "attr.chm"],
		[["aura", "aur"],                                  "attr.aur"],
		[["piety", "pty"],                                 "attr.pty"],
		[["will force", "will", "wil"],                    "attr.wil"]
	];

	// This is the function which reads "+10% to Magic Resistance permanently" and the like. It finds each
	// signed figure, then the nearest target word after it. Whether the whole thing is permanent is read
	// from the item's Duration column first, then from the words.
	export function parseConsumableModifiers(tmpdesc, tmpduration, tmpname, tmpsource) {
		var tmptext = String(tmpdesc ?? "");
		var tmplower = tmptext.toLowerCase();
		var tmpdur = String(tmpduration ?? "").trim();
		var tmpperm = /permanent/i.test(tmpdur) || (!tmpdur && /permanent/i.test(tmptext));
		var tmpfound = [];
		var tmpre = /([+-])\s?(\d+)\s?%?/g;
		var tmpmatch;
		while ((tmpmatch = tmpre.exec(tmptext)) !== null) {
			var tmprest = tmplower.slice(tmpmatch.index + tmpmatch[0].length, tmpmatch.index + tmpmatch[0].length + 40);
			var tmptarget = "";
			var tmpbest = 999;
			for (const [tmpwords, tmpkey] of CONSUMABLE_WORDS) {
				for (const tmpw of tmpwords) {
					var tmpat = new RegExp("\\b" + tmpw.replace(/ /g, "\\s+") + "\\b").exec(tmprest);
					if (tmpat && tmpat.index < tmpbest) { tmpbest = tmpat.index; tmptarget = tmpkey; }
				}
			}
			if (!tmptarget) { continue; }
			tmpfound.push(newModifier({
				name: tmpname ?? "", source: tmpsource ?? "other", kind: tmpperm ? "perm" : "temp",
				target: tmptarget, amount: parseInt(tmpmatch[1] + tmpmatch[2]) || 0,
				duration: tmpperm ? "Permanent" : tmpdur
			}));
		}
		return tmpfound;
	}

	// This is the function which lays the ledger out for the window: own temporary, own permanent, and what
	// equipment adds, each row with its target named and its time left worded.
	export function buildModifiersView(tmpown, tmpitems, tmpworldtime) {
		var tmprow = function (tmpm) {
			var tmpleft = "";
			if (tmpm.kind == "temp" && tmpm.expiresAt !== null && tmpm.expiresAt !== undefined) {
				var tmpsecs = Number(tmpm.expiresAt) - Number(tmpworldtime || 0);
				tmpleft = (tmpsecs <= 0) ? "expired" : formatSeconds(tmpsecs) + " left";
			}
			return Object.assign({}, tmpm, {
				targetLabel: describeTarget(tmpm.target),
				signed: ((parseInt(tmpm.amount) || 0) >= 0 ? "+" : "") + (parseInt(tmpm.amount) || 0),
				timeLeft: tmpleft,
				sourceLabel: (MODIFIER_SOURCES.find(tmps => tmps.key == tmpm.source) ?? { label: tmpm.source }).label
			});
		};
		var tmpequip = collectModifiers([], tmpitems).map(tmprow);
		return {
			temporary: (tmpown ?? []).filter(tmpm => tmpm.kind != "perm").map(tmprow),
			permanent: (tmpown ?? []).filter(tmpm => tmpm.kind == "perm").map(tmprow),
			equipment: tmpequip,
			totals: Object.entries(sumModifiers(collectModifiers(tmpown, tmpitems)))
				.map(([tmpk, tmpv]) => ({ key: tmpk, label: describeTarget(tmpk), signed: (tmpv >= 0 ? "+" : "") + tmpv })),
			targets: MODIFIER_TARGETS, sources: MODIFIER_SOURCES, units: Object.keys(DURATION_UNITS)
		};
	}

	// This is the function which words a number of seconds the way a table says it.
	export function formatSeconds(tmpsecs) {
		tmpsecs = Math.max(0, Math.round(tmpsecs));
		if (tmpsecs >= 86400) { return Math.floor(tmpsecs / 86400) + "d " + Math.floor((tmpsecs % 86400) / 3600) + "h"; }
		if (tmpsecs >= 3600)  { return Math.floor(tmpsecs / 3600) + "h " + Math.floor((tmpsecs % 3600) / 60) + "m"; }
		if (tmpsecs >= 60)    { return Math.floor(tmpsecs / 60) + "m"; }
		return tmpsecs + "s";
	}
// @END (CODE)
