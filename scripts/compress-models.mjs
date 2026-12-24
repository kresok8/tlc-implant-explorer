// Compress pipeline GLBs (weld + quantize + meshopt) into public/models.
// usage: node scripts/compress-models.mjs <srcDir> [outDir] [name...]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { quantize, reorder, dedup } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { statSync } from "node:fs";

const [, , src, outDir = "public/models", ...names] = process.argv;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
for (const name of names.length ? names : ["jaw-lower", "jaw-upper"]) {
  const doc = await io.read(`${src}/${name}.glb`);
  await doc.transform(dedup(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`${outDir}/${name}.glb`, doc);
  const mb = (p) => (statSync(p).size / 1e6).toFixed(2);
  console.log(name, mb(`${src}/${name}.glb`), "MB ->", mb(`${outDir}/${name}.glb`), "MB");
}
