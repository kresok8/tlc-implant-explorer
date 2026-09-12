# TLC Implant Explorer

Interactive, mobile-only 3D walkthrough of a Straumann® TLC tissue-level implant workflow at FDI 46
(healed site, Ø4.5 × 10 mm RT, medium-bone drilling protocol). Built as a rapid AI-assisted side project
for LinkedIn. Designed for iPhone in portrait (360–430 px wide).

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static output in dist/
```

Deploy to Netlify with base directory `tlc-implant-explorer`, build command `npm run build`, publish `dist`
(see `netlify.toml`). No backend, no login, no analytics.

## What is in here

- `src/data/protocol.ts` – the 14-step protocol. Drill sequence, speeds and article numbers follow the
  Straumann® TLC Implant System Technical Information 705650/en (12/2024), section 5.2.3.
- `src/data/instruments.ts` – 24 instruments with only manufacturer-verified technical values.
- `src/three/` – React Three Fiber scene: anatomy loader (meshopt GLB), shader-cut osteotomy, gingival flap,
  procedural implant/healing cap/instruments, per-step surgical animation, camera presets, touch interaction.
- `public/models/` – anatomy assets (see licence below).
- `scripts/compress-models.mjs` – gltf-transform pipeline (weld, quantize, meshopt).

The anatomy build pipeline (Python: voxel re-meshing of the healed ridge, procedural gingiva, canal
centreline, nerve paths) lives outside the repo; its output is `public/models/*.glb` and
`src/data/site.json`.

## Anatomy data and licence

Mandible, maxillary alveolar process, teeth, inferior alveolar canals and sinus floors are derived from
ToothFairy3 case F_026 (Bolelli F, Lumetti L, Vinayahalingam S et al., University of Modena and Reggio
Emilia, https://ditto.ing.unimore.it/toothfairy3/), a segmented CBCT of one adult released under
CC BY-SA 4.0. Surface meshes were obtained through the OMF Atlas import pipeline (choxos/OMFAtlas, MIT).
The derived meshes in `public/models/` are redistributed under CC BY-SA 4.0. Tooth 46 was removed and the
ridge re-modelled as healed; gingiva, nerves, implant and instruments are schematic teaching
geometry, not segmented tissue.

Educational visualisation only. Not a substitute for the manufacturer's IFU, clinical training, CBCT planning
or professional judgement. Straumann®, TLC, VeloDrill™, TorcFit™, SLActive® and Roxolid® are trademarks of
Institut Straumann AG; this project is independent and not affiliated with Straumann.
