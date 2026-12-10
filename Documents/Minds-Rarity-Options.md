# Why minds are rare under v19, and what could change it

1 November 2026. Measured on seed 100000 (Familiar Reality, v19). Nothing has been changed yet: this note is for your decision.

## The short version

Under v19, worlds get stuck at the oxygen gate: 396 worlds have life that uses starlight, but only 35 get oxygen into the air. Without oxygen, bodies stay small and no minds evolve.

The v19 reports explained this as "dim red light gives life too little energy". **That explanation was wrong for this model.** In the model, a red dwarf's light is almost fully usable: pigments can absorb anywhere from 400 to 1,100 nm, so a 3,000 K star's light is caught nearly as well as the Sun's. Light colour is not the problem. The real problem is **where red-dwarf life lives**.

## What the measurement shows

I re-ran the history of each of the 396 worlds with light-using life and recorded what happened after light-using life appeared.

| Host star | Climate after light-using life appeared | Worlds | Oxygen reached | Median light-user biomass |
|---|---|---:|---:|---:|
| M (red dwarf) | Icy (half or more ice, or below 240 K) | 292 | 7 | 0.0003 |
| M | Temperate (240–330 K, mostly open) | 39 | 1 | 0.0001 |
| M | Hot | 5 | 1 | 0.0001 |
| K | Temperate | 15 | 12 | 0.11 |
| G | Temperate | 4 | 3 | 0.15 |
| F or hotter | Temperate | 6 | 5 | 0.02 |
| K, G, F | Icy or frozen | 32 | 5 | ~0 |

Biomass is in the engine's units, where an Earth-like world holds about 0.5. Oxygen builds up only once light users make more of it than volcanoes and the crust take: about 0.005–0.02 of biomass, depending on gravity and volcanism.

- **Icy red-dwarf worlds are most of the life: 292 of 396.** Almost all of them (290) are tidally locked, with a median 145 K, 15% open sea facing the star, and 0.3 bar of air. They are "eyeball" worlds: life lives in a small sea under the star, and there's too little of it to oxygenate the planet. This follows from the planet rules: most red-dwarf planets orbit beyond the zone where the whole surface stays warm.
- **Temperate red-dwarf worlds are few, and most are buried under thick air.** 34 of the 39 have 20 bar or more of mostly CO₂. They are warm because that CO₂ built up over billions of years, and so little light gets through it that life stays sparse. Of the five with thin air, one got oxygen.
- **Around K, G and F stars it mostly works.** 20 of 25 temperate worlds got oxygen. There just aren't many of these stars: three-quarters of all stars are red dwarfs.

After oxygen, 26 of the 35 worlds grew a multicellular body and 1 grew a mind. Under v18 the step from a multicellular body to a mind passed 10 of 115.

## What published work says

The direction agrees: red-dwarf worlds should host poorer oxygen-making biospheres than Sun-like ones. How much poorer is debated.

- [Lehmer et al. 2018](https://ui.adsabs.harvard.edu/abs/2018ApJ...859..171L) find that Earth-like planets around M dwarfs could be limited by light rather than nutrients. A [2019 talk by Lehmer](https://vmnexsci.ipac.caltech.edu/workshop/2019/lehmer_sagan_workshop_2019.pdf) puts productivity at a few per cent of modern Earth's.
- [Covone et al. 2021](https://arxiv.org/abs/2104.01425) find that planets around cooler red dwarfs could not sustain a rich biosphere through oxygen-making photosynthesis. Their [follow-up with Balbi](https://arxiv.org/abs/2602.20789) puts the usable photon supply about 5 times larger around FGK stars than around a 3,000 K M dwarf.
- On the other side, [Claudi et al. 2021](https://arxiv.org/abs/2101.04448) and the [2023 follow-up](https://arxiv.org/pdf/2302.09396) grew cyanobacteria under simulated M-dwarf light about as well as under sunlight.

So "minds are rare because most life is around red dwarfs" is a defensible outcome. The model reaches it for a different reason from the papers, though: through where planets orbit and how thick their air grows, not through the light's colour. The code says as much: "photon counts per watt and absorption bandwidth are not modelled."

## The options

**A. Keep the rules, and correct the explanation.** *(Recommended.)* Change the "dim red light" wording in the README, SHOWCASE and Phase-3 report, and the life chapter on the physics page if needed, to the real causes: icy, locked eyeball worlds, and temperate worlds under thick CO₂. No rules change, no counts change. Rare minds stays an emergent result, now with an accurate reason.

**B. Model photosynthesis physically (rules v20).** This would fix the limit the code already names: count photons, and let only 400–750 nm photons make oxygen, as on Earth (far-red pigments reach about 750 nm). That brings the model into line with Lehmer and Covone. It would make red-dwarf biospheres *poorer*, not richer, so minds would get rarer or stay about as rare. Worth doing for accuracy, not to get more minds.

**C. Check the thick-air dimming (could be part of B).** Air lets light through by an anchor on Venus: 92 bar lets 2.5% through. Venus's thick clouds are a large part of that figure, while a cloud-free CO₂ atmosphere would only scatter the light. A scattering-only rule might let a few times more light reach temperate worlds under thick air. This is a physics correction with a small expected effect: those 34 worlds.

**D. Choose more minds as a design decision.** The speculative constants that decide this are the mind threshold (the default Intelligence), oxygen production by life, and the oxygen sinks. Changing them would be an owner decision about the speculative model, recorded as such, not a physics fix. It's also already possible without changing defaults: Intelligence 1.5 gives seed 100000 three civilizations, and the Abundant Life preset gives more.

My recommendation is A now, then B (with C folded in) as a separate rules change if you want the photosynthesis to be physically right. D only if you decide, as a matter of design, that the default universe should hold more minds.
