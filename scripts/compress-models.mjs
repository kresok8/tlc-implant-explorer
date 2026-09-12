// Compress pipeline GLBs (weld + quantize + meshopt) into public/models.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, quantize, reorder, dedup } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { statSync } from "node:fs";

const src = process.argv[2];
const outDir = process.argv[3] || "public/models";
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
for (const name of ["jaw-lower", "jaw-upper"]) {
  const doc = await io.read(`${src}/${name}.glb`);
  await doc.transform(dedup(), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`${outDir}/${name}.glb`, doc);
  console.log(name, (statSync(`${src}/${name}.glb`).size / 1e6).toFixed(2), "MB ->", (statSync(`${outDir}/${name}.glb`).size / 1e6).toFixed(2), "MB");
}
