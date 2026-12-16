# Oracle tooling

Tools and notes for checking GLSMAC against the original game. "Oracle" here means a Sid Meier's Alpha Centauri
installation with the Alien Crossfire expansion: the game GLSMAC re-implements.

Nothing in this directory contains game assets or code from the original game. The files hold names, numbers and
rule statements taken from the installation's text files, and addresses in its executable, so that GLSMAC's
behaviour can be compared with it. Running the tools needs an installation of the game you own.

## What is here

| File | What it is |
|---|---|
| `trace_rules.py` | Maps every entry of the original's rule tables (`alphax.txt`) onto GLSMAC's sources |
| `rule-coverage.md` | Output of `trace_rules.py` |
| `terranx-facility-cost.md` | How the original computes production costs, from static analysis of `terranx.exe` |

The tests that follow from this live in `GLSMAC_data/tests/oracle_rules.gls.js`.

## Rule coverage

```sh
python3 tools/oracle/trace_rules.py --smac-dir /path/to/smac --markdown tools/oracle/rule-coverage.md
```

For every named entry of the rule tables it reports whether GLSMAC's game scripts or C++ sources mention it on a
non-comment line, only in comments, or not at all. A mention is not an implementation (a name can appear in a
description string or a UI caption), so the report narrows down what has to be checked by hand; the table in the
pull request that added it lists what is really implemented.

## Oracle-derived tests

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug && make -C build
./build/bin/GLSMAC --gse-tests --gse-tests-script ./GLSMAC_data/tests/oracle_rules.gls.js --quiet
```

Each check cites the file the expectation comes from. Rules where GLSMAC currently differs are listed in
`known_deviations` in that file, each with its issue. The test fails when an unlisted rule differs, and also when
a listed rule starts to match, so the entry gets removed.

## Binary analysis

`terranx-facility-cost.md` was produced with [REA](https://github.com/morluto/rea) 7.0.0 and Ghidra 12.2, on a
copy of the executable. It names every function by its address and gives the commands that lead to each, so the
analysis can be repeated. Static analysis only: the executable is not run by that workflow.

Upstream's README states that GLSMAC "does not disassemble original SMAC binaries". Results obtained this way
belong in this fork and should not be contributed upstream as derived code.
