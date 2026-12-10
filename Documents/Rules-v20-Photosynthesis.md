# Rules v20: photosynthesis counts photons

21 November 2026. This is option B of [Minds-Rarity-Options.md](Minds-Rarity-Options.md), with your three choices: photons are counted at the pigment's wavelength, far-red light users live without making oxygen, and option C comes later as its own step. You chose to close v20 as it is (11 December 2026): tests, stats, README and SHOWCASE are updated and it is committed.

## What changed

- **Light is counted in photons.** A light user's catch is the star's photons per watt at its pigment's wavelength, compared with the best pigment under the Sun (636 nm, which counts as 1). Before, the catch was compared with the star's own spectral peak, so a red dwarf's colour cost nothing. Earth's calibration is unchanged: an Earth-like world's best pigment still gets 1. (`lightMatch`, `simulation/evolution/engine.ts`)
- **Only pigments at or below 750 nm make oxygen** (`OXYGENIC_LIMIT_NM`). Chlorophylls d and f reach about 750 nm. Pigments further out still feed their lineage but add no oxygen, like Earth's purple bacteria. The air's oxygen now comes from `oxygenicBiomass`, not from all light users. (`worldHistory.ts`)
- **The first light user's pigment starts where its star gives the most photons.** In v19 it started at the energy peak. I made this choice myself so the start matches the new rule. It barely matters: starting at the energy peak instead gave the same funnel to within one world (19 worlds reach oxygen instead of 18, and K stars 8 instead of 7).
- `SIMULATION_RULES_VERSION` is now 20. The Physics page's "Life changes its air" card states the 750 nm limit.

What the new catch means in numbers, compared with the Sun's best pigment = 1:

| Star | 636 nm | 750 nm (oxygen limit) | 1,100 nm (far red) |
|---|---:|---:|---:|
| 3,000 K red dwarf | 0.36 | 0.59 | 0.98 |
| 4,000 K K dwarf | 0.75 | 0.92 | 0.95 |
| 5,772 K Sun | 1.00 | 0.95 | 0.64 |

Around red dwarfs and cool K dwarfs, far-red pigments catch more photons than oxygen-making ones, so evolution drifts life there into the far red, where it makes no oxygen.

## Effect on seed 100000 (Familiar Reality)

| Gate passed | v19 | v20 |
|---|---:|---:|
| Life uses light | 396 | 391 |
| Life's oxygen fills the air | 35 | **18** |
| Multicellular | 26 | **11** |
| Minds and later gates | 1 | **0** |

Worlds where light-using life reached oxygen, by host star:

| Host | Worlds with light-using life | Reached oxygen, v20 | Reached oxygen, v19 |
|---|---:|---:|---:|
| M | 331 | 1 | 9 |
| K | 44 | 7 | about 15 |
| G | 9 | 4 | about 3 |
| F or hotter | 7 | 6 | about 5 |

(The v19 column is read from the earlier note, which grouped worlds by climate as well as by star, so K, G and F are approximate.)

As the options note predicted, minds got rarer: seed 100000 now has none.

## Limits

- Photons are counted at one wavelength, not across a band, so every pigment has the same width. Covone and Balbi integrate over a band and find about 5 times fewer usable photons around a 3,000 K star. Here the oxygen-making pigment gets 1.7 times fewer (0.59). The model is gentler than the papers on oxygen-making life, and makes up for it by letting far-red life win.
- A far-red photon drives as much growth as a blue one.
- Photons per watt at one wavelength depend only on wavelength × temperature, so every star's best pigment catches the same (1). A red dwarf loses only because pigments stop at 1,100 nm (0.98 at 3,000 K). All of v20's effect on red dwarfs comes from the 750 nm oxygen limit, not from counting photons.

## Closing v20 (11 December 2026)

- **Stats:** `stats.md` has the v20 entry. Under Familiar Reality none of seeds 100000, 42 and 7777 has a mind. Minds appear only under Slow Cosmos (seed 42), Eternal Stars (100000, 42) and Abundant Life (all three, 1–2 each).
- **Tests:** the funnel counts are now v20's (5,259, 2,976, 2,333, 391, 18, 11, 0, …). The tests that need a mind or a civilization now read Abundant Life's laws: seed 100000 star 70 (a ruin), and seed 7777 stars 800 (a ruin) and 1155 (an ocean world with complex life and a living, farming mind). The reference-entry snapshots were regenerated. The fire breakdown on seed 100000 now counts 0 fireless minds, so it checks nothing there until minds return.
- **README and SHOWCASE:** re-counted. Of the six quick-start seeds only `3141592` has civilizations (one farming, one in ruins). The SHOWCASE entries built around v19's civilizations now say what changed.
- Not updated: `Phase-3-v18-to-v19.md` describes v19 and stays as it is.

Still open: option C (a later step), and option D (whether the default universe should have some minds).
