// Alien Crossfire, Gaia's Landing on a Standard planet. The oracle's picker
// showed 17 turns from Formers with 14 stored minerals and 2 net per turn.
// The accepted Recycling Tanks build showed 14 turns and 12 stored minerals.
const retool = #include('../default/game/event/set_base_production');
const picker = #include('../default/ui/parts/game/popup/base_screen/production_selection');

const tanks = { id: 'RECYCLING_TANKS', type: 'facility', cost: 40, intent: 'build', texture: 'placeholder' };
const formers = { id: 'FORMERS', type: 'unit', cost: 20, intent: 'build', texture: 'placeholder' };
const scout = { id: 'SCOUT', type: 'unit', cost: 10, intent: 'build', texture: 'placeholder' };
const owner = { id: 1 };
const choices = [tanks, formers, scout];
const values = { accumulated_minerals: 14 };
let current = formers;
let year = 2105;
const game = {
	get_year: () => { return year; },
	get: (key) => { return (choice) => { return choice.cost; }; },
};
const base = {
	get: (key) => { return values[key]; },
	set: (key, value) => { values[key] = value; },
	unset: (key) => { values[key] = undefined; },
	get_owner: () => { return owner; },
	get_production: () => { return current; },
	get_production_choices: () => { return choices; },
	has_facility: (id) => { return false; },
	set_production: (id) => {
		for (choice of choices) {
			if (choice.id == id) {
				current = choice;
				return;
			}
		}
	},
};

let labels = [];
const panel = {
	text: (data) => {
		if (data.class == 'base-screen-production-eta') {
			labels :+ data.text;
		}
	},
	surface: (data) => {},
	on: (name, handler) => {},
};
picker.area = { clear: () => { labels = []; }, panel: (data) => { return panel; } };
picker.p = { game: game, INTENT_COLORS: { build: 'white' } };
const tanks_eta = (per_turn) => {
	picker.set({ base: base, minerals_per_turn: per_turn });
	return labels[0];
};
const switch_to = (id) => {
	const event = { caller: 1, data: { base: base, id: id }, game: game };
	test.assert(!#is_defined(retool.validate(event)), 'switch should validate');
	event.applied = retool.apply(event);
	return event;
};

test.assert(tanks_eta(2) == '17 turns', 'oracle picker with 14 minerals carried from Formers');
test.assert(current.id == formers.id && values.accumulated_minerals == 14, 'opening the picker changes no production state');
const accepted = switch_to(tanks.id);
test.assert(current.id == tanks.id && values.accumulated_minerals == 12, 'accepting Recycling Tanks loses two minerals');
test.assert(tanks_eta(2) == '14 turns', 'the accepted build uses the actual stored minerals');
const retry = switch_to(tanks.id);
retool.rollback(retry);
test.assert(values.accumulated_minerals == 12, 'repeating an accepted choice does not charge the penalty twice');

const reverted = switch_to(formers.id);
test.assert(values.accumulated_minerals == 14, 'returning to the original build in the same year restores the minerals');
retool.rollback(reverted);
test.assert(current.id == tanks.id && values.accumulated_minerals == 12, 'rolling back the return restores the retooled state');
retool.rollback(accepted);
test.assert(current.id == formers.id && values.accumulated_minerals == 14, 'rollback restores the old build and stockpile');
test.assert(!#is_defined(values.production_retooling), 'rollback restores the initially absent retool record');

const same_category = switch_to(scout.id);
test.assert(values.accumulated_minerals == 14, 'switching within the unit category costs nothing');
retool.rollback(same_category);
switch_to(tanks.id);
year++;
values.accumulated_minerals = 15;
switch_to(formers.id);
test.assert(values.accumulated_minerals == 12, 'a later turn uses a new baseline and rounds a 2.5-mineral penalty up');

values.accumulated_minerals = 0;
year++;
test.assert(tanks_eta(2) == '20 turns', 'fresh Standard-planet build at two minerals per turn');
test.assert(tanks_eta(4) == '10 turns', 'fresh Standard-planet build at four minerals per turn');
test.assert(tanks_eta(0) == 'No Minerals', 'no ETA with a positive cost remaining and zero net minerals');
test.assert(#is_defined(retool.validate({ caller: 1, data: { base: base, id: 'UNKNOWN' } })), 'an unknown choice is rejected before changing the stockpile');
