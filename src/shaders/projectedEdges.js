import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

// Common grid and signed edge comparison for midpoint apertures and
// finite strips. Each shape supplies its own boundary weighting rule.
export const PROJECTED_EDGES_GLSL = `#version 300 es
precision highp float;
precision highp int;

uniform float u_amplitude;
uniform ivec2 u_latticeOrigin, u_latticeNormal;
uniform ivec4 u_centerU, u_centerV;
uniform ivec4 u_cos, u_sin;
uniform ivec4 u_left, u_right, u_bottom, u_top;
uniform vec4 u_projectionTail, u_edgeTail;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform highp sampler2D u_texXIndices;
uniform highp sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

struct Position { ivec4 whole; float tail; };

// uploadDigits packs a coefficient or edge into four signed integers
// and a trailing fraction. Carry after subtracting the edge and keep
// units of 2^-54 until a smooth transition needs a distance in pixels.
float signedDistance(ivec4 d, float tail) {
    d.z += (d.w + 8192) >> 14;
    d.y += (d.z + 8192) >> 14;
    d.x += (d.y + 8192) >> 14;
    d.yzw = ((d.yzw + 8192) & 16383) - 8192;
    return dot(vec4(d), vec4(4398046511104.0, 268435456.0, 16384.0, 1.0)) + tail;
}

float fieldValue(Position u, Position v);

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0); return;
    }
    ivec2 pos = ivec2(dataX, dataY);
    int x = int(texelFetch(u_texXIndices, pos, 0).r) - u_latticeOrigin.x;
    int y = int(texelFetch(u_texYIndices, pos, 0).r) - u_latticeOrigin.y;
    int a = u_latticeNormal.x * x + u_latticeNormal.y * y;
    int b = u_latticeNormal.x * y - u_latticeNormal.y * x;
    vec2 tail = vec2(a,b) * u_projectionTail.x + vec2(b,-a) * u_projectionTail.y - u_projectionTail.zw;
    float value = fieldValue(Position(a * u_cos + b * u_sin - u_centerU, tail.x),
                             Position(b * u_cos - a * u_sin - u_centerV, tail.y));
    outColor = vec4(value, value, 0.0, 1.0);
}
`;
