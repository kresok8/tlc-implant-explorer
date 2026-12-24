#!/bin/zsh
# Rebuild the anatomy from the v1 CBCT meshes (about one minute).
# Needs: Python with numpy, scipy, scikit-image, trimesh, fast-simplification, pillow, networkx; Blender 4.4+ (OpenVDB, decimation).
set -e
HERE=${0:a:h}; ROOT=$HERE/../..; WORK=${1:-$HERE/work}; BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
mkdir -p $WORK/v1 && cp $HERE/*.py $HERE/old_site.json $WORK/ && cd $ROOT
for j in jaw-lower jaw-upper; do git show 1ddebda:public/models/$j.glb > $WORK/v1/$j.glb; done
node scripts/anatomy/dump.mjs $WORK/raw $WORK/v1 && cd $WORK
bl() { $BLENDER -b --factory-startup --python-exit-code 1 -P "$@" }
bl a_sdf.py                                                  # signed distance fields, occlusal plane levelled
python3 b_ridge.py && bl c_resdf.py -- bone1_mesh.npz bone1.npy 20   # level healed ridge at 46
python3 -c "from sitef import *; np.savez('frame.npz',ENTRY=ENTRY,U=U,Bx=Bx,M0=M0)"
python3 d_ging.py && bl dec.py -- 0.15                       # gingiva
python3 e_mesh.py bone && python3 e_mesh.py teeth && python3 e_mesh.py ging   # normals, occlusion, incision seam, section
python3 f_paths.py                                           # nerves, needle path, measured clearances
python3 g_glb.py && python3 h_upper.py
cp site.json $ROOT/src/data/site.json && cp section.png $ROOT/public/models/section.png
cd $ROOT && node scripts/compress-models.mjs $WORK/glb public/models
