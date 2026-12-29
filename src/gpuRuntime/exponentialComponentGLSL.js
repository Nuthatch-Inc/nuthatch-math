// DANGEROUS ALTERNATIVE CODEPATH: Float32 counterpart of complexExponential.js.
// Required for GPU-resident pointwise operations; parity-tested against Float64.
// Remove if the execution backends share one compiled numerical implementation.
export const EXPONENTIAL_COMPONENT_GLSL = `
float exponentialComponent(float logMagnitude, float factor, float magnitude) {
    highp uint bits = floatBitsToUint(factor);
    highp uint absolute = bits & 0x7fffffffu;
    if (absolute == 0u || logMagnitude == 0.0) return factor;
    float product = magnitude * factor;
    highp uint productBits = floatBitsToUint(product) & 0x7fffffffu;
    if (productBits >= 0x00800000u && productBits < 0x7f800000u) return product;
    if (isnan(logMagnitude) || isnan(factor)) return product;

    // A component may survive even if exp() overflows or the GPU flushes
    // subnormal arithmetic. Keep the significands normal and scale once.
    highp uint signBit = bits & 0x80000000u;
    if (logMagnitude > 200.0) return uintBitsToFloat(signBit | 0x7f800000u);
    if (logMagnitude < -200.0) return uintBitsToFloat(signBit);
    bool subnormal = absolute < 0x00800000u;
    float significand = subnormal ? float(absolute) : uintBitsToFloat((absolute & 0x007fffffu) | 0x3f800000u);
    highp int exponent = subnormal ? -149 : int(absolute >> 23u) - 127;
    highp int k = int(floor(logMagnitude * 1.4426950408889634));
    // Split ln(2) so k*ln(2) does not erase the small remainder.
    float remainder = (logMagnitude - float(k) * 0.693145751953125) - float(k) * 1.4286068203094172e-6;
    highp uint scaled = floatBitsToUint(significand * exp(remainder));
    highp int biased = int(scaled >> 23u) + exponent + k;
    highp uint fraction = scaled & 0x007fffffu;
    if (biased >= 255) return uintBitsToFloat(signBit | 0x7f800000u);
    if (biased > 0) return uintBitsToFloat(signBit | (uint(biased) << 23u) | fraction);
    if (biased < -23) return uintBitsToFloat(signBit);
    float units = uintBitsToFloat(fraction | 0x3f800000u) * exp2(float(biased + 22));
    return uintBitsToFloat(signBit | uint(roundEven(units)));
}
`;
