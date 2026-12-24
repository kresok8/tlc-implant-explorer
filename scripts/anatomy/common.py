import numpy as np, os, json, time
RAW=os.path.join(os.path.dirname(os.path.abspath(__file__)),"raw")
def raw(n):
    return np.fromfile(f"{RAW}/{n}.pos",np.float32).reshape(-1,3).astype(np.float64), np.fromfile(f"{RAW}/{n}.idx",np.uint32).reshape(-1,3).astype(np.int64)
LOWER=[31,32,33,34,35,36,37,38,41,42,43,44,45,47,48]
UPPER=[11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28]
nrm=lambda v: v/np.linalg.norm(v)
