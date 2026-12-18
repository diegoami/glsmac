// How a player splits the energy of their bases between Economy, Labs and Psych (issue #14).
//
// The split is the player's decision, not a base's: the original's Social Engineering screen has one Energy Allocation
// for the whole faction. It is stored in the player's values (the same store as ENERGY), as whole percents, so that it
// is saved and synchronized like any other player value. The three values of a player that has never chosen are all 0,
// which a real allocation never is (it always adds up to 100), so that means "not chosen yet" and gives the default.

const keys = {
	economy: 'ENERGY_ALLOCATION_ECONOMY',
	labs: 'ENERGY_ALLOCATION_LABS',
	psych: 'ENERGY_ALLOCATION_PSYCH',
};

// Social Engineering adjusts allocations in ten-point steps (Alpha Centauri manual, Energy Allocation).
const step = 10;

// a player starts with half of the energy in Economy and half in Labs, none in Psych, as in the original (#9)
const defaults = {
	economy: 50.0,
	labs: 50.0,
	psych: 0.0,
};

// The current split of the player, in percents: { economy, labs, psych } as Floats.
const get_percents = (player) => {
	const economy = player.get_value(keys.economy);
	const labs = player.get_value(keys.labs);
	const psych = player.get_value(keys.psych);
	if (economy + labs + psych == 0.0) {
		return {
			economy: defaults.economy,
			labs: defaults.labs,
			psych: defaults.psych,
		};
	}
	return {
		economy: economy,
		labs: labs,
		psych: psych,
	};
};

// Why { economy, labs, psych } is not an allocation a player can choose, or undefined if it is one.
const get_error = (percents) => {
	for (key in keys) {
		const value = percents[key];
		if (#typeof(value) != 'Int') {
			return 'Energy allocation for ' + key + ' must be a whole number';
		}
		if (value < 0 || value > 100) {
			return 'Energy allocation for ' + key + ' must be between 0 and 100';
		}
		if (value % step != 0) {
			return 'Energy allocation for ' + key + ' must be in increments of 10';
		}
	}
	if (percents.economy + percents.labs + percents.psych != 100) {
		return 'Energy allocation must add up to 100';
	}
};

return {
	keys: keys,
	step: step,
	get_percents: get_percents,
	get_error: get_error,
};
