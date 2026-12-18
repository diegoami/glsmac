// The player's energy allocation (issue #14): who may change it, what is accepted, how it splits a base's energy,
// and that a change can be rolled back. The original's default of 50 / 50 / 0 is checked in oracle_rules.gls.js.

const energy_allocation = #include('../default/game/energy_allocation');
const set_energy_allocation = #include('../default/game/event/set_energy_allocation');
const bases = #include('../default/game/bases');

// A player with the value store the real one has: values start at 0.0 and can only be added to.
const create_player = (id) => {
	const values = {};
	const get_value = (key) => {
		if (#is_defined(values[key])) {
			return values[key];
		}
		return 0.0;
	};
	return {
		id: id,
		get_value: get_value,
		add_value: (key, value) => {
			values[key] = get_value(key) + value;
		},
	};
};

// An event as the engine hands it to a handler; caller is the id of whoever sent it.
const allocate = (player, caller, economy, labs, psych) => {
	return {
		caller: caller,
		data: {
			player: player,
			economy: economy,
			labs: labs,
			psych: psych,
		},
	};
};

const percents_of = (player) => {
	const p = energy_allocation.get_percents(player);
	return #to_string(p.economy) + '/' + #to_string(p.labs) + '/' + #to_string(p.psych);
};

// ---------------------------------------------------------------- default

const player = create_player(1);
test.assert(percents_of(player) == '50.0/50.0/0.0', 'default split is 50/50/0, got ' + percents_of(player));

// ---------------------------------------------------------------- validation

const error_of = (e) => {
	const result = set_energy_allocation.validate(e);
	if (#is_defined(result)) {
		return result;
	}
	return '';
};

test.assert(error_of(allocate(player, 1, 20, 30, 50)) == '', 'a valid allocation is accepted');
test.assert(error_of(allocate(player, 1, 100, 0, 0)) == '', 'everything in one category is accepted');
// Alpha Centauri manual, Energy Allocation: Social Engineering changes shares in 10-point increments.
test.assert(error_of(allocate(player, 1, 45, 50, 5)) != '', 'shares between the ten-point slider positions are rejected');
test.assert(error_of(allocate(player, 2, 20, 30, 50)) != '', 'another player can not change it');
test.assert(error_of(allocate(player, 0, 20, 30, 50)) != '', 'the host can not change it for the player');
test.assert(error_of(allocate(player, 1, 20, 30, 40)) != '', 'less than 100 in total is rejected');
test.assert(error_of(allocate(player, 1, 40, 40, 40)) != '', 'more than 100 in total is rejected');
test.assert(error_of(allocate(player, 1, 110, 0 - 10, 0)) != '', 'a negative share is rejected');
test.assert(error_of(allocate(player, 1, 50, 50, 0.5)) != '', 'a fraction is rejected');
test.assert(error_of(allocate(player, 1, 50.0, 50.0, 0.0)) != '', 'a Float is rejected, whole numbers only');
test.assert(error_of(allocate(player, 1, '50', '50', '0')) != '', 'a string is rejected');

// a rejected event changes nothing
test.assert(percents_of(player) == '50.0/50.0/0.0', 'validation does not change the allocation');

// Observed in Alien Crossfire's Social Engineering screen, Gaians with all three sliders unlocked.
const controls = #include('../default/ui/parts/game/popup/base_screen/energy');
const slider_player = create_player(5);
controls.player = slider_player;
controls.game = {
	event: (name, data) => {
		test.assert(name == 'set_energy_allocation');
		test.assert(data.player.id == slider_player.id);
		const event = { caller: slider_player.id, data: data };
		test.assert(error_of(event) == '', 'a slider emits a valid allocation');
		set_energy_allocation.apply(event);
	},
};
const click_slider = (category, change, expected) => {
	controls.change_allocation(category, change);
	test.assert(percents_of(slider_player) == expected, 'expected ' + expected + ', got ' + percents_of(slider_player));
};
click_slider('economy', 10, '60.0/40.0/0.0');
click_slider('economy', 10, '70.0/30.0/0.0');
click_slider('psych', 10, '70.0/20.0/10.0');
click_slider('psych', 10, '70.0/10.0/20.0');
click_slider('labs', 10, '60.0/20.0/20.0');
click_slider('psych', 0 - 10, '60.0/30.0/10.0');
click_slider('economy', 10, '70.0/20.0/10.0');
click_slider('economy', 10, '80.0/10.0/10.0');
click_slider('economy', 10, '90.0/0.0/10.0');
click_slider('economy', 10, '100.0/0.0/0.0');
click_slider('economy', 10, '100.0/0.0/0.0');
click_slider('psych', 10, '90.0/0.0/10.0');
click_slider('economy', 0 - 10, '80.0/0.0/20.0');
click_slider('labs', 10, '70.0/10.0/20.0');
click_slider('labs', 0 - 10, '80.0/0.0/20.0');

// ---------------------------------------------------------------- apply and rollback

const first = allocate(player, 1, 20, 30, 50);
first.applied = set_energy_allocation.apply(first);
test.assert(percents_of(player) == '20.0/30.0/50.0', 'applied allocation is used, got ' + percents_of(player));

const second = allocate(player, 1, 70, 0, 30);
second.applied = set_energy_allocation.apply(second);
test.assert(percents_of(player) == '70.0/0.0/30.0', 'a second change replaces the first, got ' + percents_of(player));

// rollback goes back one step at a time, as the engine does it
set_energy_allocation.rollback(second);
test.assert(percents_of(player) == '20.0/30.0/50.0', 'rollback restores the previous allocation, got ' + percents_of(player));
set_energy_allocation.rollback(first);
test.assert(percents_of(player) == '50.0/50.0/0.0', 'rollback of the first change restores the default, got ' + percents_of(player));

// players do not share an allocation
const other = create_player(2);
const mine = allocate(player, 1, 10, 10, 80);
mine.applied = set_energy_allocation.apply(mine);
test.assert(percents_of(other) == '50.0/50.0/0.0', 'another player is not affected, got ' + percents_of(other));
test.assert(percents_of(player) == '10.0/10.0/80.0', 'own allocation is kept, got ' + percents_of(player));

// ---------------------------------------------------------------- split of a base's energy

let game_values = {};
bases({
	event: (name, data) => {},
	get_bm: () => {
		return {
			on: (name, handler) => {},
		};
	},
	get_settings: () => {
		return {
			global: {
				map: {
					size_x: 112,
					size_y: 56,
				},
			},
		};
	},
	get_tm: () => {
		return {
			get_map_width: () => {
				return 80;
			},
			get_map_height: () => {
				return 40;
			},
		};
	},
	on: (name, handler) => {
		if (name == 'start') {
			handler({});
		}
	},
	set: (name, value) => {
		game_values[name] = value;
	},
});

const base_of = (owner, energy) => {
	return {
		get_owner: () => {
			return owner;
		},
		get_intake: () => {
			return {
				NUTRIENTS: 0,
				MINERALS: 0,
				ENERGY: energy,
			};
		},
		get_consumption: () => {
			return {
				NUTRIENTS: 0,
				MINERALS: 0,
				ENERGY: 0,
			};
		},
	};
};
const split_of = (owner, energy) => {
	const a = game_values.f_base_get_energy_allocation(base_of(owner, energy));
	return #to_string(a.economy.value) + '/' + #to_string(a.labs.value) + '/' + #to_string(a.psych.value);
};

test.assert(split_of(create_player(3), 10) == '5/5/0', 'a base splits its energy 5/5/0 by default');
test.assert(split_of(player, 10) == '1/1/8', 'a base uses its owner\'s allocation, got ' + split_of(player, 10));
test.assert(split_of(other, 10) == '5/5/0', 'a base of another player is not affected, got ' + split_of(other, 10));

// Alien Crossfire, Gaia's Landing on a Standard planet with two surplus energy.
// Read the base's Energy column, before the Stockpile Energy bonus.
const gaia = create_player(6);
set_energy_allocation.apply(allocate(gaia, 6, 70, 30, 0));
test.assert(split_of(gaia, 2) == '1/1/0', 'oracle output at 70/30/0');
set_energy_allocation.apply(allocate(gaia, 6, 70, 10, 20));
test.assert(split_of(gaia, 2) == '1/1/0', 'oracle output at 70/10/20');
set_energy_allocation.apply(allocate(gaia, 6, 10, 90, 0));
test.assert(split_of(gaia, 2) == '0/2/0', 'oracle output at 10/90/0');

// the three shares always add up to the base's energy, whatever the rounding does
const rounding = create_player(4);
const e = allocate(rounding, 4, 30, 30, 40);
e.applied = set_energy_allocation.apply(e);
for (energy of [1, 2, 3, 7, 9, 11, 13]) {
	const a = game_values.f_base_get_energy_allocation(base_of(rounding, energy));
	const total = a.economy.value + a.labs.value + a.psych.value;
	test.assert(total == energy, 'shares of ' + #to_string(energy) + ' energy add up to ' + #to_string(total));
}
