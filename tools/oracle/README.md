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

## Where the game is

The tools need an installation with the Alien Crossfire expansion. On the owner's machine the GOG install is at
`C:\Program Files\GOG Galaxy\Games\Sid Meier's Alpha Centauri Planetary Pack`, which is
`/mnt/c/Program Files/GOG Galaxy/Games/Sid Meier's Alpha Centauri Planetary Pack` from WSL. `terran.exe` is the
base game and `terranx.exe` the expansion binary that was analysed; both read the data files in the root.

## Rule coverage

```sh
python3 tools/oracle/trace_rules.py --smac-dir /path/to/smac --markdown tools/oracle/rule-coverage.md
```

For every named entry of the rule tables it reports whether GLSMAC's game scripts or C++ sources mention it on a
non-comment line, only in comments, or not at all. A mention is not an implementation (a name can appear in a
description string or a UI caption), so the report narrows down what has to be checked by hand; the table in
pull request #11 lists what is really implemented.

## Oracle-derived tests

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug && make -C build
./build/bin/GLSMAC --gse-tests --gse-tests-script ./GLSMAC_data/tests/oracle_rules.gls.js --quiet
```

Each check cites the file the expectation comes from. Rules where GLSMAC currently differs are listed in
`known_deviations` in that file, each with its issue. The test fails when an unlisted rule differs, and also when
a listed rule starts to match, so the entry gets removed.

## Running the two games side by side

GLSMAC loads its scripts from `./GLSMAC_data` when that directory exists, before the embedded copy. A build of
`main` can therefore run another branch's scripts: `GLSMAC --datapath <branch>/GLSMAC_data ...`.

From WSL, Mesa may hand GLSMAC a software renderer (`llvmpipe`); `GALLIUM_DRIVER=d3d12` selects the GPU instead.
A debug build prints the `GL Renderer` it got at start.

The original runs under Wine from a *copy* of the installation, and only inside a Wine virtual desktop; in a plain
prefix its window is never shown:

```sh
WINEPREFIX=/path/to/scratch-prefix wine64 explorer /desktop=Oracle,1024x768 terran.exe
```

Wine uses its own `ddraw` and ignores the DDrawCompat `ddraw.dll` that GOG ships.

Both games were driven by mouse clicks at a window size of 1024x768. Window-relative positions that worked:

| Action | Original | GLSMAC |
|---|---|---|
| Quick Start on the main menu | 836, 362 | |
| Base in the bottom bar, opens the base screen | 178, 725 | 288, 733 |
| Current production, opens the production picker | | 70, 620 |
| Production picker, Cancel | | 658, 503 |
| Base screen, OK (closes it) | | 617, 504 |
| Planetfall message, OK | 706, 738 | |
| Name for the first base, OK | 511, 344 | |
| Turn Complete, then "Yes, end the turn." | | 900, 585 then 511, 325 |
| Exit Game on the main menu | | 824, 730 |

In the original, the `c` key centers the view on a base. GLSMAC needs 15 to 25 seconds before its main menu is
drawn on a software renderer; clicks that arrive earlier hit nothing.

## Binary analysis

`terranx-facility-cost.md` was produced with [REA](https://github.com/morluto/rea) 7.0.0 and Ghidra 12.2, on a
copy of the executable. It names every function by its address and gives the commands that lead to each, so the
analysis can be repeated. Static analysis only: the executable is not run by that workflow.

How REA was run, on Linux under WSL:

- Its source build insists on the Node version named in its `.nvmrc`. `npm ci && npm run build:cached`, then
  `node scripts/rea.mjs`, works. `rea setup` was not used: it rewrites the agent configuration.
- It needs Ghidra 12.2 or newer and a matching JDK (`GHIDRA_INSTALL_DIR`, `JAVA_HOME`).
- With `REA_GHIDRA_CHECKPOINT_DIR` set, the first call analyses the binary (about 90 seconds for `terranx.exe`)
  and later calls restore that analysis (about 6 seconds).
- `--detail` is only for the JavaScript lane. A function too large to return is saved whole with
  `--evidence_output FILE`.
- Section names of the data files are stored without the leading `#`: search for `FACILITIES`, not `#FACILITIES`.
- The decompiler shows clamp calls with one argument although three are pushed. The order in which a table's rows
  are read and the constants they are stored in is reliable; such argument lists are not.

REA describes its Ghidra support on Windows as experimental and read-only. That was not tried.

Upstream's README states that GLSMAC "does not disassemble original SMAC binaries". Results obtained this way
belong in this fork and should not be contributed upstream as derived code.
