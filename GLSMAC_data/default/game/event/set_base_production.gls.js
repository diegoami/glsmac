const retooling = #include('../production_retooling');

const find_production = (base, id) => {
	for (choice of base.get_production_choices()) {
		if (choice.id == id) {
			return choice;
		}
	}
};

return {

	validate: (e) => {
		if (e.caller != e.data.base.get_owner().id) {
			return 'Only base owner can control base production';
		}
		if (!#is_defined(find_production(e.data.base, e.data.id))) {
			return 'Unknown production choice';
		}
	},

	apply: (e) => {
		const base = e.data.base;
		const old_id = base.get_production().id;
		if (old_id == e.data.id) {
			return {};
		}
		const backup = {
			old_id: old_id,
			minerals: base.get('accumulated_minerals'),
			state: base.get(retooling.state_key),
		};
		const choice = find_production(base, e.data.id);
		const change = retooling.get_switch(base, choice, e.game.get_year());
		base.set(retooling.state_key, change.state);
		base.set('accumulated_minerals', change.minerals);
		base.set_production(choice.id);
		return backup;
	},

	rollback: (e) => {
		if (!#is_defined(e.applied.old_id)) {
			return;
		}
		const base = e.data.base;
		for (entry of [
			{ key: retooling.state_key, value: e.applied.state },
			{ key: 'accumulated_minerals', value: e.applied.minerals },
		]) {
			if (#is_defined(entry.value)) {
				base.set(entry.key, entry.value);
			} else {
				base.unset(entry.key);
			}
		}
		base.set_production(e.applied.old_id);
	},

};
