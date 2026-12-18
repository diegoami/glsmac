const state_key = 'production_retooling';

const get_minerals = (base) => {
	const stored = base.get('accumulated_minerals');
	return #is_defined(stored) ? stored : 0;
};

const get_state = (base, year) => {
	const state = base.get(state_key);
	if (#is_defined(state) && state.year == year) {
		return state;
	}
	return {
		year: year,
		category: base.get_production().type,
		loss: 0,
	};
};

const get_preview_minerals = (base, production, year) => {
	const minerals = get_minerals(base);
	// The original picker halves its carryover estimate when the category
	// changes. Accepting the build applies the separate retool exemption.
	if (production.id != base.get_production().id && production.type != get_state(base, year).category) {
		return #to_float(minerals) / 2.0;
	}
	return #to_float(minerals);
};

const get_switch = (base, production, year) => {
	const state = get_state(base, year);
	const available = get_minerals(base) + state.loss;
	const category = state.category;
	const different_build_category =
		(category == 'unit' && production.type == 'facility') ||
		(category == 'facility' && production.type == 'unit');
	// alphax.txt: 50% retooling penalty, with the first ten minerals exempt.
	const loss = different_build_category ? (#max(0, available - 10) + 1) / 2 : 0;
	return {
		minerals: available - loss,
		state: { year: year, category: category, loss: loss },
	};
};

return {
	state_key: state_key,
	get_preview_minerals: get_preview_minerals,
	get_switch: get_switch,
};
