# First oracle backlog pass

Scope and case definitions are in the [verification plan](parity-plan.md). The reference is GOG Alien Crossfire, `terranx.exe` SHA-256 `01901cbf7196b0c5d0df9540a029520f5df8fd9a6b343deef8b5663872805fcf`, running in a Wine 10.0 desktop on WSL. The original fixture is a human Gaian game at Talent difficulty on the Standard 40×80 planet in `alphax.txt #WORLDSIZE`. GLSMAC uses the Windows Debug engine from `704e6775`, with the local allocation and base-screen changes loaded separately for the relevant runtime checks.

The original's autosave restored the reference game after native Windows and Wine debugger attempts faulted. The numeric production evidence below comes from the live original, with the production box, per-turn surplus, and retool confirmation checked independently. The [static facility-cost analysis](terranx-facility-cost.md) identifies the original's production-list routine and its separate carryover calculation. The game was out of scenario-editor mode when observations were made. Temporary copies, autosaves and captures of the original remain outside the repository.

## Production and carryover

All rows use Recycling Tanks on a Standard planet with Gaians at Industry 0. The source probe runs GLSMAC's production picker and its registered base-cost function. Its accepted-switch column follows the live `set_base_production` path to `Base::SetProduction`, which retains the stored minerals.

| Starting state | Original picker | Original after accepting | GLSMAC | Result |
|---|---:|---:|---|---|
| Zero stored, 2 net minerals/turn | 20 | 20 | 20 | Matched |
| Zero stored, 4 net minerals/turn | 10 | 10 | 10 | Matched |
| Already building Recycling Tanks, 15 stored, 2 net/turn | 13 | 13 on the active build | 13 | Matched |
| Formers, 14 stored after the turn advanced, 2 net/turn | 17 | 14 after losing 2 stored minerals | 13 in the picker, 14 minerals retained on switching | Different |
| Stockpile Energy, 12 stored, 4 net/turn | 9 | Unverified for this switch | 7 in the picker | Different |
| Before Biogenetics | Unavailable | Becomes available after Biogenetics | Available immediately | Different |

Two four-mineral turns completed Formers and left an empty production box. The first fresh estimate used that state. Removing the temporary mineral bonus gave the fresh two-mineral result with the box still empty. A separate same-turn trial previewed Recycling Tanks in 14 turns after switching to Formers, then restored the earlier 15 minerals and 13-turn build when Recycling Tanks was selected again before ending the turn. This restoration is distinct from the unit-to-facility retooling on the following turn. Project carryover is still unverified in a matched live case and GLSMAC lacks the project production choices needed for the comparison.

## Allocation, Efficiency, and Stockpile Energy

| Case | Original | GLSMAC | Result |
|---|---|---|---|
| Two raw energy at 70/10/20 | 1 Economy, 1 Labs, 0 Psych | Same through Mission Year 2103 in a seeded run | Matched |
| Three raw energy at 50/50/0 | 1 Economy, 2 Labs, 0 Psych | Same | Matched, including the exact half |
| Three raw energy at 100/0/0 and 0/0/100 | 3/0/0 and 0/0/3 before bonuses | Same | Matched |
| Zero raw energy | No live equivalent was set up | Source probe returned 0/0/0 | Original runtime unverified |
| Start at 10/90/0, lock Labs, click Psych + twice | First click gives 0/90/10, second leaves it there | Allocation controls have no lock | Different |
| 70/30/0 at Efficiency +2 and then +4 | +2 shows 8% Economy and 16% Labs losses. Democratic adds two Efficiency and removes the penalties at +4. The 50/50 control also shows no penalty. | The source probe at both ratings gives the same allocation. Base processing does not apply the Efficiency penalty. | Different at +2. The original penalty was observed in the Social Engineering preview. |
| All Economy, three raw energy and two net minerals, +2 and +4 Efficiency | At +2, reserves rose 52 → 55. After paying 16 credits to switch to Democratic, the +4 case rose 39 → 43 on the following turn. | Turn handler adds 4 at either rating. | Different at +2 and matched at +4. |
| Balanced, two raw energy and four net minerals | 1 Economy plus 2 stockpile credits. Reserves rose 14 → 17. | Same +3 reserves in the turn handler. Displayed stockpile bonus is 0. | Accounting matched. Display differs. |
| Balanced, three raw energy and three net minerals | Reserves rose 43 → 46 in the controlled turn, including 2 stockpile credits. | Turn handler adds 2 total, including 1 stockpile credit. | Different |

The original's balanced and extreme-allocation cases use the same base after Recycling Tanks increased its reported raw energy from two to three. The public [Thinker energy routine](https://github.com/induktio/thinker/blob/master/src/base.cpp#L2205-L2224) and [stockpile routine](https://github.com/induktio/thinker/blob/master/src/base.cpp#L4164-L4177) corroborate the modifier and rounding paths. The original's active reserve delta with a large imbalanced allocation and otherwise matched inputs remains unverified.

## Movement and badges

| Case | Original | GLSMAC | Result |
|---|---|---|---|
| Native land unit with 1 move enters ordinary land | All movement consumed | 0/3 left through the move handler | Matched |
| Native land unit with 1 move enters land Xenofungus | 2/3 left on the tile at (7,43) | 2/3 left in the move handler and 0.67 in the live game | Matched |
| Attempted coastal water step | Unit at (7,43) remained there with 2/3 moves | Unit handler rejects a land unit's water destination | Matched for the refusal tested |
| Connected road tiles | `alphax.txt #RULES` gives a road rate of 3 | Handler consumes the whole move on a road-only edge | Different by the declared rule. Matched live road fixture still unverified. |
| Adjacent river tiles | Original tutorial describes faster movement along rivers. [Thinker's reconstruction](https://github.com/induktio/thinker/blob/master/src/map.cpp#L1189-L1194) requires a diagonal step in addition to two river tiles. | Current handler checks only that both tiles have rivers. | Directional discrepancy indicated by source. Live distinction between river edges remains unverified. |
| Separate a stack of two Mind Worms | One sprite and one badge per occupied tile in the captured animation phase | The isolated two-unit fixture split onto two tiles with one badge each | Matched in the captured cases. No stale third badge observed. |
| Refresh movement | The selected original unit with exhausted moves had one point the next year | Unit-turn handler restores the unit's normal allowance. The stacked run advanced to turn 2. | Matched |

## Base yields, growth, and controls

- **Yield accounting matched.** The original Headquarters plus one worked tile showed 4 nutrients, 2 minerals and 2 energy. The GLSMAC intake handler gives the same totals for the same constituent yields. The original Recycling Tanks increased all three base-tile yields by one, consistent with the existing oracle GSE assertions.
- **Initial growth differs.** At size one on Standard with two net nutrients, the original's empty food box showed 10 turns. The live original grew from size one to two when the final food was added. The GLSMAC turn probe sends no growth event at 20 stored food and grows at 30.
- **Starvation loses one citizen in both paths.** The original fell from size two to one in Mission Year 2115 after its food reserve emptied under a one-nutrient deficit. The GLSMAC turn handler emits `remove_base_pop` when the accumulated reserve would go negative. Turn-by-turn food-box carryover after starvation in GLSMAC remains unverified.
- **Faction fungus rules are missing from the GLSMAC path.** `gaians.txt` declares a one-nutrient faction bonus and starting Centauri Ecology. The current GSE terrain handler returned 1/0/0 for both the Gaian and Hive fixtures. A live, same-tech two-faction terrain comparison remains unverified.
- **Layout and selection matched the expected interaction.** At 1024×768 and 1280×900 logical size with 1.5× Windows scaling, the base entry opened the base, the fixed popup cleared the lower bar, and the unit entry selected the unit. The 1280×900 run also passed with a 1:1 client on the same display through a per-process DPI compatibility setting. The monitor remained at 150% scaling. The unpatched 1024×768 run captured the overlap during sliding. A monitor configured at 100% scaling remains unverified.

## Feature prerequisites and follow-up

| Subsystem | Working scope in the fork | Missing inputs for broader parity |
|---|---|---|
| Base production | Headquarters, Recycling Tanks, Stockpile Energy and native-unit choices | Technology gating, retool preview and acceptance, project production and ordinary-unit support |
| Economy | Allocation, raw rounding, reserves and Stockpile Energy | Social models and Efficiency penalties, allocation locks, odd stockpile accounting and the bonus display |
| Units and terrain | Native movement, movement refresh, selection and badges | Connected river and road rules, ordinary-unit logistics and full combat rules. Starting rosters and the C++ unit-model expansion remain #25. |
| Growth and resources | Tile income, basic base growth and starvation | Original growth thresholds, persistent food-box accounting, terrain improvements, faction and technology yield effects |
| Wider game | Map generation, single-player fixture, turns and the existing multiplayer interface | Broader research, AI, diplomacy and victory systems remain roadmap work. See the [roadmap](../../README.md#roadmap) and [table inventory](rule-coverage.md). |

The Windows Debug full GSE suite and the local characterization script both completed successfully. A characterization pass means the probes ran to completion. The individual comparisons above record whether the results matched. Local evidence is under `out/windows-verification`, including `oracle-backlog-cases.stdout`, the production/layout probe scripts, and GLSMAC captures. Original screenshots and autosaves remain in temporary storage.
