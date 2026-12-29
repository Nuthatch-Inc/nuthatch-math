# Eigenvectors for the fractional Fourier transform

The [fractional Fourier transform](../../src/signals/transforms/frftBasis.js)
in Chirplet and the Nuthatch Math Library uses [tridiagonal.mjs](tridiagonal.mjs)
to compute its basis. The transform separates the matrix into even and odd
parts. The solver computes the eigenvectors of each part.

A separate Codex agent derived
the recurrence below from shifted QR and wrote the module without opening
the existing solver, Numerical Recipes, or other source code. Search results
displayed textbook pseudocode for implicit bulge chasing. This module uses
an explicit factorization and recovers the diagonal through a telescoping sum.

## Run the checks

From the package root, run

```sh
node methods/tridiagonal/check.mjs
```

[check.mjs](./check.mjs) times the solver separately from verification. For
each matrix T it checks every eigenpair and every pair of columns of V.
**Residual** is the largest Euclidean length of T v − λ v, divided by the
largest absolute matrix entry. For the zero matrix the divisor is one.
**Orthogonality** is the largest absolute entry of VᵀV − I. Both checks
allow 16 n times JavaScript's machine epsilon to account for accumulating
roundoff in rotations and dot products. These are regression thresholds.

The constant-band example has diagonal 2 and adjacent entries −1. For
θ = kπ/(n+1), k = 1 through n, the sine addition formula gives eigenvalue
2 − 2 cos θ and normalized entries √(2/(n+1)) sin(jθ), j = 1 through n.
The check compares every entry up to the sign of the column. Other cases
cover exact splits, repeated and clustered eigenvalues, signed links,
different scales, invalid inputs and overflow.

The Harper cases use the periodic operator with diagonal 2 cos(2πj/N)
and a unit link to each neighbor. This is S + 4I in
[Candan, Kutay and Ozaktas, equations 16 and 19](https://www.ee.bilkent.edu.tr/~haldun/publications/ozaktas166.pdf#page=4).
Reflection pairs positions j and N − j. Normalized sums and differences
give separate even and odd blocks. A fixed position couples to its adjacent
pair with weight √2. For odd N the two members of the last pair are neighbors,
which adds +1 or −1 to that pair's diagonal. The checks use both parities
at periods 255 and 2,048. The largest block has 1,025 rows.

## Interface and limits

`diagonalize(diagonal, offDiagonal)` takes n finite real diagonal entries
and one entry for each of the n − 1 symmetric links between consecutive
rows. Two empty arrays give an empty result. The function copies its inputs.
It returns `{ values, vectors }` as two Float64Arrays. Entry i of the vector
for `values[j]` is `vectors[j * n + i]`. The caller chooses the ordering.
Vector signs are arbitrary. Repeated eigenvalues admit multiple bases.

The calculation targets small errors relative to the matrix scale. Tiny
eigenvalues can have large relative errors, and individual vectors in a
tight cluster can be sensitive to small perturbations. Very small entries
within one block can underflow. The solver throws on nonfinite inputs,
inconsistent lengths, failed convergence or an overflowing output. The
checks exercise this module in Node. They do not establish transform
ordering, browser performance or caller compatibility.

## Derivation

Write T − μI = QR. The next matrix is RQ + μI = QᵀTQ. Each step preserves
symmetry and eigenvalues in exact arithmetic. The product V of successive
Q factors starts at the identity. When the new matrix becomes diagonal,
the columns of V are the eigenvectors. See
[Leite, Saldanha and Tomei, section 1](https://arxiv.org/abs/0807.0415)
for the Wilkinson shift and examples where convergence is quadratic.

The shift μ is the eigenvalue of the trailing 2 × 2 block nearest its last
diagonal entry z. For the other diagonal entry a and link b, set h = (a − z)/2.
Rationalizing the quadratic formula gives
μ = z − sign(h) b²/(|h| + hypot(h,b)), choosing sign(0) = 1.
The code subtracts z first and then adds the correction to each pivot.

Let d and e denote the diagonal and links of the active block. At row k the
current pivot x begins at d[0] − μ. Use a rotation G with columns (c,s)
and (−s,c), where r = hypot(x,e[k]), c = x/r and s = e[k]/r. Multiplication
on the left by Gᵀ takes the pair (x,e[k]) to (r,0). The next column contains
the pair (p,q) with p = c_previous e[k] and q = d[k+1] − μ. Use 1 for the
first previous cosine. The rotated pair gives the superdiagonal u of R
and the next pivot.

```text
u      = c p + s q
x_next = c q − s p
```

Q is the product of the rotations in row order. Its diagonal entry k is
c_previous c and the entry directly below is s. All lower entries in
that column vanish. Thus each updated link is s times the next pivot
of R after elimination. The last pivot keeps its sign. These entries of Q
also explain why the second superdiagonal of R can be discarded.

The updated diagonal is μ + c_previous x + s u. Inverting the previous
rotation gives c_previous x = d[k] − μ − s_previous u_previous.
With w = s u, the new diagonal is therefore d[k] + w − w_previous.
Set w to zero at both outer boundaries. This cancellation avoids adding a
large shift back to each entry.

## Convergence and cost

Exact zero links split the input into blocks. Each block is scaled by a
power of two based on its largest entry. A sweep works on the last connected
part of that block. A link is set to zero once its magnitude falls below
or equals the larger of the smallest normal double and machine epsilon
times the sum of the magnitudes of its two neighboring diagonals. Once the
last row separates, its diagonal is accepted as an eigenvalue. The safety
limit is 64 sweeps per row on average over each original block.

For m active rows, one sweep needs O(m) work on the bands and O(nm)
work to rotate the columns of V. A left-to-right sweep can extend column
k's support toward larger row numbers by at most one row, so the code
skips guaranteed zeros. The full solve costs O(n³) time and O(n²) storage,
including the output. See
[Advanced Linear Algebra, subsection 10.3.6](https://www.cs.utexas.edu/~flame/laff/alaff-beta/chapter10-qr-complete-algorithm.html)
for the general principles of splitting blocks and accumulating vectors.
