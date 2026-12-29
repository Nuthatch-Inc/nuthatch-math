// The forward and inverse transforms use the same projection directions.
// Only angles below 90° need storage. Reflect the others and supply the
// right angle exactly so a ray on a cell edge stays on the same side.
export const PROJECTION_NORMAL_GLSL = `
uniform vec4 u_normals[180];
vec2 projectionNormal(int row, int views) {
    if (2 * row == views) return vec2(0.0, 1.0);
    int k = min(row, views - row);
    vec4 pair = u_normals[k / 2];
    vec2 n = (k & 1) == 0 ? pair.xy : pair.zw;
    return k == row ? n : vec2(-n.x, n.y);
}
`;

// Two directions per vec4 fit all 720 views within the fragment uniform
// budget. Each linked program keeps its own settings across draws. A new
// program after context restoration starts without an uploaded table.
const viewCounts = new WeakMap();

export function setProjectionNormals(gl, program, views) {
  if (viewCounts.get(program) === views) return;
  const pairs = new Float32Array(4 * Math.ceil(views / 4));
  for (let k = 0; 2 * k < views; k++) {
    const angle = Math.PI * k / views;
    pairs[2 * k] = Math.cos(angle);
    pairs[2 * k + 1] = Math.sin(angle);
  }
  gl.uniform4fv(program.locs['u_normals[0]'], pairs);
  viewCounts.set(program, views);
}
