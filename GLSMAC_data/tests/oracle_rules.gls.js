// Rules of the original game, as its own files state them.
//
// Every expectation is taken from an Alpha Centauri / Alien Crossfire installation and names its source:
//   alphax.txt   - the game's rule tables
//   concepts.txt - the in-game concept text
//   help.txt     - the in-game facility help
// or, where it says "observed", from the running original game. Where a number depends on how the original
// computes it, tools/oracle/terranx-facility-cost.md explains where that comes from.
//
// GLSMAC code that implements such a rule is checked against it. Rules where GLSMAC currently differs are listed
// in known_deviations, each with the issue that tracks it. A listed rule that passes, or an unlisted rule that fails,
// makes this test fail.

const mocks = #include('./_mocks');
const resources = #include('../default/resources');
const facilities = #include('../default/game/facilities');
const bases = #include('../default/game/bases');

// ---------------------------------------------------------------- check bookkeeping

// One failure per check, collected instead of thrown so that every rule gets reported.
const failures = [];

const check = (rule, actual, expected) => {
	if (actual == expected) {
		// matches the original
	} else {
		failures :+{
			rule: rule,
			actual: actual,
			expected: expected,
		};
	}
};

// Rules where GLSMAC currently differs from the original: rule -> issue that tracks it. Empty while everything
// checked above matches; add an entry when a check fails because of a difference that is tracked in an issue.
const known_deviations = {
};

// ---------------------------------------------------------------- tile yields

const capture = mocks.capture_tm_handler('get_tile_resources');
resources.configure(capture.game);
const get_tile_resources = capture.get();

// A tile as the handler sees it, with every input stated.
const tile = (is_land, moisture, rockiness, features, bonuses, base) => {
	return {
		is_land: is_land,
		moisture: moisture,
		rockiness: rockiness,
		features: {
			xenofungus: false,
			river: features.river,
			jungle: features.jungle,
		},
		bonuses: {
			nutrient: bonuses.nutrient,
			minerals: bonuses.minerals,
			energy: bonuses.energy,
		},
		get_base: () => {
			return base;
		},
	};
};
const plain = {
	river: false,
	jungle: false,
};
const no_bonus = {
	nutrient: false,
	minerals: false,
	energy: false,
};
const land = (moisture, rockiness, base) => {
	return tile(true, moisture, rockiness, plain, no_bonus, base);
};
const ocean = () => {
	return tile(false, 0, 0, plain, no_bonus, null);
};
// A base that has exactly one facility (or none at all for an id it is never asked about).
const base_with = (facility_id) => {
	return {
		has_facility: (id) => {
			return id == facility_id;
		},
	};
};
const nutrient_bonus = {
	nutrient: true,
	minerals: false,
	energy: false,
};
const mineral_bonus = {
	nutrient: false,
	minerals: true,
	energy: false,
};
const energy_bonus = {
	nutrient: false,
	minerals: false,
	energy: true,
};
const jungle = {
	river: false,
	jungle: true,
};

const resources_of = (t) => {
	return get_tile_resources({
		player: {
			id: 0,
		},
		tile: t,
	});
};
const nutrients = (t) => {
	const r = resources_of(t);
	return r.NUTRIENTS;
};
const minerals = (t) => {
	const r = resources_of(t);
	return r.MINERALS;
};
const energy = (t) => {
	const r = resources_of(t);
	return r.ENERGY;
};

// "The Rainfall level of a region determines the amount of Nutrients which can be produced. A region can be
//  arid, moderate or rainy, producing 0, 1, or 2 nutrients respectively."  (concepts.txt, NUTRIENTS)
check('rainfall_arid', nutrients(land(1, 0, null)), 0);
check('rainfall_moderate', nutrients(land(2, 0, null)), 1);
check('rainfall_rainy', nutrients(land(3, 0, null)), 2);

// "Flat regions produce no minerals unless a mine is build there ... Rolling regions produce a single mineral ...
//  Unimproved Rocky regions also produce 1."  (concepts.txt, MINERALS)
check('rockiness_flat', minerals(land(3, 0, null)), 0);
check('rockiness_rolling', minerals(land(3, 2, null)), 1);
check('rockiness_rocky', minerals(land(3, 3, null)), 1);

// "Special Nutrient Resource squares produce two extra nutrients" / "two additional minerals" /
//  "two additional units of energy"; "Bonus Square, 2, 2, 2".  (concepts.txt, alphax.txt #RESOURCEINFO)
check('special_nutrient_square', nutrients(tile(true, 2, 0, plain, nutrient_bonus, null)), 3);
check('special_mineral_square', minerals(tile(true, 2, 0, plain, mineral_bonus, null)), 2);
check('special_energy_square', energy(tile(true, 2, 0, plain, energy_bonus, null)), 2);

// "Monsoon Jungle squares produce a single extra nutrient."  (concepts.txt, NUTRIENTS)
check('monsoon_jungle', nutrients(tile(true, 2, 0, jungle, no_bonus, null)), 2);

// "Ocean squares produce 1 nutrient" / "produce minerals only if you build a mining platform" /
//  "do not produce energy unless you build a tidal harness"; "Ocean Square, 1, 0, 0".
//  (concepts.txt, alphax.txt #RESOURCEINFO)
check('ocean_square', nutrients(ocean()), 1);
check('ocean_square', minerals(ocean()), 0);
check('ocean_square', energy(ocean()), 0);

// "Base Square, 2, 1, 1": the base square produces at least 2 nutrients, 1 mineral and 1 energy whatever the
//  terrain.  (alphax.txt #RESOURCEINFO)
check('base_square', nutrients(land(1, 0, base_with('NOTHING'))), 2);
check('base_square', minerals(land(1, 0, base_with('NOTHING'))), 1);
check('base_square', energy(land(1, 0, base_with('NOTHING'))), 1);

// "Increases NUTRIENT, MINERALS, and ENERGY output of base square"; "Recycling Tanks, 1, 1, 1".
//  (help.txt, alphax.txt #RESOURCEINFO)
check('recycling_tanks', nutrients(land(1, 0, base_with('RECYCLING_TANKS'))), 3);
check('recycling_tanks', minerals(land(1, 0, base_with('RECYCLING_TANKS'))), 2);
check('recycling_tanks', energy(land(1, 0, base_with('RECYCLING_TANKS'))), 2);

// "Administrative center of your colony. +1 ENERGY."  (help.txt)
check('headquarters', energy(land(1, 0, base_with('HEADQUARTERS'))), 2);

// ---------------------------------------------------------------- facilities

// "Cost = Construction cost in minerals (x Minerals multiplier in RULES)" with "Minerals cost multiplier" = 10
//  (alphax.txt, #FACILITIES and #RULES). The original then scales every cost by map size: x0.8 on a tiny planet,
//  x0.9 on a small one, x1.0 from standard up (tools/oracle/terranx-facility-cost.md).
let facility_defs = {};
facilities.define({
	event: (name, data) => {
		if (name == 'define_base_facility') {
			facility_defs[data.id] = data.def;
		}
	},
});
check('facility_cost_headquarters', facility_defs.HEADQUARTERS.cost, 50);
check('facility_cost_recycling_tanks', facility_defs.RECYCLING_TANKS.cost, 40);

// ---------------------------------------------------------------- base economy

let bm_handlers = {};
const bm = {
	on: (name, handler) => {
		bm_handlers[name] = handler;
	},
};
let game_handlers = {};
let game_values = {};
let planet_size_x = 112;
let planet_size_y = 56;
const game = {
	event: (name, data) => {},
	get_bm: () => {
		return bm;
	},
	get_settings: () => {
		return {
			global: {
				map: {
					size_x: planet_size_x,
					size_y: planet_size_y,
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
		game_handlers[name] = handler;
	},
	set: (name, value) => {
		game_values[name] = value;
	},
};
bases(game);

// "Nutrient intake requirement for citizens" = 2.  (alphax.txt #RULES)
const consumption = bm_handlers.get_base_consumption({
	base: {
		get_size: () => {
			return 3;
		},
	},
});
check('citizens_need_two_nutrients', consumption.NUTRIENTS, 6);

// A base starts with half of its energy in Economy and half in Labs, none in Psych.  (observed in the original's
//  base screen on the first turn)
game_handlers.start({});
const allocation = game_values.f_base_get_energy_allocation({
	get_owner: () => {
		return {
			get_value: (key) => {
				return 0.0; // the player never changed their allocation
			},
		};
	},
	get_intake: () => {
		return {
			NUTRIENTS: 0,
			MINERALS: 0,
			ENERGY: 10,
		};
	},
	get_consumption: () => {
		return {
			NUTRIENTS: 0,
			MINERALS: 0,
			ENERGY: 0,
		};
	},
});
check('energy_allocation_default', allocation.economy.value, 5);
check('energy_allocation_default', allocation.labs.value, 5);
check('energy_allocation_default', allocation.psych.value, 0);

// Production costs are scaled by planet size: 80% tiny, 90% small, 100% from standard up. The stock planets are
// 68x34, 88x44 and 112x56 tiles.  (terranx.exe, see tools/oracle/terranx-facility-cost.md)
const cost_at = (size_x, size_y, cost) => {
	planet_size_x = size_x;
	planet_size_y = size_y;
	return game_values.f_base_get_production_cost({
		cost: cost,
	});
};
check('production_cost_standard_planet', cost_at(112, 56, 50), 50);
check('production_cost_large_planet', cost_at(140, 70, 50), 50);
check('production_cost_small_planet', cost_at(88, 44, 50), 45);
check('production_cost_tiny_planet', cost_at(68, 34, 50), 40);
check('production_cost_tiny_planet_recycling_tanks', cost_at(68, 34, 40), 32);

// ---------------------------------------------------------------- result

const failing_rules = {};
for (f of failures) {
	failing_rules[f.rule] = true;
}

let message = '';
for (rule in known_deviations) {
	if (!#is_defined(failing_rules[rule])) {
		message = message + 'GLSMAC now matches the original for ' + rule + ', remove it from known_deviations; ';
	}
}
for (rule in failing_rules) {
	if (!#is_defined(known_deviations[rule])) {
		for (f of failures) {
			if (f.rule == rule) {
				message = message + rule + ' differs from the original: got ' + #to_string(f.actual) + ', expected ' + #to_string(f.expected) + '; ';
			}
		}
	}
}

test.assert(message == '', message);
