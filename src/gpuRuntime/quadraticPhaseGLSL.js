import { INTEGER_PHASE_GLSL } from './integerPhaseGLSL.js';
// Native Signal 2D grids have integer sample coordinates. Evaluate their
// quadratic phase modulo one cycle with integer arithmetic, then convert only
// the bounded phase to Float32. Fractional centers/rotation/rates are already
// included in the six Float64-prepared coefficients. No CPU image/fallback.
// uvec2 stores the low/high words of a 64-bit binary fraction.
export const QUADRATIC_PHASE_GLSL = `
${INTEGER_PHASE_GLSL}
uniform uvec2 u_cycles_xx;
uniform uvec2 u_cycles_xy;
uniform uvec2 u_cycles_yy;
uniform float u_tail_xx,u_tail_xy,u_tail_yy;
uvec2 quadraticPhaseWords(ivec2 point) {
    int x = point.x, y = point.y;
    uvec2 alongX = phaseAdd(phaseMultiply(u_cycles_xx,x),phaseMultiply(u_cycles_xy,y));
    alongX = phaseMultiply(phaseAdd(alongX,u_cycles_x),x);
    uvec2 alongY = phaseMultiply(phaseAdd(phaseMultiply(u_cycles_yy,y),u_cycles_y),y);
    return phaseAdd(phaseAdd(alongX,alongY),u_cycles_constant);
}
float quadraticPhaseTail(vec2 point) {
    float quadratic = u_tail_xx*point.x*point.x + u_tail_xy*point.x*point.y + u_tail_yy*point.y*point.y;
    return linearPhaseTail(point) + quadratic*3.4061215800865545e-19;
}
float quadraticHalfPhaseSineSquared(ivec2 point, float scale) {
    return scaledHalfPhaseSineSquared(quadraticPhaseWords(point), quadraticPhaseTail(vec2(point)), scale);
}
vec2 quadraticPhasor(ivec2 point) {
    return fractionalTurnPhasor(quadraticPhaseWords(point), quadraticPhaseTail(vec2(point)));
}
`;
