// @START (CODE)
// @MARKER MODIFIER LEDGER FIELD
//==================================================================================================================
// The stored shape of one ledger row (module/modifier-rules.mjs says what each column means). One function,
// so the character and every item that can carry a modifier hold exactly the same columns.
//==================================================================================================================

const fields = foundry.data.fields;

	// This is the function which builds the ledger: a list of modifier rows.
	export function modifierListField() {
		return new fields.ArrayField(new fields.SchemaField({
			id:        new fields.StringField({ required: true, blank: true, initial: "" }),
			name:      new fields.StringField({ required: true, blank: true, initial: "" }),
			source:    new fields.StringField({ required: true, blank: true, initial: "other" }),
			kind:      new fields.StringField({ required: true, initial: "temp", choices: ["temp", "perm"] }),
			target:    new fields.StringField({ required: true, blank: true, initial: "" }),
			amount:    new fields.NumberField({ required: true, integer: true, initial: 0 }),
			duration:  new fields.StringField({ required: true, blank: true, initial: "" }),
			expiresAt: new fields.NumberField({ required: false, nullable: true, initial: null }),
			active:    new fields.BooleanField({ required: true, initial: true })
		}), { required: true, initial: [] });
	}
// @END (CODE)
