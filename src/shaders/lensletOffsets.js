// Coordinates relative to the nearest lens center. In hexagonal packing
// the nearest center may be on either of the two adjacent rows.
export const LENSLET_OFFSETS_GLSL = `
vec2 lensletOffset(float col, float row, float pitch, bool hexagonal) {
  float halfExtent = pitch * 0.5;
  float lx = mod(mod(col, pitch) + pitch, pitch) - halfExtent;
  float ly = mod(mod(row, pitch) + pitch, pitch) - halfExtent;
  if (hexagonal) {
    float rowPitch = pitch * sqrt(3.0) * 0.5;
    float lowerRow = floor(row / rowPitch - 0.5);
    float offset = mod(lowerRow, 2.0) * halfExtent;
    lx = mod(col - offset, pitch) - halfExtent;
    ly = row - (lowerRow + 0.5) * rowPitch;
    vec2 next = vec2(mod(col - (halfExtent - offset), pitch) - halfExtent, ly - rowPitch);
    if (length(next) < length(vec2(lx, ly))) { lx = next.x; ly = next.y; }
  }
  return vec2(lx, ly);
}
`;
