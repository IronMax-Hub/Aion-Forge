# Evolution

How life evolves inside each planet's world history (Worlds Up Close, Phase C2), and the record of every change to what can evolve.

The plan is `Worlds-Up-Close.md` as amended by `Worlds-Up-Close-Revision-1.md`; the revision takes precedence. The code lives in `frontend/src/simulation/evolution/`.

---

## The genome

A lineage is a population sharing one set of traits. It passes them on, with drift, to the lineages that split from it. The starting genome has six traits (`genome.ts`):

| Trait | Values | Read by |
|---|---|---|
| Energy source | chemical · light · consumer | energy intake |
| Absorption peak | 400–1,100 nm; carried by every lineage, read only while it uses light | light capture; vegetation colour |
| Body mass | 10⁻¹⁵ to 10⁵ kg, stored as log10 kg | maintenance, support and oxygen-yield costs; life stage |
| Habitat | deep water · shallow water · land | energy intake; UV and support costs; oxygen yield (dissolved in water) and a consumer's sight (v17); fire for a mind (v17) |
| Thermal optimum | 250–400 K | thermal-mismatch cost |
| Information processing | 0–1 | competition share; information cost; minds |

Energy source and habitat change only when a lineage splits. The other four drift at every step and are held inside their ranges.

A consumer's place in the food chain is not a trait. It follows from what it eats, and the engine records it.

---

## The environment

At every step of a planet's history, the engine meets the planet through one environment (`environment.ts`). It is read from the world history loop's snapshot of that step, so a brightening star, a freezing planet or a rising ozone layer change what life meets.

| Pressure | Rule |
|---|---|
| Light | L(t) / a² times each band's mean insolation, dimmed by the air: e^(−0.040 · pressure in bar), set so Venus's 92 bar passes ~2.5% (Earth 96%) |
| Star | Temperature at the step (the main-sequence value before a giant left it), spectral peak by Wien's law |
| Habitats | Land above the sea; shallow water = the sunlit top layer of open water; deep water = all liquid water, open or under ice |
| Temperatures | Land at the band temperature; water never below 271 K |
| UV | Steady: the star's blackbody share at 200–315 nm relative to the Sun's, times its flux. Flares: stars below 3,900 K on the main sequence, fading as e^(−t / lifetime), lifetime 0.8 Gyr (M0) to 8 Gyr (M7). Dimmed by the air, then × (1 − ozone) |
| Gravity, chemistry | Gravity, tectonic activity (chemical energy), CO₂, O₂, CH₄, ozone |
| Catastrophes | The loop's impacts, volcanic pulses and climate transitions for the step; the environment draws nothing |

Starting values to tune in C2.10: time-averaged flare UV at full activity, per unit of starlight, equal to the Sun's steady UV (`FLARE_UV_AT_FULL_ACTIVITY = 1`).

### Owner decisions (C2.2, 2026-09-27)

- **Water habitats are layers, not places.** The 642-cell grid cannot resolve continental shelves: half of all ocean planets have no water within even 1 km of the surface on it. Shallow water is therefore the sunlit top layer of all open water (where Earth's ocean plankton live) and deep water the dark water beneath, including under ice. A frozen world keeps life in its dark water.
- **Air dims light and UV by one rule**, calibrated on Venus.
- **UV is blackbody plus fading red-dwarf flares** (West et al. 2008 activity lifetimes).

---

## The engine

`engine.ts` steps a planet's lineages through one environment at a time. C2.3a built it on its own; the world history loop calls it from C2.3b.

**Unit.** Energy and biomass share one unit: 1 = Earth's present mean sunlight falling on the whole planet, per step. A lineage's biomass is the energy it captures net of its costs.

**A step:**

1. **Mutate.** Each lineage proposes a drifted genome and keeps it unless its potential biomass (what it could hold alone, less what predators able to eat it would take) falls by more than 1%. A lineage stands for a population: better variants spread, and nearly neutral ones can spread by drift.
2. **Score.** Per band, surplus = intake − costs, as fractions of the energy reaching the lineage.
   - intake = light match × oxygen yield × uptake
     - light match: the star's photons per watt at the absorption peak, relative to the best pigment under the Sun, 636 nm (light users only; rules v20). Only pigments at or below 750 nm make oxygen
     - oxygen yield: anaerobic is 1/18 of aerobic; the O₂ giving half the aerobic gain rises as (M / 10⁻⁹ kg)^⅓
     - uptake: need grows as M^¾ (Kleiber) but surface uptake as M^⅔, so a surface-limited body takes in (M / M_cell)^(−1/12); oxygen-powered transport lifts this limit in proportion to the aerobic share
   - costs = maintenance + information · info² + thermal · (ΔT / 10 K)², plus on land support · g · M^(7/12) and UV, plus in shallow water a tenth of that UV
3. **Compete.** Producers share their source's energy per band by weight surplus⁺ × (1 + 3 · info) (chemical users without the information bonus). Consumers draw 10% of the production of lineages one level down in their habitat that are no heavier than themselves, and what they take the prey loses (half of it per unit of the eaters' share). No surplus anywhere, or under 0.5% of the niche, and the lineage dies out.
4. **Speciate.** Rate 2 per Gyr, × (1 + 0.5 per empty neighbouring niche) × (1 + 2 × the share of the 32 lineage slots that are free). The child drifts three times as far and may switch energy source (15%), move to a neighbouring habitat (15%) or eat a level up or down (20%). The step's energy is then shared again with the children in it.
5. **Catastrophes.** The step's impact (15%), volcanic pulse (5%) and each climate transition (10%) kill each lineage with that chance × (1 + mass above 10⁻¹⁵ kg per 20 orders) × (1 + 0.5 per food-chain level).
6. **Cap.** Above 32 living lineages, the weakest in the most crowded niche dies out.

Firsts recorded: light user, consumer, multicellular (above 10⁻⁹ kg), land.

### Owner decisions (C2.3, 2026-09-27)

- **Two commits:** the engine on its own (C2.3a), then the loop wiring, chemistry feedback, origin roll and rules v7 (C2.3b).
- **Size benefit: eat smaller prey.** A consumer eats only lineages no heavier than itself, so large prey escape and predators gain by being large.
- **Oxygen and size: the O₂ a body needs rises with its linear size.**
- **Origin rate (C2.3b): anchored on Earth,** so an Earth-like world usually gets life within ~0.5 Gyr of its oceans forming, and the counts move wherever that leads.

### Engine choices made while building it (C2.3a)

The plan leaves the engine's quantitative model open. These choices were needed to make the owner's decisions work, and each is measured in `engine.test.ts`:

- **Prey lose what they are eaten.** Without it, growing out of predators' reach gains nothing and no size arms race starts.
- **Nearly neutral drift (1%) and larger body-mass steps (0.3 orders of magnitude per step).** With strict "never worse" acceptance, every small size increase costs a little yield and is rejected, so bodies never grow.
- **Oxygen lifts the surface limit on uptake.** The diffusion rule alone does not stop large bodies at zero O₂, where every body is equally anaerobic. With the Kleiber/surface rule (which follows from the plan's M^¾ maintenance), bodies stop near 10⁻⁶ kg without oxygen, and oxygen removes the limit.
- **Speciation rises with free room under the cap.** Without it, random deaths rarely empty whole niches, and survivors of a catastrophe did not split faster (0.24 → 0.22 per lineage per step); with it, 0.24 → 0.31.

Measured on hand-made Earth-like environments (12 seeds, 4 Gyr): without oxygen the heaviest lineage stays microbial (median below 10⁻⁹ kg); with Earth's oxygen, multicellular life appears in most runs by 2–4 Gyr and bodies reach up to ~100 kg over 10 Gyr.

## Life in the world history (C2.3b)

From rules v7 the world history loop (`worldHistory.ts`) carries life:

- **Origin.** Until life has begun, each step has a chance of it beginning: 4.6 per Gyr per unit of liquid-water area (a share of the planet), × emergence sensitivity. An Earth-like world (70% ocean) gets life within 0.5 Gyr of its oceans in about 4 cases out of 5 (owner decision: anchored on Earth). Life begins at most once; if it dies out, the planet keeps the dates.
- **Evolution.** Once begun, one engine step per loop step, in that step's environment.
- **Oxygen** (owner decision). Light users make it, 4 bar/Gyr per unit of light-user biomass × g; life respires it, 17 per Gyr per unit of total biomass × O₂. The two are solved exactly over each step, so O₂ relaxes towards 0.235 · g · (light-user share of biomass): about 0.21 bar on an Earth-like world. Early anoxic light users (biomass ~0.02) out-produce the crust and volcanic sinks, so oxidation follows them.
- **Methane.** Chemical-energy life makes it, 70 bar/Gyr per unit of biomass × g × the anaerobic share of a cell's metabolism, against the existing destruction (faster in O₂); solved exactly over each step. Anoxic vent life keeps ~10⁻³ bar; oxidised air far less.
- **The biosphere** reads whether a planet has life today, and since when, from the loop (R4; owner decision). Its other fields keep their seeded rolls until C2.5.

Found and fixed on the way: the existing methane destruction, stepped explicitly, multiplied methane by exactly zero every 0.1 Gyr step. It did not show while nothing made methane.

Measured (seed 100000, first 400 stars, before stats): life begins on ~58% of solid planets and lives today on ~45%. On Earth copies around the Sun, life begins at 0.6–1.1 Gyr, light users appear at 2.8–3.4 Gyr and the air oxidises at 3.0–3.5 Gyr, settling at 0.19–0.21 bar; some copies stay anoxic.

A world's life now changes its climate too: on a hot Earth at 0.46 AU, life's oxygen raises the pressure and so the boiling point enough to hold off the runaway greenhouse the lifeless planet suffers.

**Speed** (owner decision: accept the slower survey). With the engine running on every planet where life begins, a universe takes about 85 s to generate on this machine, against ~3 s before. The survey runs in the background worker with its progress bar.

## The biosphere summary (C2.5)

From rules v8 the biosphere (`biosphere.ts`) is read from the lineages and draws nothing. At the end of each world history, `evolution/phylogeny.ts` reduces the evolution state to a summary kept on `Planet.life.phylogeny`, and the biosphere reads:

| Field | Read from |
|---|---|
| Stage | microbial: largest living body below 10⁻⁹ kg · multicellular: 10⁻⁹–10⁻³ kg, or larger with fewer than three food-chain levels · complex: above 10⁻³ kg and at least three food-chain levels · dominant: complex, and producers hold biomass on more than 60% of the habitable area (land and liquid water, in the last step's environment) |
| Complexity | largest living body mass as a share of the genome's range (−15 to 5) |
| Diversity | living lineages ÷ the cap (32) |
| Stability | share of lineages that came through the last five catastrophes; 1 if none has struck |
| Adaptability | mean standard deviation of body mass, thermal optimum and information processing (each as a share of its range), ÷ that of an even spread (1/√12), capped at 1. The absorption peak is left out: only light users read it |
| Biomass | living biomass on a log scale: 10⁻⁵ of Earth's mean sunlight (vent life) → 0, 1 → 1 |
| Extinctions | every catastrophe that killed a lineage (owner decision), severity = share of lineages lost |
| `extinctAt` | Gyr ago life ended; null while it lives. Life that has ended has no stage, and `ageGyr` is how long it lasted (R8). Shown in the biosphere panel (owner decision) |

"Prebiotic" is no longer produced; it stays in the type only (R9).

### Owner decisions (C2.5, 2026-10-02)

- **Dominant as written:** producer presence over land and liquid water. Measured before the change (seed 100000, first 400 stars, 607 living worlds): oxygen-breathing large bodies need light producers almost everywhere, so 14 of 15 complex worlds are dominant. Dominant and complex barely differ until tuning (C2.10) separates them. *Superseded in C2.10: dominant now reads living biomass.*
- **Every lethal catastrophe is an extinction**, not only large ones: a median world has 23 catastrophes on record (the lethal ones were not counted separately), and 4 of them killed a quarter of its lineages or more. The timeline still records each as a "mass extinction" until C2.7 rewrites the biological events.
- **Extinct life is shown** in the biosphere panel: when it ended and how long it lasted.

Measured on the same sample before the change: 91% of living worlds are microbial, 6% multicellular, 2.5% complex or dominant. Large bodies need oxygen, and most worlds never oxidise. Civilizations still need a complex or dominant stage, so they become rarer.

## Minds and civilizations (C2.6)

From rules v9 a civilization comes from a mind found in its planet's history (`evolution/minds.ts`), not from a roll against the biosphere.

- **A mind** appears in the first living lineage that eats other life (from rules v16) and whose information processing reaches a threshold while its body is heavier than 1 g. It is checked after every evolution step, and only the first counts.
- **The threshold** is 1 − (1 − 0.5) × Intelligence: 0.5 by default, 0.25 at 1.5, 0.85 at 0.3, 0.975 at 0.05.
- **The species' traits:** intelligence = the mind's information processing; aggression = the share of its line of descent (itself and its ancestors) that were consumers; adaptability = the width of habitat temperatures its line has held biomass in, as a share of 150 K (the engine now records each lineage's coldest and warmest habitat, inherited at speciation; a record only, no rule reads it).
- **Curiosity, cooperation and resilience** keep seeded draws: no trait could supply them yet. Candidates for new traits in the changelog below.
- **Its age** is the time since the mind appeared. Technology, collapses and milestones develop over the time it was active.
- **When its species dies out**, meaning the mind's lineage and every descendant that still eats other life (from rules v16; before, every descendant), the civilization stays in the record as collapsed, remembered at its peak population, with dated milestones ending with "Its species died out" (R8). This holds whether the rest of life lives on or not.
- **Fire** gains its oxygen condition: exposed land ≥ 1%, pressure ≥ 0.5 bar, and O₂ ≥ 18% of the air, read from today's air (R6). *Replaced in C2.10 by O₂ ≥ 0.16 bar.*
- The survey counts civilizations whose species died out (ruins) and, separately, worlds that ever had life (`everLifePlanets`).

### Owner decisions (C2.6, 2026-10-02)

- **A mind needs a body over 1 g.** The plan's rule ("information processing alone"), measured on 700 stars of seed 100000, made a microbe the most thoughtful lineage on nearly every qualifying world: information processing drifts up freely in microbes, its cost being small. 1 g is the complex-life size of C2.5, so no new trait is needed.
- **Intelligence shrinks the headroom** above the base threshold rather than dividing it, so low settings make minds very rare rather than impossible.
- **A civilization collapses when its species dies out**, and **its species is its lineage and every lineage descended from it**. Counting the lineage alone, 40 of 53 civilizations on seed 100000 were ruins, because a lineage "dies" while daughter lineages carry it on; counting descendants, 27.

### Measured (seed 100000, rules v9)

- 53 minds; about 50 civilizations per default universe (was 7–17 at v8, ~175 at v7).
- About half are ruins. Large bodies face higher catastrophe risk (R9): of the mind lineages that died, impacts killed about half and volcanic pulses about a quarter.
- Only 6 of 53 mind worlds can make fire today. Most minds live under thick air with little oxygen in it (median 7.5% O₂), so few civilizations pass agriculture (0–3 systems per seed).
- Intelligence 0.3 gives 3 civilizations; 1.5 gives 95.

### Plant minds removed (rules v16, 2026-10-20)

The owner found trees marked "Mind's species" and an information-age civilization on 0884 c (seed 100000). Measured at v15 on seed 100000: 8 of 26 minds were light users (a 2.5 g land plant on 0884 c), because the information bonus to the competition share applies to light users as well as consumers, and the mind rule never asked what a lineage ate. Separately, a species was the mind's lineage and *every* descendant, and descendants may switch energy source at speciation, so a grazer's line that turned to fronds (0771 d) or a dead plant mind's living plant descendants (0884 c) kept a "living species" and its civilization going.

Owner decisions:

- **A mind must be a consumer.** Light users keep the information bonus; they simply cannot become minds.
- **A mind's species is its lineage and the descendants that still eat other life, through an unbroken line of consumers.** One function (`mindSpecies`, minds.ts) defines it for the simulation (phylogeny.ts) and the field guide.

Open, to measure before deciding: 25 of 26 minds at v15 lived in water, yet the fire rule reads only the planet (land, O₂), not where the species lives. Taken up in v17 below.

### Land minds (rules v17, 2026-10-20)

Measured at v16 on seed 100000: of 24 minds, 21 lived in shallow seas, 2 in deep water and 1 on land, yet water minds reached industry and the information age, because fire was read from the planet only. Three causes made land minds rare: little land (only ~37 of 2,120 living worlds ever grew a land animal over 1 g, from the W·g ocean depth); nothing made thinking pay more on land than in water; and the mind is the first lineage to cross the threshold, which the far larger, older sea fauna nearly always won.

Owner decisions (all three physical, none naming an outcome):

- **Thinking pays as far as a consumer sees.** A consumer's information bonus to its competition share is multiplied by its sight: the air's transmission on land (already computed from pressure), `WATER_SIGHT` = 0.01 in water. Light carries kilometres through air but metres to tens of metres through water; when vertebrates came onto land eyes tripled and visual range grew about a hundredfold (MacIver et al. 2017, PNAS 114: E2375). Light users keep the bonus unscaled (plants do not hunt by sight).
- **Water life breathes dissolved oxygen.** The aerobic share and yield of a lineage in water read `WATER_O2_SHARE` = 1/30 of the air's O₂ (Henry's law near 25 °C: ~1.3 mmol/L/atm dissolved against 41 mmol/L/atm as gas).
- **Only a mind on land has fire** (`mindCanUseFire`): the planet's fire conditions and a mind lineage living on land. The Great Filter's fire gate is now "Fire within the mind's reach", and its shortfalls count minds in water.

Measured on seed 100000 (one universe, before the stats run):

| Rules | Minds | On land |
|---|---:|---:|
| v16 | 24 | 1 |
| v17, sight only | 11 | 2 |
| v17, sight + dissolved oxygen | 10 | 4 |

Surprises and limits, recorded rather than tuned away (CLAUDE.md §4, §12):

- **Minds became rarer overall.** Sea animals lost their reason to think, and land animals descend from them, so colonists arrive with little information processing and must evolve it on land (median best land animal 0.42 at v16, 0.26 at v17).
- **Light users take hold later in some runs** (engine test seeds 3 and 9 no longer within 4 Gyr), and one test Earth's light users, arising at 3.2 Gyr, had not yet oxidised the air by 4.6 Gyr. The two tests were narrowed and say so.
- **Sight alone understates water senses**: sound carries far in water. A water sensing of 0.1 gave 20 minds, 7 on land, on seed 100000; not adopted (owner chose the vision value with dissolved oxygen).
- The ceiling is land: the number of worlds with large land animals is set by geography, not by these rules.

## The timeline (C2.7)

The universe timeline (`history.ts`) now dates life and its planet from the planet's own history, instead of placing stage events at fixed fractions of life's age. Planets keep their world-history events (`Planet.worldEvents`), and the phylogeny summary keeps life's firsts.

| Event | Category | Importance |
|---|---|---|
| Star leaves the main sequence | planetary | historic |
| Planet freezes over / thaws | planetary | major |
| Moist greenhouse begins | planetary | major |
| Runaway greenhouse; oceans lost to space | planetary | historic |
| Oxygen builds up (once, by life or by escaping water) | planetary | historic |
| Life begins | planetary | significant |
| Life ends | planetary | legendary |
| First light user | biological | significant |
| First body over 10⁻⁹ kg (multicellular, R9) | biological | major |
| First life on land | biological | major |
| Every lethal catastrophe (owner decision) | biological | minor below 25% of living lineages; "Mass extinction", major from 25%, historic from 50% |
| A mind appears | civilizational | legendary ("An intelligent species evolved", unchanged) |

The first consumer is recorded by the engine but is not among the plan's timeline events. First flight is dropped until a flight trait exists. A civilization whose species died out ends with "Its species died out" instead of "survivors among the ruins". The timeline summary counts worlds where life began, living or not.

The timeline is not part of any stored count (snapshots record 0 legendary events), so C2.7 changes no rules version.

## Tuning and surprise audit (C2.10)

From rules v10. Measured with the stats harness (18 universes: seeds 100000, 42 and 7777 under the six presets) and a sweep tool that runs one universe on a 1-in-3 sample of its stars under any parameter override. Every change below was an owner decision taken on measured options; constants not listed keep their starting values and the reasons given in the sections above.

### Constants changed

| Constant | Was | Now | Why |
|---|---|---|---|
| Fragile Life preset, emergence sensitivity | 0.15 | 0.01 | The Earth-anchored origin rate saturates on watery worlds: at 0.15 life still began on ~48% of solid planets (default 58%). At 0.01, ~11% and no minds: "life barely takes hold". |
| Abundant Life and Eternal Stars presets, stellar ignition threshold | 0.8, 0.7 | 1.2 | The threshold works backwards from its name: above 1 it shrinks the mass roll, giving more small, long-lived stars. Abundant Life had less life than the default; now the most (seed 100000: 796 → 1,184 systems with organisms; default 987). Comments corrected; code kept. |
| Validation warnings | — | — | "Life nearly impossible" from emergence below 0.005 (was 0.05, which Fragile Life would trip with life on a tenth of worlds); a high ignition threshold warns of red dwarfs, not of "no stars". |
| Catastrophe kill chances (impact, volcanic pulse, climate shift) | 0.15, 0.05, 0.1 | 0.075, 0.025, 0.05 | Half of all civilizations' species died in catastrophes (a gram-scale grazer had ~37% chance per impact). Size and level weighting kept (R9). Ruins 50% → ~31%, minds ~1.7×. |
| Fire's oxygen condition | 18% of the air | 0.16 bar | Most minds live under thick air (median 5 bar) that dilutes Earth-like O₂ (median 0.24 bar) to a few percent; with a share rule ~1 system per universe got past farming. Now ~10–15. Replaces part of R6. |
| Dominant stage | producer cover > 60% | living biomass ≥ 1 unit | Producers live almost everywhere (median cover 100%), so 127 of 135 complex worlds were dominant. Now ~a third. |
| Support cost on land | 0.005 | 0.05 | Gravity never bound body size; now the largest land bodies on worlds above 1.6 g fall from ~13 kg to ~25 g (90th percentile, small sample). |

### Measured and kept

- **Red-dwarf flare UV** (`FLARE_UV_AT_FULL_ACTIVITY = 1`): no measurable difference between 0 and 10 (M-dwarf worlds with land life 77, 76, 70 of 782). Kept at 1.
- **Oxygen levers** (aerobic half-point, production and respiration together, crust and volcanic sinks): none moved the microbial share by more than 5 points (92% → 87% at best). Kept; see Surprises.
- **The intelligence threshold** (C2.6) is unchanged; the preset checks pass with it.

### Preset checks (plan verification)

| Preset | Living (share of solid planets) | Systems with organisms | Civilizations |
|---|---:|---:|---:|
| Familiar Reality | 45–46% | 968–1,006 | 82–95 |
| Fragile Life | 8–9% | 393–425 | 0 |
| Rare Intelligence | 45–47% | 972–1,008 | 0–1 |
| Abundant Life | 52–54% | 1,183–1,211 | 189–195 |
| Eternal Stars | 52–53% | 1,217–1,243 | 140–165 |
| Slow Cosmos | 58–59% | 1,284–1,331 | 131–148 |

"Fragile Life" has few living worlds; "Rare Intelligence" has life as common as the default and minds almost never. Full figures in `Documents/stats.md` (rules v10).

### The Earth path

Earth's order (oxygen → land → 1 kg → mind) is one of many. Familiar Reality, 270 mind worlds over three seeds: 25 follow it; the most common order is oxygen → land → mind → 1 kg (50), and 19 orders occur. Oxygen always comes first: no mind has yet evolved in anoxic air, because large bodies need oxygen. The full list per preset is in each stats entry.

### Surprises (kept, CLAUDE.md principle 4)

- **Most life lives in the dark.** Nearly half of all living worlds are frozen over; their life never meets light, never makes oxygen and stays microbial. 92% of living worlds hold only microbes.
- **Minds are small swimmers.** The first lineage to cross the threshold is usually a creature of a few grams in shallow water (measured at rules v9: 34 of 53 in shallow water, 7 on land, median mass ~3 g), not a large land animal: those exist on few worlds.
- **Minds come before size.** On most mind worlds the first mind appears before the first body over 1 kg; many worlds never grow one.
- **Ruins.** About a third of civilizations belong to species that died out, most often in an asteroid impact, sometimes long after the rest of life.
- **Thick-air minds.** Civilizations under thick air reached fire only with the C2.10 change; those on landless worlds still cannot smelt.
- **Life clinging to dry land.** On ~4% of worlds with land life, the oceans have been lost to space and land life lives on by sunlight alone.
- **Red dwarfs rarely oxidise** (4% of their living worlds, against ~20% for Sun-like and K stars), so their life stays small.

### Open after C2.10

- Curiosity, cooperation and resilience still have no trait (see the genome changelog).
- Land life does not need water; kept for now as a surprise (owner decision).

## Rule for adding a trait

A trait is added only when a stats-harness run shows a specific gap that the current genome cannot express. Each addition is its own phase-let, and is recorded below with:

- the evidence (the stats run and the gap it shows);
- the rule that reads the new trait;
- the stats before and after.

A trait no rule reads is never added.

---

## Genome changelog

### C2.1 · starting genome · 2026-09-27

The six traits above, as specified in Revision 1. Owner decisions on values the plan left open:

- **Thermal optimum range: 250–400 K.** The span of known life on Earth, from brine microbes near 253 K to vent microbes at 395 K.
- **Absorption peak is carried by every lineage.** Only a light user's is read. A lineage that turns to light when it splits starts from its parent's value, so the genome keeps one shape.

No outcome changes: nothing reads the genome until the engine (C2.3).

### Candidates (C2.6) · not added

Curiosity, cooperation and resilience are species traits a civilization reads, but no genome trait supplies them, so they stay seeded draws. A trait for sociality (cooperation) or for behavioural exploration (curiosity) would be read by the civilization rules; under the rule for adding a trait, one is added only when the stats show a gap the six cannot express.
