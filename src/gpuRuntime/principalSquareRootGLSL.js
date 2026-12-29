// DANGEROUS ALTERNATIVE CODEPATH: GPU-resident Square Root and Power(0.5)
// avoid readback to principalSquareRootInto. Same scaled Cartesian definition;
// Float32 range/rounding apply. complex-root-contract-audit checks known roots
// and square-root-contract-audit covers the executor and canonical slices.
export const PRINCIPAL_SQUARE_ROOT_GLSL = `
vec2 principalSquareRoot(vec2 z) {
    // Classify before normalization: dividing an infinite component by itself
    // produces NaN. Bit classification also survives shader fast-math modes.
    highp uvec2 magnitudeBits = floatBitsToUint(z) & uvec2(0x7fffffffu);
    // A negative imaginary part below the arithmetic range still puts the
    // root on the lower side of the cut. Exactly -0 takes the upper side.
    bool belowCut = floatBitsToUint(z.y) > 0x80000000u;
    const highp uint infinityBits = 0x7f800000u;
    if (max(magnitudeBits.x, magnitudeBits.y) >= infinityBits) {
        float infinity = uintBitsToFloat(infinityBits);
        float missing = uintBitsToFloat(0x7fc00000u);
        if (magnitudeBits.y == infinityBits) return vec2(infinity, z.y);
        if (magnitudeBits.y > infinityBits) return vec2(missing);
        if (magnitudeBits.x > infinityBits) return vec2(missing, magnitudeBits.y == 0u ? 0.0 : missing);
        if (z.x > 0.0) return vec2(infinity, 0.0);
        return vec2(0.0, belowCut ? -infinity : infinity);
    }
    bool lift = max(magnitudeBits.x, magnitudeBits.y) < 0x3f800000u &&
        (subnormalComponent(magnitudeBits.x) || subnormalComponent(magnitudeBits.y));
    float imaginary = z.y;
    if (lift) z = scaleUp32(z);
    float scale = max(abs(z.x), abs(z.y));
    if (scale == 0.0) {
        return vec2(0.0);
    }
    // Stable Cartesian principal root: no subtraction of nearly equal terms
    // and no cos(pi/2) residue on the negative real axis.
    vec2 normalized = scaleComplex(z, scale);
    // sqrt(max finite Float32) < 2^64. This bound keeps Metal from combining
    // the radicals and overflowing or underflowing the product inside sqrt.
    float rootScale = min(sqrt(scale), 18446744073709551616.0);
    float major = rootScale * sqrt((length(normalized) + abs(normalized.r)) * 0.5);
    // Keep 2 in the denominator: dividing then halving lost tiny components
    // on the tested WebGL backend even when the final result was representable.
    if (lift) major /= 65536.0;
    float minor = imaginary / (major + major);
    if (magnitudeBits.y != 0u && abs(minor) < 1e-36) {
        minor = scaleDown32(scaleUp32(imaginary) / (major + major));
    }
    return z.x >= 0.0 ? vec2(major, minor) : vec2(abs(minor), belowCut ? -major : major);
}
`;
