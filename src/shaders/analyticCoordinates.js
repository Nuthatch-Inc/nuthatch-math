// addAnalyticTerm places a virtual square viewport around the logical region.
// Its X origin uses floor; VS_QUAD reverses Y, so the UV-side Y offset must use
// ceil. Half-pixel offsets otherwise lose/duplicate rows for mixed-parity shapes.
export const ANALYTIC_DATA_OFFSETS_GLSL = `
    float offsetX = floor((u_maxDim - u_dimX) * 0.5);
    float offsetY = ceil((u_maxDim - u_dimY) * 0.5);
`;
