// The gc thread collects once a second and is blocked while a script runs, so a script that runs for over a
// second makes the collection start the moment the script ends, concurrently with the teardown in ~GSE().
// With many included files that teardown used to clear the included contexts while the gc thread was walking
// them, which crashed in 29 of 30 runs (#21).
let mods = [];
mods :+ #include('./_gc_teardown/inc_00');
mods :+ #include('./_gc_teardown/inc_01');
mods :+ #include('./_gc_teardown/inc_02');
mods :+ #include('./_gc_teardown/inc_03');
mods :+ #include('./_gc_teardown/inc_04');
mods :+ #include('./_gc_teardown/inc_05');
mods :+ #include('./_gc_teardown/inc_06');
mods :+ #include('./_gc_teardown/inc_07');
mods :+ #include('./_gc_teardown/inc_08');
mods :+ #include('./_gc_teardown/inc_09');
mods :+ #include('./_gc_teardown/inc_10');
mods :+ #include('./_gc_teardown/inc_11');
mods :+ #include('./_gc_teardown/inc_12');
mods :+ #include('./_gc_teardown/inc_13');
mods :+ #include('./_gc_teardown/inc_14');
mods :+ #include('./_gc_teardown/inc_15');
mods :+ #include('./_gc_teardown/inc_16');
mods :+ #include('./_gc_teardown/inc_17');
mods :+ #include('./_gc_teardown/inc_18');
mods :+ #include('./_gc_teardown/inc_19');
mods :+ #include('./_gc_teardown/inc_20');
mods :+ #include('./_gc_teardown/inc_21');
mods :+ #include('./_gc_teardown/inc_22');
mods :+ #include('./_gc_teardown/inc_23');
mods :+ #include('./_gc_teardown/inc_24');
mods :+ #include('./_gc_teardown/inc_25');
mods :+ #include('./_gc_teardown/inc_26');
mods :+ #include('./_gc_teardown/inc_27');
mods :+ #include('./_gc_teardown/inc_28');
mods :+ #include('./_gc_teardown/inc_29');
mods :+ #include('./_gc_teardown/inc_30');
mods :+ #include('./_gc_teardown/inc_31');
mods :+ #include('./_gc_teardown/inc_32');
mods :+ #include('./_gc_teardown/inc_33');
mods :+ #include('./_gc_teardown/inc_34');
mods :+ #include('./_gc_teardown/inc_35');
mods :+ #include('./_gc_teardown/inc_36');
mods :+ #include('./_gc_teardown/inc_37');
mods :+ #include('./_gc_teardown/inc_38');
mods :+ #include('./_gc_teardown/inc_39');

let total = 0;
let i = 0;
while (i < #sizeof(mods)) {
	const values = mods[i].values;
	total += values[0]() + values[3]();
	i++;
}
test.assert(total == 1680, 'includes did not run, total is ' + #to_string(total));

// stay inside this accumulate until the gc thread has had its tick
let n = 0;
const t0 = test.get_current_time_nano();
while (test.get_current_time_nano() - t0 < 1100000000) {
	n++;
}
test.assert(n > 0, 'the loop did not run');
#print('done', n, #sizeof(mods));
