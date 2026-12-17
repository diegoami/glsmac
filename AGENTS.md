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

The `*-win-clang` presets name no generator (add `-G Ninja`) and need an LLVM that this tree still
builds with: 20.x, against the MSVC 14.44 STL of VS 2022. From LLVM 21 on, `_m_prefetch` is a
builtin, which makes SDL 2.32.10's own `_m_prefetch` (`SDL_endian.h`) an error in C++; the 14.52 STL
of VS 2026 rejects clang older than 22. Where both Visual Studio versions are installed, clang takes
the STL of the newer one, so configure from the developer environment of VS 2022 (its
`Common7\Tools\VsDevCmd.bat`), which puts the 14.44 one first.

## Playing the game

`tools/oracle/README.md` (section "On Windows") says how to start a game with `--quickstart`, what the log looks
like when the start works, and how input and window captures behave when the game is driven from a script. Read it
before automating the game: mouse clicks posted to the window do not reliably reach the in-game UI.

A new game gives the player one base and one unit, a Mind Worms cluster a dozen pixels wide on the base tile
(`--quickstart-faction PIRATES` gives a Sea Lurk instead). There are no scout patrols, colony pods or way to found
a base yet.

## Testing

The test loop above exits with a non-zero status when a test fails or no test script was
selected. On Windows the binary is `out\build\x64-debug-win-clang\bin\GLSMAC.exe`, with the
same arguments. It has the GUI subsystem: called directly, the shell goes on after a few
milliseconds with no `$LASTEXITCODE` while the tests are still running. Start it with
`Start-Process -PassThru -Wait` and read its `ExitCode`. A failed assertion in a Debug build
opens a modal box that blocks a scripted run until it is dismissed.

## The original game as oracle

`tools/oracle/` holds tests and tools that check GLSMAC against the original game's data files
and binary. `tools/oracle/README.md` says what is there, how to run it, and how the two games
were run side by side.
