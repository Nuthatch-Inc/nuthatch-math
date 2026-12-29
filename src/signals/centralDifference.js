/** (next - previous)/2, retaining subnormals and avoiding finite-result overflow. */
export function centralDifference(next, previous) {
  const difference = next - previous;
  return Number.isFinite(difference) ? difference / 2 : next / 2 - previous / 2;
}
