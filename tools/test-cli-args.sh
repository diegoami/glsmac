#!/bin/sh
# Checks how the command line is parsed (src/util/ConfigManager.cpp), which the GSE test suite cannot reach.
# Needs a Debug or FastDebug build. Run from the repository root:  tools/test-cli-args.sh [path/to/GLSMAC]
#
# Regression test for #28: with --key=value the value is in the same argument, so the next argument must still be
# parsed as an option. It used to be skipped, so an unknown option after it went unnoticed.

GLSMAC="${1:-./build/bin/GLSMAC}"
SCRIPT=GLSMAC_data/tests/empty.gls.js
failed=0

# expect_exit EXPECTED_STATUS DESCRIPTION ARGS...
expect_exit() {
	expected="$1"
	description="$2"
	shift 2
	"$GLSMAC" "$@" > /dev/null 2>&1
	actual=$?
	if [ "$actual" -eq "$expected" ]; then
		echo "ok:   $description"
	else
		echo "FAIL: $description (exit status $actual, expected $expected)"
		failed=1
	fi
}

expect_exit 0 "--key value, then a valid option"      --gse-tests --gse-tests-script "$SCRIPT" --quiet
expect_exit 0 "--key=value, then a valid option"      --gse-tests --gse-tests-script="$SCRIPT" --quiet
expect_exit 1 "--key value, then an unknown option"   --gse-tests --gse-tests-script "$SCRIPT" --no-such-option
expect_exit 1 "--key=value, then an unknown option"   --gse-tests --gse-tests-script="$SCRIPT" --no-such-option
expect_exit 1 "--key=value, then a stray argument"    --gse-tests --gse-tests-script="$SCRIPT" stray
expect_exit 1 "--key without its value"               --gse-tests --gse-tests-script

exit $failed
