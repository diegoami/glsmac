const pops = #include('pops');
const facilities = #include('facilities');
const energy_allocation = #include('energy_allocation');

const globals = {};

// The original scales every production cost by planet size: 80% on a tiny planet, 90% on a small one and 100% from
// standard up (tools/oracle/terranx-facility-cost.md). The size is taken from the map dimensions, the same way
// calculate_growth_base() tells maps apart below: stock sizes are 68x34 (tiny), 88x44 (small) and 112x56 (standard)
// or larger. It is read whenever a cost is used, not when facilities are defined, because map settings can still
// change in the multiplayer lobby after that.
const get_production_cost_percent = (game) => {
	const map = game.get_settings().global.map;
	const tiles = map.size_x * map.size_y;
	if (tiles <= 3000) {
		return 80;
	}
	if (tiles <= 5500) {
		return 90;
	}
	return 100;
};

const get_nutrients_for_growth = (game, base) => {
	return globals.map_growth_base * (base.get_size() + 1);
};

// TODO: refactor these two somehow
const get_pending_growth = (base) => {
	const intake = base.get_intake();
	const consumption = base.get_consumption();
	return intake.NUTRIENTS - consumption.NUTRIENTS;
};
const get_pending_production = (base) => {
	const intake = base.get_intake();
	const consumption = base.get_consumption();
	return intake.MINERALS - consumption.MINERALS;
};

const get_energy_allocation = (base) => {

	const total_energy = #max(0, base.get_intake().ENERGY - base.get_consumption().ENERGY);

	// the split is the owner's, 50 / 50 / 0 until they change it (set_energy_allocation)
	const percents = energy_allocation.get_percents(base.get_owner());
	const energy = #to_float(total_energy);

	// Alien Crossfire assigns the remainder to Labs after rounding Psych and
	// Economy. The 0.4 rounding offset makes exact halves round down.
	const psych = #floor((energy * percents.psych + 40.0) / 100.0);
	const economy = #min(total_energy - psych, #floor((energy * percents.economy + 40.0) / 100.0));
	return {
		economy: {
			allocation: percents.economy / 100.0,
			value: economy,
			bonus: 0,
		},
		labs: {
			allocation: percents.labs / 100.0,
			value: total_energy - psych - economy,
			bonus: 0,
		},
		psych: {
			allocation: percents.psych / 100.0,
			value: psych,
			bonus: 0,
		},
	};
};

const reset_nutrients = (game, base) => {
	const nfg = get_nutrients_for_growth(game, base);
	let accumulated = base.get('accumulated_nutrients');
	if (!#is_defined(accumulated)) {
		accumulated = 0;
	}
	let updated = accumulated - nfg;
	if (updated < 0) {
		updated = 0;
	}
	base.set('accumulated_nutrients', updated);
};
const reset_minerals = (game, base) => {
	base.set('accumulated_minerals', 0);
};

const get_tile_score = (base, tile) => {
	const resources = tile.get_resources(base.get_owner());
	return resources.NUTRIENTS * 3 + resources.MINERALS * 2 + resources.ENERGY; // simple logic for now, TODO: improve based on what base needs
};

const find_best_or_worst_tiles = (base, tiles, count, modifier) => { // modifier 1 to find best tiles, -1 to find worst tiles
	let keys = {};
	let result = [];
	for (let i = 0; i < count; i++) {
		if (i >= #sizeof(tiles)) {
			break;
		}
		let best = null;
		for (tile of tiles) {
			const key = #to_string(tile.x) + '_' + #to_string(tile.y);
			if (#is_defined(keys[key])) {
				continue;
			}
			const score = get_tile_score(base, tile) * modifier;
			if (best == null || score > best.score) {
				best = {
					tile: tile,
					key: key,
					score: score,
				};
			}
		}
		if (best != null) {
			keys[best.key] = true;
			result :+best.tile;
		} else {
			break;
		}
	}
	return result;
};

const process_growth = (game, base) => {
	let grow = false;

	let accumulated = base.get('accumulated_nutrients');
	if (!#is_defined(accumulated)) {
		accumulated = 0;
	}
	accumulated += get_pending_growth(base);
	if (accumulated < 0) {
		let pop = null;
		// try to remove non-worker pop first
		for (p of base.get_pops()) {
			if (!p.has('worked_tile')) {
				pop = p;
				break;
			}
		}
		if (pop == null) {
			const worst_tile = (find_best_or_worst_tiles(base, base.get_worked_tiles(), 1, 0 - 1))[0];
			if (#is_defined(worst_tile)) {
				const p = worst_tile.get('working_pop');
				if (#is_defined(p)) {
					pop = p;
				} else {
					#print('bug: could not find pop of worked tile');
				}
			} else {
				#print('bug: could not find worst tile for depopulation');
			}
		}
		game.event('remove_base_pop', {
			base: base,
			pop: pop,
		});
		return;
	}
	base.set('accumulated_nutrients', accumulated);
	if (base.get_size() == 0) {
		grow = true; // always grow new bases to 1
	}

	if (!grow) {
		if (accumulated >= get_nutrients_for_growth(game, base)) {
			grow = true; // growth from nutrients
		}
	}

	if (grow) {
		const best_tile = (find_best_or_worst_tiles(base, base.get_unworked_tiles(), 1, 1))[0];
		if (best_tile != null) {
			// found tile to work, spawn worker
			// TODO: talents logic
			game.event('add_base_pop', {
				base: base,
				type: 'WORKER',
				worked_tile: best_tile,
			});
		} else {
			// all tiles already worked, spawn doctor
			game.event('add_base_pop', {
				base: base,
				type: 'DOCTOR',
			});
		}
	}
};

const process_production = (game, base, f_on_stockpile_energy) => {
	let accumulated = base.get('accumulated_minerals');
	if (!#is_defined(accumulated)) {
		accumulated = 0;
	}
	const minerals_per_turn = get_pending_production(base);
	accumulated += minerals_per_turn;
	if (accumulated < 0) {
		// TODO: disband some unit
		accumulated = 0;
	} else {
		const production = base.get_production();

		// items without a cost (Stockpile Energy) never complete anything
		let cost = 0;
		if (#is_defined(production.cost)) {
			cost = game.get('f_base_get_production_cost')(production);
		}

		switch (production.type) {
			case 'custom': {
				switch (production.id) {
					case 'STOCKPILE_ENERGY': {
						accumulated = 0;
						f_on_stockpile_energy(minerals_per_turn / 2);
						break;
					}
				}
				break;
			}
			case 'facility': {
				if (base.has_facility(production.facility_id)) {
					// avoid duplicate production
					base.set_production('STOCKPILE_ENERGY');
					accumulated = 0; // TODO: should minerals be refunded?
				} else if (accumulated >= cost) {
					// production finished
					base.add_facility(production.facility_id);
					base.set_production('STOCKPILE_ENERGY');
					accumulated -= cost;
				}
				break;
			}
			case 'unit': {
				if (accumulated >= cost) {
					// production finished
					game.event('spawn_unit', {
						owner: base.get_owner(),
						tile: base.get_tile(),
						type: production.unit_id,
						health: 1.0,
						morale: 1,
					});
					accumulated -= cost;
				}
			}
		}
	}
	base.set('accumulated_minerals', accumulated);
};

const calculate_growth_base = (game) => {
	const tm = game.get_tm();
	let w = tm.get_map_width();
	let h = tm.get_map_height();

	let map_size = w * h;

	// rough approximations similar to SMAC's standard/small/tiny logic but using GLSMAC wider map ratio
	// used for base growth calculations
	let map_growth_base = 0;
	if (map_size > 5500) {
		map_growth_base = 15; // standard map
	} else if (map_size > 4000) {
		map_growth_base = 14; // between standard and small map, SMAC skips it but makes sense imo
	} else if (map_size > 3000) {
		map_growth_base = 13; // small map
	} else if (map_size > 1800) {
		map_growth_base = 12; // tiny map
	} else if (map_size > 1000) {
		map_growth_base = 11; // below tiny (SMAC doesn't have it but let's do)
	} else {
		map_growth_base = 10; // below tiny (SMAC doesn't have it but let's do)
	}
	globals.map_growth_base = map_growth_base;
	game.set('map_growth_base', map_growth_base);
};

const pop_work_tile = (base, pop, tile) => {
	pop_unwork(base, pop);
	pop.set_type('WORKER');
	pop.set('worked_tile', tile);
	tile.set('working_pop', pop);
	base.add_worked_tile(tile);
};

const pop_unwork = (base, pop, new_type) => {
	const tile = pop.get('worked_tile');
	if (#is_defined(tile)) {
		tile.unset('working_pop');
		pop.unset('worked_tile');
		base.remove_worked_tile(tile);
		if (#is_defined(new_type)) {
			pop.set_type(new_type);
		}
	}
};

return (game) => {

	const bm = game.get_bm();

	bm.on('get_base_intake', (e) => {
		let result = {
			NUTRIENTS: 0,
			MINERALS: 0,
			ENERGY: 0,
		};

		const f_add_tile = (tile) => {
			const r = tile.get_resources();
			result.NUTRIENTS = result.NUTRIENTS + r.NUTRIENTS;
			result.MINERALS = result.MINERALS + r.MINERALS;
			result.ENERGY = result.ENERGY + r.ENERGY;
		};

		f_add_tile(e.base.get_tile());
		for (tile of e.base.get_worked_tiles()) {
			f_add_tile(tile);
		}

		return result;
	});

	bm.on('get_base_consumption', (e) => {
		let result = {
			NUTRIENTS: e.base.get_size() * 2, // 2 nutrients per pop
			MINERALS: 0,
			ENERGY: 0,
		};

		// TODO: supported units

		return result;
	});

	bm.on('get_base_workable_tiles', (e) => {
		let result = [];
		const t_center = e.base.get_tile();
		let added_tiles = {};
		const f_add = (tile) => {
			const key = #to_string(tile.x) + '_' + #to_string(tile.y);
			if (tile != t_center && !#is_defined(added_tiles[key])) {
				added_tiles[key] = true;
				result :+tile;
			}
			return tile;
		};
		const t_n = f_add(t_center.get_N());
		const t_ne = f_add(t_center.get_NE());
		const t_e = f_add(t_center.get_E());
		const t_se = f_add(t_center.get_SE());
		const t_s = f_add(t_center.get_S());
		const t_sw = f_add(t_center.get_SW());
		const t_w = f_add(t_center.get_W());
		const t_nw = f_add(t_center.get_NW());
		const t_n_nw = f_add(t_n.get_NW());
		const t_n_ne = f_add(t_n.get_NE());
		const t_ne_ne = f_add(t_ne.get_NE());
		const t_e_ne = f_add(t_e.get_NE());
		const t_e_se = f_add(t_e.get_SE());
		const t_se_se = f_add(t_se.get_SE());
		const t_s_se = f_add(t_s.get_SE());
		const t_s_sw = f_add(t_s.get_SW());
		const t_sw_sw = f_add(t_sw.get_SW());
		const t_w_sw = f_add(t_w.get_SW());
		const t_w_nw = f_add(t_w.get_NW());
		const t_nw_nw = f_add(t_nw.get_NW());
		return result;
	});

	pops.define(game);
	facilities.define(game);

	game.on('start', (e) => {

		calculate_growth_base(game);

		const bm = game.get_bm();

		// set bases-related globals
		// TODO: prettier way to do this? needs to be callable from events
		game.set('f_base_get_pending_growth', get_pending_growth);
		game.set('f_base_get_energy_allocation', get_energy_allocation);
		game.set('f_base_reset_nutrients', reset_nutrients);
		game.set('f_base_pop_work_tile', pop_work_tile);
		game.set('f_base_pop_unwork_tile', pop_unwork);
		game.set('f_base_find_best_or_worst_tiles', find_best_or_worst_tiles);
		game.set('f_base_get_production_cost', (production) => {
			return production.cost * get_production_cost_percent(game) / 100;
		});

		// new turn, process all bases
		game.on('turn', (e) => {

			for (player of game.get_players()) {
				let total_energy = 0;

				for (base of player.get_bases()) {

					process_growth(game, base);

					total_energy += get_energy_allocation(base).economy.value;

					if (e.year > 2101) { // no production on first turn
						process_production(game, base, (energy) => {
							// stockpile energy
							total_energy += energy;
						});
					} else {
						reset_minerals(game, base); // initialize
					}
				}

				game.event('add_player_value', {
					player: player,
					key: 'ENERGY',
					value: total_energy,
				});

			}

		});

	});
};
