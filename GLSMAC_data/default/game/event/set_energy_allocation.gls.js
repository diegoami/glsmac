const energy_allocation = #include('../energy_allocation');

// Changes how the player's energy is split between Economy, Labs and Psych.
// data: { player, economy, labs, psych }, whole percents that add up to 100.

// Moves the player's stored allocation to the given percents (player values can only be added to, so this adds the
// difference to what is stored, which is all zeros for a player who never chose, not the default split).
const store = (player, percents) => {
	for (key in energy_allocation.keys) {
		const stored_key = energy_allocation.keys[key];
		player.add_value(stored_key, #to_float(percents[key]) - player.get_value(stored_key));
	}
};

return {

	validate: (e) => {
		if (e.caller != e.data.player.id) {
			return 'Only the player can change their energy allocation';
		}
		return energy_allocation.get_error({
			economy: e.data.economy,
			labs: e.data.labs,
			psych: e.data.psych,
		});
	},

	apply: (e) => {
		const old = energy_allocation.get_percents(e.data.player);
		store(e.data.player, e.data);
		return {
			economy: old.economy,
			labs: old.labs,
			psych: old.psych,
		};
	},

	rollback: (e) => {
		store(e.data.player, e.applied);
	},

};
