// decode the published meshopt GLBs into plain npz-friendly binaries (world space, mm)
import { createRequire } from "node:module"; import { writeFileSync, mkdirSync } from "node:fs";
// usage: node dump.mjs <rawDir> <dirWithV1Glbs>   (v1 GLBs: git show 1ddebda:public/models/jaw-lower.glb > jaw-lower.glb, same for jaw-upper)
const req = createRequire(new URL("../../package.json", import.meta.url));
const { NodeIO } = await import(req.resolve("@gltf-transform/core")); const { ALL_EXTENSIONS } = await import(req.resolve("@gltf-transform/extensions"));
const { MeshoptDecoder } = await import(req.resolve("meshoptimizer"));
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const f of ["jaw-lower", "jaw-upper"]) {
  const doc = await io.read(`${process.argv[3]}/${f}.glb`);
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const p = m.listPrimitives()[0]; const pos = p.getAttribute("POSITION"), idx = p.getIndices(); const M = n.getWorldMatrix();
    const P = new Float32Array(pos.getCount() * 3); const v = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); const [x, y, z] = v; for (let k = 0; k < 3; k++) P[i * 3 + k] = M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]; }
    writeFileSync(`${out}/${n.getName()}.pos`, Buffer.from(P.buffer)); writeFileSync(`${out}/${n.getName()}.idx`, Buffer.from(Uint32Array.from(idx.getArray()).buffer)); console.log(n.getName(), pos.getCount(), idx.getCount() / 3); }
}
