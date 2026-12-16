# CLAUDE.md

## `.gls.js` is not JavaScript

Files matching `*.gls.js` (mostly under `GLSMAC_data/default/`) are GSE
(GLSMAC's embedded script language) — JS-*shaped* syntax, JS-incompatible
semantics. Do not pattern-match JS habits onto them.

Before editing or generating `.gls.js`, read `tools/js-vs-glsjs-cheatsheet.md`
for the mental-model diff. Grammar source of truth: `src/gse/parser/JS.h`.

Test loop: `./build/bin/GLSMAC --gse-tests --gse-tests-script PATH.gls.js --quiet`
(no script arg = full suite).

## This is a fork

This is `diegoami/glsmac`, a fork of `afwbkbc/glsmac`, where GLSMAC is compared with the
original game. Branches, pull requests and issues belong to this fork; nothing is filed or
contributed upstream.

Pull requests are merged with merge commits. A pull request stacked on another one has to be
retargeted to `main` before the branch it is based on is deleted: GitHub closes it otherwise,
and it cannot be reopened until that branch exists again.

## Building

`--gse-tests` and the other debug flags exist only in Debug and FastDebug builds. The README
covers the build types. On Windows, the `build_windows` job of `.github/workflows/buildall.yml`
is the shortest known-good recipe: Ninja generator, `-DCMAKE_BUILD_TYPE=Portable64`.

## Testing

The test loop above exits with a non-zero status when a test fails or no test script was
selected.

## The original game as oracle

`tools/oracle/` holds tests and tools that check GLSMAC against the original game's data files
and binary. `tools/oracle/README.md` says what is there, how to run it, and how the two games
were run side by side.
