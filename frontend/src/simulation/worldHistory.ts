// World history loop (Worlds Up Close, phase A2b).
//
// Why it exists: a planet is not a snapshot. Its star brightens, its interior
// cools, its air and water change, and its climate can freeze over, run away
// or hold steady for billions of years. This steps one solid planet from its
// formation to the present and records what happened, with any life that
// arises on it (C2.3b).
//
// How: 100 Myr steps from 0.5 Gyr after the star formed to the star's age
// (the last step is shortened to end exactly there). Each step:
//   1. Star      L(t) from luminosityAt: brightening on the main sequence,
//                then today's luminosity once the star has left it (R2). In a
//                binary, the companion's light too, on its own clock (BS3).
//   2. Interior  τ(t) = clamp(√M · e^(−t / 8 Gyr)), plus a moon's tides (MO4),
//                and the heat it gives the
//                surface (interiorHeat.ts, IH1), which the climate adds to
//                starlight (IH2).
//   3. Climate   the 18-band energy balance (climate.ts), starting from the
//                previous step's ice, over oceans refilled from the step's water,
//                with the CO₂ that closes this step's carbon budget (below).
//   4. Chemistry
//      CO₂  outgassing G·τ·g (doubled in a volcanic pulse) against weathering
//           K·g·(openLand·wetness + s·openOcean)·(CO₂/CO₂_ref)^½·e^((T − 288)/13.7).
//           Solved implicitly, before the climate: weathering runs to balance far
//           faster than 100 Myr, so each step finds the CO₂ at which the step's
//           budget closes. The ocean floor weathers too, at s = 15% of land's
//           rate per area (owner decision; about a quarter of Earth's total), so a
//           world with no land keeps a weaker thermostat. Frozen, dry or
//           steam-covered ground does not weather. CO₂ above its saturation
//           pressure at the step's starting temperature freezes out as CO₂ ice,
//           which sublimes back as the world warms (decision 28, IH2).
//      Air  (AE2) the step's XUV dose thins the background gas to its formation
//           pressure × r(dose), and CO₂, O₂ and CH₄ lose the share it lost
//           (atmosphericEscape.ts). A world past its shoreline keeps nothing.
//      Water  while the upper air is moist (above a threshold that falls with
//           the background gas), an amount escapes, energy-limited by the
//           step's XUV dose and ∝ R / v_esc⁴ (decision 40). It never returns.
//      O₂   photolysis of the escaping water leaves oxygen behind (the hydrogen
//           escapes; the rest of the oxygen is taken up by crust and surface); volcanic
//           gases (∝ τ) and unoxidised crust (which is used up) remove it.
//           Ozone = min(1, √(O₂ / 0.21 bar)). CH₄ is destroyed faster in O₂.
//           Life's O₂ and CH₄ each relax towards production / loss, solved
//           exactly over the step.
//   5. Events    impacts (a heavy early bombardment fading to a background)
//                and volcanic pulses (∝ τ), each from its own keyed draw.
//                Climate transitions are recorded with their dates.
//   6. Life      (C2.3b) until life has begun, a chance per step of it
//                beginning, ∝ liquid-water area × emergenceSensitivity; once
//                begun, one step of the evolution engine (evolution/engine.ts)
//                in this step's environment (evolution/environment.ts). Its
//                biomass feeds the next step's chemistry: light users make O₂
//                and chemical users CH₄; life respires O₂ in proportion to O₂ ×
//                its biomass. Life begins at most once; if it dies out, the
//                history keeps its record. After each step the first lineage
//                to qualify as a mind is recorded (evolution/minds.ts, C2.6).
//   7. Record    a snapshot of the step, when asked for.
// After the last step, the present day is solved on all 642 cells (R5), and
// life's lineages are summarised for the biosphere (evolution/phylogeny.ts, C2.5).
// Two facts are kept for the universe index (EN0), and change nothing: whether
// liquid water ever lay on the surface, and when the oxygen life makes would on
// its own first have oxidised the air, against the same sinks.
//
// Gravity (owner decisions): water is W · 33.75 km · g deep (geography.ts);
// outgassed gas becomes pressure ∝ τ·g (gas per unit area ∝ τ, like the
// interior's heat, weighed by g: decision 41, which replaced A2b's τ·g²);
// weathering converts rock area, so its pressure scales with g; photolysis
// oxygen scales with g².
//
// Two stable climates: each step's solve starts from the previous step's ice,
// so a planet can freeze over and stay frozen until volcanic CO₂, which frozen
// land cannot weather away, warms it enough to thaw. No code names snowballs.
//
// Water phase (R3): the moist greenhouse loses water gradually.
// The oceans are steam at once (the runaway greenhouse) past the boiling point
// set by total pressure, or once the planet absorbs more than a moist air can
// radiate (climate.ts, RUNAWAY_EFFECTIVE_K), and the escape continues from the steam. The steam
// weighs on the surface like the ocean it was (Earth's would be ~270 bar),
// which raises the boiling point; its temperature is set by what it can radiate
// (climate.ts, steamSurfaceK), so the runaway holds until the water escapes or
// the star dims enough for it to condense again.
//
// Assumptions and limits:
// - The background pressure starts at the atmosphere class's and thins only by
//   escape (R6 as amended by AE2); CO₂, O₂, CH₄ and steam add to it. A steam
//   world's temperature follows its radiation, not that pressure. Below water's triple point there is no
//   liquid water (decision 27; climate.ts).
// - Water in ice, rock and air is not separated from the ocean inventory.
// - Impacts are recorded but change nothing yet; they are catastrophes for
//   evolution (C2.3). Volcanic pulses change only this step's outgassing.
// - All constants are starting values, to be tuned in C2.10 with the reasons
//   recorded in Documents/evolution.md.

import { createRNG, gaussian, mixSeed, SALT } from "./rng";
import { exp } from "./detmath";
import type { Planet } from "./planet";
import { orbitAUAt } from "./planetBasics";
import type { PlanetPhysics } from "./planetPhysics";
import { bodyKey } from "./bodyKey";
import { ICE_SHELL_BASE_K, iceShellKm, interiorActivity, interiorHeatFlow, interiorTemperatureK } from "./interiorHeat";
import type { Star } from "./star";
import { companionAsStar, mainSequenceEndGyr, receivedLuminosityAt } from "./star";
import type { Geography } from "./geography";
import { areaBelow, BAND_COUNT, seaLevelFor, waterDepthKm } from "./geography";
import type { PresentClimate } from "./climate";
import {
  bandAlbedo, bandGeometry, boilingPointK, co2SaturationBar, liquidWaterPossible, CO2_REFERENCE_BAR, equilibriumTemperatureK, greenhouseK,
  RUNAWAY_EFFECTIVE_K, solveBands, solvePresentClimate, surfaceMeanK,
} from "./climate";
import { airRetained, moistThresholdK, waterLost, xuvDose } from "./atmosphericEscape";
import { makeConfig } from "./config";
import type { UniverseConfig } from "./config";
import { environmentContext, environmentFor } from "./evolution/environment";
import type { EnvironmentContext } from "./evolution/environment";
import { aerobicShare, startLife, stepEvolution } from "./evolution/engine";
import { TRAIT_RANGES } from "./evolution/genome";
import type { EvolutionState } from "./evolution/engine";
import { summarizePhylogeny } from "./evolution/phylogeny";
import { findMind, mindThreshold } from "./evolution/minds";
import type { Mind } from "./evolution/minds";
import type { PhylogenySummary } from "./evolution/phylogeny";

// ── Constants ─────────────────────────────────────────────────────────────────

export const STEPS_PER_GYR = 10;
export const STEP_GYR = 1 / STEPS_PER_GYR;
/** A step that freezes over or thaws is done again in sub-steps this long, Gyr (A1.3): about the time weathering takes to draw a thawed world's CO₂ down. */
export const SUBSTEP_GYR = 0.001;
/** The loop starts this long after the star forms; the same delay biosphere.ts uses. */
export const FORMATION_DELAY_GYR = 0.5;

// Carbon cycle. Outgassing is Earth-scaled (~30 bar of CO₂ per Gyr at full activity);
// weathering is calibrated so Earth today (τ ≈ 0.56, ~29% open land and ~66% open
// ocean, 288 K) balances at CO₂_ref.
export const OUTGASSING_BAR_PER_GYR = 30;
const EARTH_TECTONICS_NOW = 0.5627;           // e^(−4.6 / 8)
const EARTH_OPEN_LAND = 0.29;
const EARTH_OPEN_OCEAN = 0.66;
/** The ocean floor's weathering per area, as a share of land's (seafloor basalt alteration). */
export const SEAFLOOR_WEATHERING_SHARE = 0.15;
const WEATHERING_BAR_PER_GYR = (OUTGASSING_BAR_PER_GYR * EARTH_TECTONICS_NOW)
  / (EARTH_OPEN_LAND + SEAFLOOR_WEATHERING_SHARE * EARTH_OPEN_OCEAN);
export const WEATHERING_REFERENCE_K = 288;
export const WEATHERING_WARMING_SCALE_K = 13.7;
const INITIAL_CO2_BAR = 0.01;
const CO2_SOLVE_MAX_ITERATIONS = 60;
const CO2_SOLVE_TOLERANCE = 1e-10;   // relative

// Surface water: below this inventory the planet counts as dry; wetness is W / WET_WATER, capped at 1
const WET_WATER = 0.005;
/** Below this inventory the oceans are lost for good (~34 m of water at g = 1). */
export const OCEANS_LOST_WATER = 0.001;

// Steam: water turned to vapour weighs on the surface like the ocean it was.
// 1 km of water at g = 1 presses with ~98 bar; W is 33.75 km · g deep, so W · 3,311 · g² bar.
const STEAM_BAR_PER_WATER = 98.1 * 33.75;

// Water loss in a moist greenhouse

// Oxygen without life
export const PHOTOLYSIS_O2_BAR_PER_WATER = 0.5;     // O₂ kept per unit of W lost, at g = 1; the rest escapes or oxidises at once
export const VOLCANIC_O2_SINK_BAR_PER_GYR = 0.02;   // at τ = 1
export const CRUST_O2_SINK_BAR_PER_GYR = 0.05;      // while the crust is fully unoxidised
export const CRUST_O2_CAPACITY_BAR = 2;
export const O2_REFERENCE_BAR = 0.21;
/** O₂ above this counts as an oxidised atmosphere (about 1% of Earth's). */
export const OXIDATION_O2_BAR = 0.002;
export const CH4_DESTRUCTION_PER_GYR = 10;

// Freezing over: ice on this share of the planet
export const FROZEN_ICE_SHARE = 0.9;

// Events
export const IMPACT_BACKGROUND_PER_GYR = 2;
export const IMPACT_EARLY_PER_GYR = 40;             // heavy bombardment just after formation
export const IMPACT_EARLY_TIMESCALE_GYR = 0.15;
export const VOLCANIC_PULSE_PER_GYR = 4;            // at τ = 1
export const VOLCANIC_PULSE_OUTGASSING = 2;         // outgassing multiplier during a pulse

/** Draw purposes within the WORLD stream: each step's draw for each purpose is its own. */
const PURPOSE = { IMPACT: 1, VOLCANISM: 2, ORIGIN: 3, TILT: 4 } as const;

// Tilt wander (MO5, decision 12). Without a large moon to hold it, a planet's
// tilt wanders as its precession resonates with its siblings' orbits (Laskar et
// al. 1993). Each step adds a normal step with σ = 5°, reflected to stay within
// ±20° of the formation tilt and within 0–90° (Lissauer, Barnes & Chambers 2012
// motivate the range). The bounded walk is a modelling choice: the resonances
// themselves are not simulated. A planet alone in its system, or locked to its
// star (its bands face the star), keeps its tilt.
export const TILT_WANDER = { stepSigmaDeg: 5, rangeDeg: 20 } as const;

// Life (C2.3b). Origin: a chance per Gyr per unit of liquid-water area (a share
// of the planet), × emergenceSensitivity; set so an Earth-like world (70%
// ocean) gets life within 0.5 Gyr of its oceans forming in 4 cases out of 5
// (owner decision: anchored on Earth). −ln(0.2) / (0.7 · 0.5 Gyr) ≈ 4.6.
export const ORIGIN_PER_GYR_PER_WATER_AREA = 4.6;
// Life's oxygen (owner decision): light users make it, life respires it.
// Only pigments at or below OXYGENIC_LIMIT_NM make it (rules v20, engine.ts).
// Production per unit of oxygen-making light-user biomass (engine.ts units), × g like the
// other gases; respiration and decay take O₂ × total biomass × RESPIRATION.
// Their ratio sets the balance: Earth-like biomass (light ≈ 0.5 of 0.55) holds
// ~0.21 bar. Production is high enough that early anoxic light users (biomass
// ~0.02) outpace the crust and volcanic sinks, so oxidation can follow.
export const O2_PRODUCTION_BAR_PER_GYR = 4;
export const O2_RESPIRATION_PER_GYR = 17;
// Methane from chemical-energy life (methanogens), in proportion to the
// anaerobic share of a cell's metabolism; anoxic vent life (biomass ~1.5e-4)
// keeps ~1e-3 bar against the existing destruction.
export const CH4_PRODUCTION_BAR_PER_GYR = 70;

// ── Types ─────────────────────────────────────────────────────────────────────

export type WorldEventKind =
  | "star-leaves-main-sequence"
  | "companion-leaves-main-sequence"
  | "freezes-over"
  | "thaws"
  | "moist-greenhouse"
  | "runaway-greenhouse"
  | "oceans-lost"
  | "oxidation"
  | "air-lost"
  | "frozen-solid";

export interface WorldEvent {
  kind: WorldEventKind;
  /** Time since the star formed, Gyr. */
  tGyr: number;
}

/** The state of the planet at the end of a step. */
export interface WorldState {
  tGyr: number;
  /** The orbit this step, AU: a white dwarf's planets were closer in before it shed its mass (A3.3). */
  orbitAU: number;
  luminosity: number;
  tectonicActivity: number;
  water: number;             // inventory, A1 scale
  co2Bar: number;
  /** CO₂ frozen out on the surface, bar of air it would make (decision 28, IH2). */
  co2IceBar: number;
  o2Bar: number;
  ch4Bar: number;
  ozone: number;             // 0–1
  unoxidisedCrust: number;   // 0–1
  /** The background gas today, bar: its formation pressure × the share escape has left (AE2). */
  backgroundBar: number;
  /** XUV dose received since the star formed, in Earth doses (AE2). */
  xuvDose: number;
  /** Share of its air the world keeps after that dose, 0–1 (AE2). */
  airRetained: number;
  pressureBar: number;
  meanK: number;
  /** The tilt this step, degrees: the formation tilt, or where it has wandered (MO5). */
  axialTiltDeg: number;
  steam: boolean;            // oceans boiled into the air
  iceFraction: number;
  openOceanFraction: number;
  openLandFraction: number;
  bandK: Float64Array;
  iced: Uint8Array;
  /** Each band's share of water, open or frozen, for the next step. */
  bandOcean: Float64Array;
  /** Each band's share of liquid water: open, or under an ice shell its heat flow allows (IH3). */
  bandLiquid: Float64Array;
  /** Life's biomass at the end of the step (engine.ts units): light users, those making oxygen, chemical users, all. */
  lightBiomass: number;
  oxygenicBiomass: number;
  chemicalBiomass: number;
  totalBiomass: number;
}

/** Where a stretch of the carbon budget starts: CO₂, CO₂ ice, mean temperature and ice cover. */
interface CarbonStart {
  co2: number;
  co2Ice: number;
  meanK: number;
  iced: Uint8Array;
}

export interface WorldSnapshot extends WorldState {
  /** Length of this step, Gyr (the last step is shortened to end at the star's age). */
  dtGyr: number;
  /** The sub-steps its carbon and climate were taken in (A1.3: a step that froze over or thawed); 1 for a whole step. */
  substeps: number;
  impact: boolean;
  volcanicPulse: boolean;
  /** The events recorded during this step. */
  events: WorldEventKind[];
}

export interface WorldHistory {
  /** The last step's state: the loop's final values. */
  final: WorldState;
  /** Solved on all 642 cells from the final values (R5). */
  present: PresentClimate;
  events: WorldEvent[];
  steps: number;
  /** Every step, when `keepSnapshots` is set. */
  snapshots?: WorldSnapshot[];
  /** Life's lineages, if life ever began (C2.3b); its `endedGyr` says whether it still lives. */
  life: EvolutionState | null;
  /** What the biosphere is read from (C2.5): life's lineages as the history left them; null if life never began. */
  phylogeny: PhylogenySummary | null;
  /**
   * Whether liquid water, open or under ice, lay on the surface at any step or
   * today (EN0). Steam is not liquid, and water below the oceans-lost threshold
   * fills nothing. A world whose star is younger than the loop's start runs no
   * steps; its oceans today still count.
   */
  everLiquidWater: boolean;
  /**
   * The first step at which the oxygen life makes would on its own have
   * oxidised the air (EN0): the loop carries a second O₂ level, made by the same
   * life and taken by the same volcanic and crust sinks, with no oxygen from
   * escaping water and a crust that only life's oxygen has oxidised, and this
   * is when it first reached OXIDATION_O2_BAR. Gyr after the star formed; null
   * if never. The `oxidation` event, by contrast, is the real air's, whatever
   * made its oxygen.
   */
  lifeOxygenGyr: number | null;
}

export interface WorldHistoryOptions {
  keepSnapshots?: boolean;
}

// ── The loop ──────────────────────────────────────────────────────────────────

/** How much surface water can feed vapour and weathering, 0–1, from the water inventory. */
export function wetnessOf(water: number): number {
  return Math.min(1, water / WET_WATER);
}

/** The pressure a water inventory exerts once it is all in the air, bar: steam, or the most vapour the air can hold. */
export function waterAsVapourBar(water: number, g: number): number {
  return STEAM_BAR_PER_WATER * water * g * g;
}

/**
 * The root of an increasing function between lo (f ≤ 0) and hi (f ≥ 0), by the
 * Illinois variant of regula falsi: it keeps the bracket like bisection but
 * converges in a handful of steps on smooth functions.
 */
function solveIncreasing(f: (x: number) => number, lo: number, hi: number): number {
  let fLo = f(lo);
  let fHi = f(hi);
  if (fLo >= 0) return lo;
  if (fHi <= 0) return hi;
  let side = 0;
  for (let i = 0; i < CO2_SOLVE_MAX_ITERATIONS && hi - lo > CO2_SOLVE_TOLERANCE * hi; i++) {
    const x = (lo * fHi - hi * fLo) / (fHi - fLo);
    const fx = f(x);
    if (fx === 0) return x;
    if (fx > 0) {
      hi = x; fHi = fx;
      if (side === 1) fLo /= 2;   // the same end moved twice: halve the other's weight
      side = 1;
    } else {
      lo = x; fLo = fx;
      if (side === -1) fHi /= 2;
      side = -1;
    }
  }
  return (lo * fHi - hi * fLo) / (fHi - fLo);
}

/** A value folded back into [lo, hi] at its ends, as a walk reflects off walls. */
function reflectInto(x: number, lo: number, hi: number): number {
  let y = x;
  while (y < lo || y > hi) y = y < lo ? 2 * lo - y : 2 * hi - y;
  return y;
}

/** Whether this step's draw for a purpose happens, at a rate per Gyr. */
function happens(galaxySeed: number, planet: Planet, step: number, purpose: number, ratePerGyr: number, dtGyr: number): boolean {
  const draw = createRNG(mixSeed(galaxySeed, ...bodyKey(planet), SALT.WORLD, step, purpose))();
  return draw < 1 - exp(-ratePerGyr * dtGyr);
}

/**
 * Steps a solid planet from its formation to the present, and solves its
 * present-day climate.
 */
export function runWorldHistory(
  planet: Planet, physics: PlanetPhysics, geography: Geography, star: Star, galaxySeed: number,
  cfg?: UniverseConfig, options: WorldHistoryOptions = {},
): WorldHistory {
  const config = cfg ?? makeConfig(galaxySeed);
  // The orbit at a time: a white dwarf's planets were closer in before it shed its mass (A3.3)
  const orbitAt = (tGyr: number) => orbitAUAt(planet.orbitalRadius, config, star, tGyr);
  const g = physics.surfaceGravity;
  // Escape (AE2): the dose before the history begins, and the air it leaves
  const startGyr = Math.min(star.age, FORMATION_DELAY_GYR);
  const formationBackgroundBar = physics.surfacePressureBar;
  // In a binary, both stars' light and XUV reach the world (BS3)
  const aroundBoth = planet.orbitsBothStars === true;
  const startDose = xuvDose(star, orbitAt(0), 0, startGyr, aroundBoth);
  const startRetained = airRetained(startDose, physics.escapeVelocityKms);
  let backgroundBar = formationBackgroundBar * startRetained;
  let geometry = bandGeometry(physics.axialTiltDeg, physics.tidallyLocked);
  const tiltWanders = planet.tiltFree === true && !physics.tidallyLocked;
  const tiltRange = {
    lo: Math.max(0, physics.axialTiltDeg - TILT_WANDER.rangeDeg),
    hi: Math.min(90, physics.axialTiltDeg + TILT_WANDER.rangeDeg),
  };
  let axialTiltDeg = physics.axialTiltDeg;
  const msEnd = mainSequenceEndGyr(star);
  const companion = companionAsStar(star);
  const companionMsEnd = companion ? mainSequenceEndGyr(companion) : Infinity;

  // Formation: warm, ice-free, with the water it was born with
  let state: WorldState = {
    tGyr: startGyr,
    luminosity: receivedLuminosityAt(star, orbitAt(startGyr), aroundBoth, startGyr),
    orbitAU: orbitAt(startGyr),
    tectonicActivity: interiorActivity(planet, startGyr),
    water: physics.waterInventory,
    co2Bar: INITIAL_CO2_BAR * startRetained,
    co2IceBar: 0,
    o2Bar: 0,
    ch4Bar: 0,
    ozone: 0,
    unoxidisedCrust: 1,
    backgroundBar,
    xuvDose: startDose,
    airRetained: startRetained,
    pressureBar: backgroundBar + INITIAL_CO2_BAR * startRetained,
    meanK: 0,
    axialTiltDeg: physics.axialTiltDeg,
    steam: false,
    iceFraction: 0,
    openOceanFraction: 0,
    openLandFraction: 1,
    bandK: new Float64Array(BAND_COUNT),
    iced: new Uint8Array(BAND_COUNT),
    bandOcean: new Float64Array(BAND_COUNT),
    bandLiquid: new Float64Array(BAND_COUNT),
    lightBiomass: 0,
    oxygenicBiomass: 0,
    chemicalBiomass: 0,
    totalBiomass: 0,
  };

  const events: WorldEvent[] = [];
  const snapshots: WorldSnapshot[] | undefined = options.keepSnapshots ? [] : undefined;
  const bandOcean = new Float64Array(BAND_COUNT);
  let frozen = false;
  let moist = false;
  let oceansLost = physics.waterInventory < OCEANS_LOST_WATER;
  let oxidised = false;
  let everLiquidWater = false;
  let lifeOxygenGyr: number | null = null;
  // The air's O₂ and unoxidised crust as life's oxygen alone would have left them (EN0)
  let lifeOnly = { o2: 0, crust: 1 };

  /** Total surface pressure: the background, the gases, and steam while the oceans are boiled. */
  const pressureOf = (co2: number, o2: number, ch4: number, water: number, steam: boolean) =>
    backgroundBar + co2 + o2 + ch4 + (steam ? waterAsVapourBar(water, g) : 0);

  /**
   * Fills each band's liquid-water share from the current water inventory and
   * returns the sea level. Steam, or water below the oceans-lost threshold, fills nothing.
   */
  let filledFor = { water: NaN, steam: false };
  const fillOceans = (water: number, steam: boolean): number => {
    if (water === filledFor.water && steam === filledFor.steam) return seaLevelKm;
    filledFor = { water, steam };
    const noOceans = steam || water < OCEANS_LOST_WATER;
    const seaLevel = seaLevelFor(geography.hypsometry, noOceans ? 0 : waterDepthKm(water, g));
    geography.bands.forEach((band, k) => {
      bandOcean[k] = noOceans || band.area === 0 ? 0 : Math.min(1, areaBelow(band.hypsometry, seaLevel) / band.area);
    });
    return seaLevel;
  };

  /**
   * Each band's liquid share (IH3): open water as it is; under ice, only the water deeper than
   * the shell the interior's heat flow can hold up against the band's surface temperature; none
   * while the oceans are steam. Below water's triple point no water lies open (decision 27), but
   * the shell's own weight keeps the water under it liquid, as on airless Europa (fixed in MO4);
   * a band too warm for a shell there has none.
   */
  const liquidShares = (iced: Uint8Array, bandK: Float64Array, pressureBar: number, heatFlow: number, steam: boolean) => {
    const liquid = new Float64Array(BAND_COUNT);
    if (steam) return liquid;
    const noOpenWater = !liquidWaterPossible(pressureBar);
    geography.bands.forEach((band, k) => {
      // Open water as it is; below the triple point unfrozen water is vapour, none of it liquid
      if (!iced[k]) { liquid[k] = noOpenWater ? 0 : bandOcean[k]; return; }
      if (band.area === 0 || bandOcean[k] === 0) return;
      if (noOpenWater && bandK[k] >= ICE_SHELL_BASE_K) return;
      const shellKm = iceShellKm(heatFlow, bandK[k]);
      liquid[k] = Math.min(bandOcean[k], areaBelow(band.hypsometry, seaLevelKm - shellKm) / band.area);
    });
    return liquid;
  };
  let frozenSolid = false;

  // Life: the engine's fixed context, made once life can start; the keys of its streams
  let life: EvolutionState | null = null;
  let lifeContext: EnvironmentContext | null = null;
  const lifeKeys = { galaxySeed, starId: planet.hostStarId, planetIndex: planet.id, moonIndex: planet.moonIndex };
  // The first mind, checked after every step of life (C2.6)
  let mind: Mind | null = null;
  const threshold = mindThreshold(config.intelligenceModifier);

  const stepCount = star.age > FORMATION_DELAY_GYR ? Math.ceil((star.age - FORMATION_DELAY_GYR) / STEP_GYR - 1e-9) : 0;
  let seaLevelKm = 0;
  seaLevelKm = fillOceans(state.water, false);
  state.bandOcean = Float64Array.from(bandOcean);

  for (let step = 1; step <= stepCount; step++) {
    const t0 = state.tGyr;
    // Whole steps over STEPS_PER_GYR, so step times are the nearest doubles to 0.6, 0.7, …
    const t = step === stepCount ? star.age : (FORMATION_DELAY_GYR * STEPS_PER_GYR + step) / STEPS_PER_GYR;
    const dt = t - t0;
    const eventsBefore = events.length;
    // A world stripped before its history began is recorded in its first step, at that step's end
    // (within the history's resolution), so every event belongs to a step
    if (step === 1 && formationBackgroundBar > 0 && startRetained === 0) events.push({ kind: "air-lost", tGyr: t });

    // 1–2. Star and interior; the step's XUV dose and the air it leaves (AE2)
    const orbitAU = orbitAt(t);
    const luminosity = receivedLuminosityAt(star, orbitAU, aroundBoth, t);
    const stepDose = xuvDose(star, orbitAU, t0, t, aroundBoth);
    const dose = state.xuvDose + stepDose;
    const retained = airRetained(dose, physics.escapeVelocityKms);
    // The share the background keeps this step; every gas loses the same share
    const keep = state.airRetained > 0 ? retained / state.airRetained : 0;
    backgroundBar = formationBackgroundBar * retained;
    if (formationBackgroundBar > 0 && state.airRetained > 0 && retained === 0) events.push({ kind: "air-lost", tGyr: t });
    const tau = interiorActivity(planet, t);
    // The tilt wanders without a large moon to hold it (MO5); the bands' sunlight follows it
    if (tiltWanders) {
      const tiltStep = TILT_WANDER.stepSigmaDeg * gaussian(createRNG(mixSeed(galaxySeed, ...bodyKey(planet), SALT.WORLD, step, PURPOSE.TILT)));
      axialTiltDeg = reflectInto(axialTiltDeg + tiltStep, tiltRange.lo, tiltRange.hi);
      geometry = bandGeometry(axialTiltDeg, physics.tidallyLocked);
    }
    if (star.age >= msEnd && t0 < msEnd && t >= msEnd) events.push({ kind: "star-leaves-main-sequence", tGyr: msEnd });
    if (t0 < companionMsEnd && t >= companionMsEnd) events.push({ kind: "companion-leaves-main-sequence", tGyr: companionMsEnd });

    // 5 (drawn first: the pulse feeds this step's chemistry)
    const impact = happens(galaxySeed, planet, step, PURPOSE.IMPACT,
      IMPACT_BACKGROUND_PER_GYR + IMPACT_EARLY_PER_GYR * exp(-t0 / IMPACT_EARLY_TIMESCALE_GYR), dt);
    const volcanicPulse = happens(galaxySeed, planet, step, PURPOSE.VOLCANISM, VOLCANIC_PULSE_PER_GYR * tau, dt);

    // 4a and 3. CO₂ and climate. The carbon budget closes at the CO₂ where
    // CO₂ = CO₂₀ + (outgassing − weathering(CO₂))·Δt, then the climate is solved
    // over oceans filled from this step's starting water. A step that freezes over
    // or thaws is done again in sub-steps of SUBSTEP_GYR (A1.3): a thawed world's
    // weathering draws its CO₂ down within a few Myr, and a whole step would hold
    // it warm for the whole step, so whether today found it frozen or thawed would
    // depend on the step's length.
    const wetness = wetnessOf(state.water);
    const outgassing = OUTGASSING_BAR_PER_GYR * tau * g * (volcanicPulse ? VOLCANIC_PULSE_OUTGASSING : 1);
    const pressureAt = (co2: number) => pressureOf(co2, state.o2Bar, state.ch4Bar, state.water, state.steam);
    /**
     * The CO₂ and climate after `span` Gyr ending at `tEnd`, from a starting CO₂, CO₂ ice, mean
     * temperature and ice cover. Weathering is judged against the starting ice and oceans,
     * which is what the rock sees; `freezeOut` lets CO₂ above its saturation pressure at the
     * starting temperature freeze out, and its ice sublime back below it (decision 28).
     */
    const carbonAndClimate = (start: CarbonStart, span: number, tEnd: number, freezeOut: boolean) => {
      const stepOrbitAU = orbitAt(tEnd);
      const stepLuminosity = receivedLuminosityAt(star, stepOrbitAU, aroundBoth, tEnd);
      const stepInteriorK = interiorTemperatureK(interiorHeatFlow(planet, tEnd));
      // Weathering needs liquid water and rock: bare land as far as it is wet, and the
      // ocean floor at a fraction of land's rate; none under ice or while the oceans are steam
      // Below the triple point unfrozen water is vapour: its basins are dry rock, and no sea floor weathers
      const liquidPossible = liquidWaterPossible(pressureAt(start.co2));
      const openWater = liquidPossible ? bandOcean : new Float64Array(BAND_COUNT);
      let openLand = 0;
      let openOcean = 0;
      for (let k = 0; k < BAND_COUNT; k++) {
        if (start.iced[k]) continue;
        openLand += geometry.areas[k] * (1 - openWater[k]);
        openOcean += geometry.areas[k] * openWater[k];
      }
      const weatherableLand = state.steam ? 0 : openLand * wetness + SEAFLOOR_WEATHERING_SHARE * openOcean;
      let co2 = start.co2 + outgassing * span;
      if (weatherableLand > 0) {
        const eqK = equilibriumTemperatureK(stepLuminosity, stepOrbitAU, bandAlbedo(geometry, bandOcean, start.iced, wetness, openWater));
        const weathering = (c: number) => {
          const meanK = surfaceMeanK(eqK, stepInteriorK, greenhouseK(pressureAt(c), c, state.ch4Bar, wetness));
          return WEATHERING_BAR_PER_GYR * g * weatherableLand * Math.sqrt(c / CO2_REFERENCE_BAR)
            * exp((meanK - WEATHERING_REFERENCE_K) / WEATHERING_WARMING_SCALE_K);
        };
        const budget = (c: number) => c - start.co2 - (outgassing - weathering(c)) * span;
        co2 = solveIncreasing(budget, 0, co2);
      }
      let co2Ice = start.co2Ice;
      if (freezeOut) {
        const capBar = co2SaturationBar(start.meanK);
        if (co2 > capBar) {
          co2Ice += co2 - capBar;
          co2 = capBar;
        } else if (co2Ice > 0) {
          const sublimed = Math.min(co2Ice, capBar - co2);
          co2 += sublimed;
          co2Ice -= sublimed;
        }
      }
      const climate = solveBands(geometry, bandOcean, {
        luminosity: stepLuminosity, orbitAU: stepOrbitAU, co2Bar: co2, ch4Bar: state.ch4Bar, wetness, pressureBar: pressureAt(co2),
        interiorK: stepInteriorK, steam: state.steam,
      }, start.iced);
      return { co2, co2Ice, climate };
    };
    // The first step starts warm, with no CO₂ ice to freeze out
    const stepStart: CarbonStart = { co2: state.co2Bar, co2Ice: state.co2IceBar, meanK: state.meanK, iced: state.iced };
    let carbon = carbonAndClimate(stepStart, dt, t, step > 1);
    let substeps = 1;
    if ((carbon.climate.iceFraction >= FROZEN_ICE_SHARE) !== (state.iceFraction >= FROZEN_ICE_SHARE)) {
      substeps = Math.ceil(dt / SUBSTEP_GYR - 1e-9);
      let start = stepStart;
      for (let i = 1; i <= substeps; i++) {
        const tSub = i === substeps ? t : t0 + (i * dt) / substeps;
        carbon = carbonAndClimate(start, dt / substeps, tSub, step > 1 || i > 1);
        start = { co2: carbon.co2, co2Ice: carbon.co2Ice, meanK: carbon.climate.meanK, iced: carbon.climate.iced };
      }
    }
    const climate = carbon.climate;
    let co2 = carbon.co2;
    const co2Ice = carbon.co2Ice;

    // 4b. Water escapes while the upper air is moist, energy-limited by the step's dose; its oxygen stays behind
    const lostWater = waterLost(state.water, stepDose, planet.size, physics.escapeVelocityKms, climate.meanK, backgroundBar);
    const water = state.water - lostWater;

    // 4c. Oxygen, ozone and methane
    // Life's O₂ from last step's biomass (a one-step lag keeps the order explicit):
    // dO₂/dt = production − respiration·O₂, solved exactly over the step, so the
    // O₂ relaxes towards production / respiration however fast life turns it over
    const production = O2_PRODUCTION_BAR_PER_GYR * state.oxygenicBiomass * g;
    const respiration = O2_RESPIRATION_PER_GYR * state.totalBiomass;
    /** O₂ after this step's production and respiration, from a starting level. */
    const breathed = (o2Start: number) => respiration > 0
      ? production / respiration + (o2Start - production / respiration) * exp(-respiration * dt)
      : o2Start + production * dt;
    const volcanicSink = VOLCANIC_O2_SINK_BAR_PER_GYR * tau * dt;
    /** The O₂ and unoxidised crust left once volcanic gases, then the crust, have taken their share of the supply. */
    const afterSinks = (supplied: number, crust: number) => {
      const crustDemand = CRUST_O2_SINK_BAR_PER_GYR * crust * dt;
      const volcanicTaken = Math.min(supplied, volcanicSink);
      const crustTaken = Math.min(supplied - volcanicTaken, crustDemand);
      return { o2: supplied - volcanicTaken - crustTaken, crust: Math.max(0, crust - crustTaken / CRUST_O2_CAPACITY_BAR) };
    };
    const { o2: o2Kept, crust: unoxidisedCrust } =
      afterSinks(breathed(state.o2Bar) + PHOTOLYSIS_O2_BAR_PER_WATER * lostWater * g * g, state.unoxidisedCrust);
    // The same air with life's oxygen alone (EN0): no oxygen from escaping water, and a crust only life has oxidised
    lifeOnly = afterSinks(breathed(lifeOnly.o2), lifeOnly.crust);
    lifeOnly.o2 *= keep;   // escape takes life's oxygen as it takes the real air's
    if (lifeOxygenGyr === null && lifeOnly.o2 >= OXIDATION_O2_BAR) lifeOxygenGyr = t;
    // dCH₄/dt = production − destruction·CH₄, solved exactly over the step (the
    // destruction is fast, ~0.1 Gyr, so an explicit step would wipe it out each time)
    // Methanogens work anaerobically: only the anaerobic share of a cell's metabolism makes methane
    const anaerobic = 1 - aerobicShare(state.o2Bar, TRAIT_RANGES.log10BodyMassKg.min);
    const ch4Production = CH4_PRODUCTION_BAR_PER_GYR * state.chemicalBiomass * anaerobic * g;
    const ch4Destruction = CH4_DESTRUCTION_PER_GYR * (1 + o2Kept / O2_REFERENCE_BAR);
    const ch4Balance = ch4Production / ch4Destruction;
    const ch4Kept = ch4Balance + (state.ch4Bar - ch4Balance) * exp(-ch4Destruction * dt);

    // 4d. Escape takes the whole air: every gas loses the share the background lost (AE2)
    co2 *= keep;
    const o2 = o2Kept * keep;
    const ch4 = ch4Kept * keep;

    // Water phase for the next step (R3): oceans boil above the boiling point
    // under the air alone, or past the runaway limit; steam condenses only below
    // both, the boiling point now under the air and the steam
    const boilingK = boilingPointK(pressureOf(co2, o2, ch4, water, state.steam));
    const steam = water >= OCEANS_LOST_WATER && (climate.meanK >= boilingK || climate.effectiveK > RUNAWAY_EFFECTIVE_K);
    if (steam && !state.steam && step > 1) events.push({ kind: "runaway-greenhouse", tGyr: t });
    seaLevelKm = fillOceans(water, steam);
    // What stays liquid of the water the step leaves, under this step's ice (IH3)
    const bandLiquid = liquidShares(climate.iced, climate.bandK, pressureOf(co2, o2, ch4, water, steam), interiorHeatFlow(planet, t), steam);
    const hasWater = bandOcean.some((share) => share > 0);
    const liquid = bandLiquid.some((share) => share > 0);
    everLiquidWater ||= liquid;

    // 5. Climate transitions. The first step sets the starting climate: a world
    // frozen or steaming from its first step records no transition into it.
    const first = step === 1;
    const nowFrozen = climate.iceFraction >= FROZEN_ICE_SHARE;
    if (nowFrozen !== frozen && !first) events.push({ kind: nowFrozen ? "freezes-over" : "thaws", tGyr: t });
    frozen = nowFrozen;
    const nowMoist = climate.meanK > moistThresholdK(backgroundBar) && water >= OCEANS_LOST_WATER;
    if (nowMoist && !moist && !first) events.push({ kind: "moist-greenhouse", tGyr: t });
    moist = nowMoist;
    if (!oceansLost && water < OCEANS_LOST_WATER) { oceansLost = true; events.push({ kind: "oceans-lost", tGyr: t }); }
    if (!oxidised && o2 >= OXIDATION_O2_BAR) { oxidised = true; events.push({ kind: "oxidation", tGyr: t }); }
    // Oceans frozen to the floor: water, none of it liquid (IH3)
    const nowSolid = hasWater && !liquid;
    if (nowSolid && !frozenSolid && !first) events.push({ kind: "frozen-solid", tGyr: t });
    frozenSolid = nowSolid;

    const stepEvents = events.slice(eventsBefore).map((e) => e.kind);
    state = {
      tGyr: t, orbitAU, luminosity, tectonicActivity: tau, water, co2Bar: co2, co2IceBar: co2Ice, o2Bar: o2, ch4Bar: ch4,
      ozone: Math.min(1, Math.sqrt(o2 / O2_REFERENCE_BAR)), unoxidisedCrust,
      backgroundBar, xuvDose: dose, airRetained: retained,
      pressureBar: pressureOf(co2, o2, ch4, water, steam),
      meanK: climate.meanK, axialTiltDeg, steam, iceFraction: climate.iceFraction,
      openOceanFraction: climate.openOceanFraction, openLandFraction: climate.openLandFraction,
      bandK: climate.bandK, iced: climate.iced, bandOcean: Float64Array.from(bandOcean), bandLiquid,
      lightBiomass: 0, oxygenicBiomass: 0, chemicalBiomass: 0, totalBiomass: 0,
    };
    const snapshot: WorldSnapshot = { ...state, dtGyr: dt, substeps, impact, volcanicPulse, events: stepEvents };

    // 6. Life: once, a chance of beginning where there is liquid water; then one engine step per step
    if (life === null) {
      let waterArea = 0;
      if (!steam) for (let k = 0; k < BAND_COUNT; k++) waterArea += geometry.areas[k] * bandLiquid[k];
      const originRate = ORIGIN_PER_GYR_PER_WATER_AREA * waterArea * config.emergenceSensitivity;
      if (waterArea > 0 && happens(galaxySeed, planet, step, PURPOSE.ORIGIN, originRate, dt)) {
        lifeContext = environmentContext(planet, physics, star, config);
        life = startLife(environmentFor(snapshot, lifeContext));
      }
    } else if (life.endedGyr === null) {
      life = stepEvolution(life, environmentFor(snapshot, lifeContext!), lifeKeys, step);
    }
    if (life !== null && life.endedGyr === null) {
      mind ??= findMind(life, threshold, t);
      state.lightBiomass = snapshot.lightBiomass = life.lightBiomass;
      state.oxygenicBiomass = snapshot.oxygenicBiomass = life.oxygenicBiomass;
      state.chemicalBiomass = snapshot.chemicalBiomass = life.chemicalBiomass;
      state.totalBiomass = snapshot.totalBiomass = life.totalBiomass;
    }
    snapshots?.push(snapshot);
  }

  // A star younger than the formation delay runs no steps: its planet is as it
  // formed, except that the loop's water-phase rule still holds (owner decision):
  // oceans above their boiling point under the air are steam. Like the loop's
  // first step, this sets the starting climate and records no event.
  if (stepCount === 0) {
    const climate = solveBands(geometry, bandOcean, {
      luminosity: state.luminosity, orbitAU: state.orbitAU, pressureBar: state.pressureBar, co2Bar: state.co2Bar,
      ch4Bar: state.ch4Bar, wetness: wetnessOf(state.water), interiorK: interiorTemperatureK(interiorHeatFlow(planet, state.tGyr)),
    }, state.iced);
    const steam = state.water >= OCEANS_LOST_WATER
      && (climate.meanK >= boilingPointK(state.pressureBar) || climate.effectiveK > RUNAWAY_EFFECTIVE_K);
    if (steam) seaLevelKm = fillOceans(state.water, true);
    const bandLiquid = liquidShares(climate.iced, climate.bandK, state.pressureBar, interiorHeatFlow(planet, state.tGyr), steam);
    state = { ...state, bandOcean: Float64Array.from(bandOcean), bandLiquid, meanK: climate.meanK, iceFraction: climate.iceFraction,
      openOceanFraction: climate.openOceanFraction, openLandFraction: climate.openLandFraction,
      bandK: climate.bandK, iced: climate.iced,
      steam, pressureBar: pressureOf(state.co2Bar, state.o2Bar, state.ch4Bar, state.water, steam) };
    everLiquidWater = bandLiquid.some((share) => share > 0);
  }

  const present = solvePresentClimate(geography, {
    luminosity: state.luminosity, orbitAU: state.orbitAU, pressureBar: state.pressureBar, co2Bar: state.co2Bar,
    ch4Bar: state.ch4Bar, wetness: wetnessOf(state.water), interiorK: interiorTemperatureK(interiorHeatFlow(planet, state.tGyr)),
    steam: state.steam,
  }, seaLevelKm, state.steam, state.axialTiltDeg, physics.tidallyLocked, state.iced);

  const phylogeny = life && summarizePhylogeny(life, mind, state.tGyr);
  return { final: state, present, events, steps: stepCount, snapshots, life, phylogeny, everLiquidWater, lifeOxygenGyr };
}
