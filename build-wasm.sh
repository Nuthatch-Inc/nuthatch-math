#!/bin/sh
# Emscripten 4.0.23. A standalone module uses the same binary in Node, pages
# and workers. Growth is enabled because each transform length needs a plan.
set -eu
cd "$(dirname "$0")"
mkdir -p wasm
emcc vendor/kissfft/kiss_fft.c -O3 -DNDEBUG -Dkiss_fft_scalar=double \
  --no-entry -sSTANDALONE_WASM=1 -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=131072 \
  -sFILESYSTEM=0 -sEXPORTED_FUNCTIONS='["_kiss_fft_alloc","_kiss_fft","_kiss_fft_cleanup","_malloc","_free"]' \
  -o wasm/kissfft.wasm
