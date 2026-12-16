// A repeating timer must stop when the timer that stops it is due at the same time. Both then run in one
// batch, the repeater first, and it must not be restarted after the stopper ran.
// It also stops by itself, so a missed stop fails the assert below instead of never ending the run.
let ticks = 0;

const spawn_stopper = () => {
	// due at the same time as the repeater's next tick
	#async(60, () => {
		repeater.stop();
	});
};

const repeater = #async(60, () => {
	ticks++;
	if (ticks == 2) {
		spawn_stopper();
	}
	return ticks < 50;
});

#async(600, () => {
	// 2 or 3 when the stop works, about 10 when it does not
	#print('repeater ticks: ' + #to_string(ticks));
	test.assert(ticks < 6, 'repeating timer was not stopped by a timer due at the same time, ticks: ' + #to_string(ticks));
});
