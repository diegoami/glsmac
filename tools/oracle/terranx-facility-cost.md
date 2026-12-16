# How the original computes production costs (terranx.exe)

Question: GLSMAC defines Headquarters at cost 40 and Recycling Tanks at 32, while `alphax.txt` says
`Cost = Construction cost in minerals (x Minerals multiplier in RULES)` with a multiplier of 10, i.e.
50 and 40. Which is right?

**Answer: both, for different map sizes.** The original multiplies every production cost by a factor that
depends on the selected map size: x0.8 on a Tiny planet, x0.9 on a Small planet, x1.0 on Standard,
Large and Huge. GLSMAC's constants were the Tiny-planet prices, applied at every map size.

## Target and method

- `terranx.exe` from the GOG "Sid Meier's Alpha Centauri Planetary Pack", SHA-256
  `01901cbf7196b0c5d0df9540a029520f5df8fd9a6b343deef8b5663872805fcf`
  (PE32, i386, linker 6.0, built 1999-12-20, 10,134 procedures).
- Static analysis only, on a copy. [REA](https://github.com/morluto/rea) 7.0.0 with Ghidra 12.2:

  ```sh
  rea analyze  terranx.exe --provider ghidra --json
  rea search   terranx.exe FACILITIES --json          # 0x68f414
  rea xrefs    terranx.exe 0x68f414 --json            # 0x587b69, inside FUN_005873c0
  rea decompile terranx.exe 0x4e4430 --json           # the cost multiplier
  ```

- Every statement below comes from reading decompiler output, not from running the game. The pseudocode
  is Ghidra's, not original source. Function names are Ghidra's (`FUN_<entry address>`).

## Evidence trail

| Address | What it is | How it was found |
|---|---|---|
| `0x68f414` | string `FACILITIES` (the section name is stored without `#`) | string search |
| `FUN_005873c0` | data-file loader | only reference to that string (`0x587b69`) |
| `0x9a4b98` | facility table: 133 records x 48 bytes | written by the loader |
| `FUN_00585170` | `#RULES` loader: one read per row, stored in row order | writer of `DAT_00949750` |
| `FUN_004e4430` | cost multiplier `FUN_004e4430(player, kind, -1)` | called from the production list |
| `FUN_00492fa0` | production list: turns to complete | references the cost field |
| `FUN_005c1850` | unit/project item cost | called from the same place |
| `FUN_0058ced0` | game setup, stores the chosen map size in `DAT_0094a2a0` | writer of `DAT_0094a2a0` |
| `0x689378` | read-only ints `{13, 12, 11, 10, 8, 7}` | read by the multiplier, 6 entries = 6 difficulty levels |

## 1. The facility table (`FUN_005873c0`)

```c
FUN_005fd550(PTR_s_ALPHAX_00691afc, s_FACILITIES_0068f414);      // open the #FACILITIES section
puVar12 = &DAT_009a4ba4;
do {
  FUN_005fd570();                                   // next row
  puVar12[-3] = FUN_005fd6d0();                     // +0x00  name
  *puVar12     = FUN_005fd740();                    // +0x0c  cost      <- the number from the file
  puVar12[1]   = FUN_005fd740();                    // +0x10  maintenance
  puVar12[2]   = FUN_00584d60(FUN_005fd670());      // +0x14  prerequisite tech
  ...
  puVar12[3]   = 0xfffffffe;
  if (0x9a5893 < (int)puVar12) {                    // five extra "ai-*" columns, from record 69 on only
    puVar12[4] = FUN_005fd740(); puVar12[8] = FUN_005fd740(); ...
  }
  puVar12 = puVar12 + 0xc;                          // 48 bytes per record
} while ((int)puVar12 < 0x9a6494);                  // 133 records
```

The cost is stored as the file's number (Recycling Tanks: 4). Nothing is multiplied here.

Side result: the extra columns start at record 69, which confirms the layout of `#FACILITIES`:
64 facility slots (41 used), 4 orbital entries, Stockpile Energy, then the 37 numbered secret projects.

## 2. The rules constants (`FUN_00585170`)

`#RULES` is read row by row; row *k* lands in `DAT_00949734 + 4*(k-1)` (through a three-argument clamp
whose extra pushes the decompiler does not show). Cross-check: row 2, "Nutrient intake requirement for
citizens = 2", is the constant `FUN_004e9b70` multiplies the base size by to get nutrients consumed.

| Row | File value | Constant | Used for |
|---|---|---|---|
| 7 | 10 (`Minerals cost multiplier`) | `DAT_00949750` | units |
| 8 | 100 (`Technology discovery rate`) | `DAT_00949754` | everything else, i.e. facilities and projects |
| 43 | retool penalty % | `DAT_0094982c` | switching production category |
| 45 | 10 (`Retool exemption`) | `DAT_00949830` | switching production category |

## 3. The cost multiplier (`FUN_004e4430(player, kind, -1)`)

Condensed, in the original's order:

```c
if (player is not human)                             // DAT_009a64e8 bit per player; see below
    base = {13, 12, 11, 10, 8, 7}[difficulty] - adjustments;    // table at 0x689378, tenths
else
    base = 10;
rules = (kind == 0) ? DAT_00949750 : DAT_00949754;   // units: 10, facilities: 100
if (rules != 10) base = base * rules / 10;

switch (DAT_0094a2a0) {                              // the selected map size
  case 1:  base = base * 9;  break;                  // Small planet   x0.9
  case 0:  base = base * 8;  break;                  // Tiny planet    x0.8
  default:                   break;                  // Standard, Large, Huge: x1.0
}
base = base / 10;

if (kind == 0) {                                     // units: -10% per step of Industry
    industry = clamp(player_industry + bonuses, -2, 5);
    return ((10 - industry) * base + 9) / 10;
}
switch (player_field_0x0c) {                         // facilities: a per-player factor, 1.0 at 0
  case 0:  return base;
  case 1:  return (base * 9 + 9) / 10;
  case 2:  return (base * 4 + 4) / 5;
  case 3:  return (base * 7 + 9) / 10;
  case 4:  return (base * 3 + 4) / 5;
  case -1: return (base * 11 + 9) / 10;
  case -2: return (base * 6 + 4) / 5;
  case -3 .. -7: return (base * 13 + 9) / 10;
  default: return (base + 1) / 2;
}
```

`DAT_0094a2a0` is the map size: `FUN_0058ced0` opens `#WORLDSIZE`, lets the player choose among its five
rows (or picks `rand() % 5`), stores the index, and uses it right away to index the row/column arrays.
With the section missing it defaults to 2, Standard.

`DAT_009a64e8` marks human players. `FUN_00483f90` plays a technology voice line only when the
researching player's bit is set there, so the difficulty table `{13, 12, 11, 10, 8, 7}` is the AI's
handicap (x1.3 on Citizen down to x0.7 on Transcend) and humans pay x1.0.

## 4. Putting it together (`FUN_00492fa0`, `FUN_005c1850`)

Amounts are kept in tenths of a mineral. For a facility:

```c
cost   = FUN_004e4430(player, 1, -1) * facility.cost;
if (category != category_of_item_being_replaced && retool_strictness >= 2)
    cost = cost - carried_over_minerals / 2;           // changing category halves the carried-over minerals
else
    cost = cost - carried_over_minerals;
turns  = (minerals_per_turn - 1 + cost) / minerals_per_turn;   // ceil
```

For units the list calls the same multiplier with `kind = 0`, and `FUN_005c1850` takes the cost from the
unit item table (a byte per item, written by the `#UNITS` loader `FUN_00587240`; 0 means "autocalculate").
It also applies x0.75 for facilities when the player has a certain flag (bit 0x23), and adds a race
penalty to secret projects that another faction has already started.

## Result

| | Tiny | Small | Standard / Large / Huge |
|---|---|---|---|
| Headquarters (table cost 5) | 40 | 45 | 50 |
| Recycling Tanks (table cost 4) | 32 | 36 | 40 |

GLSMAC used to store the Tiny-planet prices (40 and 32) as fixed facility costs. It now stores the x10 prices
in `GLSMAC_data/default/game/facilities.gls.js` and scales them by planet size where they are used, in
`GLSMAC_data/default/game/bases.gls.js`. That fixed #8.

## What was not established

- The meaning of the per-player field at `+0x0c` used by the facilities branch. Its values follow the
  shape of a difficulty handicap (`difficulty - 3`), and the game initialisation only tests it for
  `>= 0`, but no writer was located. A human player's value is assumed to be 0; that was not observed.
- What exactly is subtracted from the AI's base (`- (FUN_00539c00(...) != 0) - (scenario && flag)`).
- None of this was checked against a running game: at game start no facility is buildable, so the
  production list only showed units (Scout Patrol 10 minerals, Colony Pod 30, both consistent with x1.0
  on a Standard map).
