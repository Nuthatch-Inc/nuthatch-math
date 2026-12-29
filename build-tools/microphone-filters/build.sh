#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
# KissFFT is the same BSD-3-Clause library already distributed with Chirplet.
# Keep the original __FILE__ text in the three KissFFT error messages. This
# lets a rebuild reproduce the shipped microphone binary after the source move.
emcc build-tools/microphone-filters/filters.c build-tools/microphone-filters/audio-analysis.c vendor/kissfft/kiss_fft.c \
  -fmacro-prefix-map=vendor/kissfft=build-tools/microphone-filters/kissfft \
  -Ivendor/kissfft -Dkiss_fft_scalar=double -O3 \
  -s STANDALONE_WASM=1 -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=131072 -s FILESYSTEM=0 \
  -s EXPORTED_FUNCTIONS='["_malloc","_free","_create_capture","_destroy_capture","_capture_input","_capture_output","_capture_confidence","_capture_lag","_capture_locked","_capture_strength","_capture_detail_retention","_process_capture","_energy_magnitudes","_create_decimator","_destroy_decimator","_decimator_push","_decimator_output","_create_piano","_destroy_piano","_piano_output","_process_piano"]' \
  --no-entry -o src/signals/microphone-filters.wasm
