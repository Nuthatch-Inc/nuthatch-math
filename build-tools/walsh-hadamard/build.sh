#!/bin/sh
# Rebuild the freestanding Walsh transform from the package source.
# Use Emscripten's LLVM tools or set WASM_CLANG to a wasm32 clang with wasm-ld.
set -eu
cd "$(dirname "$0")/../.."
compiler=${WASM_CLANG:-"$(em-config LLVM_ROOT)/clang"}
"$compiler" --target=wasm32 -std=c11 -O3 -nostdlib -ffp-contract=off \
  -Wl,--no-entry,--export=walsh,--export=__heap_base,--strip-all,-z,stack-size=0 \
  build-tools/walsh-hadamard/walsh.c -o src/signals/transforms/walshHadamard.wasm
