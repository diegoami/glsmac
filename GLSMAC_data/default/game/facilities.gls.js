const def = (game, id, name, description, intent, hint, cost, pcx) => {
	game.event('define_base_facility', {
		id: id,
		def: {
			name: name,
			description: description,
			intent: intent,
			hint: hint,
			cost: cost,
			render: {
				type: 'sprite',
				file: 'facs/' + pcx,
				x: 0,
				y: 0,
				w: 215,
				h: 215,
			},
		},
	});
};

// Costs are the ones of a standard planet or larger. Bases scale them by planet size, see
// get_production_cost_percent() in bases.gls.js.

const result = {
	define: (game) => {

		def(game, 'HEADQUARTERS',
			'Headquarters',
			'Administrative center of your colony. +1 ENERGY. No inefficiency. Enemy probe teams may not attempt mind control here.',
			'build',
			'Efficiency',
			50, // the original's #FACILITIES lists 5, in minerals divided by 10
			'fac001.pcx'
		);

		def(game, 'RECYCLING_TANKS',
			'Recycling Tanks',
			'Increases NUTRIENT, MINERALS and ENERGY output of base square.',
			'explore',
			'Bonus Resources',
			40,
			'fac003.pcx'
		);

	},
};

return result;
