# TLC Implant Explorer

A phone-first, interactive 3D walkthrough of one implant procedure: healed site FDI 46, Straumann TLC Ø4.5 RT, 10 mm,
medium bone, transmucosal healing. Fourteen steps from the nerve block to the sutures, playable as one sequence or step by step.

**For educational and personal use only. Not for commercial use.** Independent project, not affiliated with or endorsed by
Straumann. It does not replace the manufacturer's instructions for use, clinical training, CBCT planning or professional judgement.

## Run

```bash
npm install
npm run dev        # http://localhost:5173/tlc-implant-explorer/
npm run build      # static site in dist/ (set VITE_BASE=/ for a root domain)
```

No backend, login, analytics or external requests.

## Where things are

- `src/data/protocol.ts`: the 14 steps. Every fact is tagged `straumann`, `clinical` or `model`.
- `src/data/instruments.ts`, `sources.ts`: instrument data and references.
- `src/data/site.json`: geometry and clearances measured by the anatomy pipeline.
- `src/three/tissue.ts`: bone, gingiva, tooth and section shaders. The flap, the tissue around the cap and the drilled bed are analytic, not animations.
- `src/three/Surgery.tsx`: choreography. Each step is a pure function of progress 0..1, so it can be scrubbed.
- `src/three/instruments/`: instruments modelled to published dimensions.
- `scripts/anatomy/build.sh`: rebuilds the jaw from the CBCT meshes.
- `lab/`: development pages (turntable, scene poses, thumbnails). Not part of the build.

## Sources and accuracy

Manufacturer values: Straumann 705650/en (11-2024), 707743/en (06-2026) and 707745/en (02-2026). Clinical values: listed in the app under "About this model".
Where the two Straumann documents differ, the newer one is used (apical taper of the 10 mm implant). Not published by Straumann and
therefore read from product images: number of drill flutes and the exact shape of the profile drill head.

## Anatomy and licence

Mandible, teeth and mandibular canals derive from ToothFairy3, case F_026 (Bolelli F, Lumetti L, Vinayahalingam S et al.,
University of Modena and Reggio Emilia, https://ditto.ing.unimore.it/toothfairy3/), published under **CC BY-NC-SA**, obtained
through the OMF Atlas processing (MIT). The derived models in `public/models/` carry the same terms: attribution, non-commercial,
share alike. Tooth 46 was removed and the ridge remodelled as healed. Gingiva, nerves outside the canal, implant and instruments
are reconstructions. Straumann, TLC, VeloDrill, TorcFit, SLActive and Roxolid are trademarks of Institut Straumann AG.
