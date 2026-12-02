/* JEEForge v8.3 chapter notes — Mathematics. Summaries built on derivations (no formula lists).
   Written with AI for JEEForge; teacher check pending (HANDOFF). Keys = official chapter ids (jf-syllabus.js). */
window.JF_DOCNOTES = window.JF_DOCNOTES || {};
Object.assign(window.JF_DOCNOTES, {
'm-sets': `## Sets
Union, intersection, complement and difference; Venn diagrams make counting easy: $n(A\\cup B) = n(A) + n(B) - n(A\\cap B)$ — each common element would otherwise be counted twice.

## Relations
A relation on $A$ is a subset of $A\\times A$. With $n$ elements there are $2^{n^2}$ relations. Equivalence = reflexive + symmetric + transitive; it splits the set into classes.

## Functions
Each input has exactly one output.
- One-one: $f(a)=f(b) \\Rightarrow a=b$ (check: strictly monotonic, or horizontal line test).
- Onto: range = codomain.
- Number of functions from $m$ to $n$ elements: $n^m$; one-one: $^nP_m$.
**Domain and range:** find where the expression is defined (no division by zero, even roots of non-negatives, logs of positives), then solve $y = f(x)$ for $x$.
**Inverse** exists only for bijections; graph of $f^{-1}$ is the mirror image in $y = x$.

Tip: $[x]$ (greatest integer) and $\\{x\\}$ (fractional part) graphs are worth sketching before solving.`,

'm-complex-quad': `## Complex numbers
$z = x + iy = r(\\cos\\theta + i\\sin\\theta) = re^{i\\theta}$. Multiplying multiplies moduli and adds arguments — that is why $z^n = r^ne^{in\\theta}$ (De Moivre).
$|z_1 + z_2| \\le |z_1| + |z_2|$ (triangle inequality). $z\\bar z = |z|^2$.
**Cube roots of unity:** $\\omega^3 = 1$ and $1 + \\omega + \\omega^2 = 0$ (sum of roots of $z^3 - 1 = 0$ minus the root 1).
Loci: $|z - a| = r$ is a circle; $|z - a| = |z - b|$ the perpendicular bisector.

## Quadratic equations
Completing the square on $ax^2 + bx + c = 0$:
1. $x^2 + \\dfrac ba x = -\\dfrac ca$.
2. Add $\\dfrac{b^2}{4a^2}$: $\\left(x + \\dfrac{b}{2a}\\right)^2 = \\dfrac{b^2 - 4ac}{4a^2}$.
3. $x = \\dfrac{-b \\pm\\sqrt{b^2-4ac}}{2a}$.
The discriminant $D$ decides real/equal/complex roots. Sum $= -b/a$, product $= c/a$.

## Location of roots
For both roots greater than $k$: $D \\ge 0$, $af(k) > 0$, and $-\\dfrac{b}{2a} > k$.

Tip: A quadratic is always positive iff $a > 0$ and $D < 0$.`,

'm-matrices': `## Matrices
Multiplication is row-by-column, so $AB \\ne BA$ in general. $(AB)^T = B^TA^T$, $(AB)^{-1} = B^{-1}A^{-1}$.

## Determinants
Expanding along a row; properties: swapping rows changes sign, two equal rows give 0, adding a multiple of one row to another changes nothing. $|AB| = |A||B|$, $|kA| = k^n|A|$ for order $n$.
Area of a triangle $= \\tfrac12\\left|\\begin{smallmatrix}x_1&y_1&1\\\\x_2&y_2&1\\\\x_3&y_3&1\\end{smallmatrix}\\right|$.

## Inverse
$A\\,\\text{adj}A = |A|I$, so $A^{-1} = \\dfrac{\\text{adj}A}{|A|}$ when $|A| \\ne 0$. Also $|\\text{adj}A| = |A|^{n-1}$.

## Linear equations $AX = B$
- $|A| \\ne 0$: unique solution $X = A^{-1}B$ (Cramer's rule).
- $|A| = 0$ and $(\\text{adj}A)B \\ne 0$: no solution.
- $|A| = 0$ and $(\\text{adj}A)B = 0$: infinitely many or none (check).

Tip: A homogeneous system has a non-trivial solution only when $|A| = 0$.`,

'm-pnc': `## Counting principle
If one job can be done in $m$ ways and the next in $n$, both in $mn$ ways (and either in $m + n$).

## Permutations
Arranging $r$ of $n$ distinct things: $n(n-1)\\cdots(n-r+1) = \\dfrac{n!}{(n-r)!}$. With repeats: $\\dfrac{n!}{p!q!\\cdots}$. In a circle: $(n-1)!$ (rotations are the same).

## Combinations
Choosing ignores order, so divide by the $r!$ orders: $^nC_r = \\dfrac{n!}{r!(n-r)!}$. Pascal: $^nC_r + {}^nC_{r-1} = {}^{n+1}C_r$ (the last item is either in or out).

## Useful models
- Identical objects into distinct boxes: stars and bars, $^{n+r-1}C_{r-1}$.
- Derangements: $D_n = n!\\left(1 - \\tfrac1{1!} + \\tfrac1{2!} - \\cdots\\right)$.
- Divisors of $p^aq^b$: $(a+1)(b+1)$.

Tip: "At least one" is easier as total minus none.`,

'm-binomial': `## The expansion
$(x + a)^n = \\sum_{r=0}^{n} {}^nC_r x^{n-r}a^r$: each term picks $a$ from $r$ of the $n$ brackets, which can be done in $^nC_r$ ways.
General term $T_{r+1} = {}^nC_rx^{n-r}a^r$.

## Finding a term
For the term with $x^k$ (or the constant term), write the power of $x$ in $T_{r+1}$ and set it equal to $k$.

## Greatest coefficient and term
Middle term(s): $n$ even → one middle term $T_{n/2+1}$; odd → two. Greatest term: compare $\\dfrac{T_{r+1}}{T_r} \\ge 1$.

## Sums of coefficients
Put $x = 1$: $\\sum {}^nC_r = 2^n$. Put $x = -1$: alternating sum is 0, so even and odd coefficients each sum to $2^{n-1}$. Differentiate and put $x = 1$: $\\sum r\\,{}^nC_r = n2^{n-1}$.

Tip: Remainders like $7^{100} \\bmod 48$: write $7^2 = 49 = 48 + 1$ and expand.`,

'm-sequences': `## Arithmetic progression
$a_n = a + (n-1)d$. Sum: write the series forwards and backwards and add — each pair gives $2a + (n-1)d$, so $S_n = \\tfrac n2[2a + (n-1)d]$.

## Geometric progression
$a_n = ar^{n-1}$. Subtract $rS_n$ from $S_n$: $S_n = a\\dfrac{1 - r^n}{1 - r}$; for $|r|<1$ the infinite sum is $\\dfrac{a}{1-r}$.

## Means
AM $\\ge$ GM $\\ge$ HM for positive numbers, equality when all are equal. For two numbers $G^2 = AH$. AM–GM is the quickest way to find minimum values.

## Special sums
$\\sum k = \\dfrac{n(n+1)}{2}$, $\\sum k^2 = \\dfrac{n(n+1)(2n+1)}{6}$, $\\sum k^3 = \\left(\\dfrac{n(n+1)}{2}\\right)^2$.
**Method of differences:** if the differences of the terms form an AP or GP, write $T_n$ as a sum and add.
**AGP:** multiply by $r$ and subtract, as for a GP.

Tip: Three numbers in AP: take $a-d, a, a+d$; in GP: $a/r, a, ar$.`,

'm-calculus-diff': `## Limits
Standard results come from the geometry of the unit circle: $\\lim_{x\\to0}\\dfrac{\\sin x}{x} = 1$. Also $\\lim (1 + x)^{1/x} = e$, $\\lim \\dfrac{e^x - 1}{x} = 1$. For $0/0$ or $\\infty/\\infty$: factor, rationalise, use expansions or L'Hôpital.

## Continuity and differentiability
Continuous at $a$: left limit = right limit = $f(a)$. Differentiable: left and right derivatives agree. Differentiable ⇒ continuous, not the other way ($|x|$ at 0 has a corner).

## Derivatives from first principles
$f'(x) = \\lim_{h\\to0}\\dfrac{f(x+h) - f(x)}{h}$. Example: $\\dfrac{d}{dx}\\sin x = \\lim \\dfrac{2\\cos(x + h/2)\\sin(h/2)}{h} = \\cos x$.
Chain rule, implicit differentiation, logarithmic differentiation (for $x^x$), parametric $\\dfrac{dy}{dx} = \\dfrac{dy/dt}{dx/dt}$.

## Applications
- Tangent slope $f'(a)$; normal slope $-1/f'(a)$.
- Increasing where $f' > 0$.
- Maxima/minima: $f' = 0$, then $f'' < 0$ (max) or $f'' > 0$ (min).
- Rolle's and mean value theorems: some $c$ has $f'(c) = \\dfrac{f(b) - f(a)}{b - a}$.

Tip: For $\\lim f^g$ of the form $1^\\infty$, use $e^{\\lim g(f-1)}$.`,

'm-integrals': `## Integration undoes differentiation
Reverse every derivative you know. Methods:
- **Substitution:** spot an inner function and its derivative.
- **By parts:** from $(uv)' = u'v + uv'$, $\\int uv' = uv - \\int u'v$. Choose $u$ by ILATE (inverse trig, log, algebraic, trig, exponential).
- **Partial fractions** for rational functions.
- Standard forms: $\\int \\dfrac{dx}{x^2 + a^2} = \\dfrac1a\\tan^{-1}\\dfrac xa$, etc.

## Definite integrals
Fundamental theorem: $\\int_a^b f = F(b) - F(a)$.
King's property: $\\int_a^b f(x)dx = \\int_a^b f(a + b - x)dx$ — add the two forms to simplify symmetric integrals.
Odd functions on $[-a, a]$ give 0; even give twice the half.

## Area
Area between curves $= \\int (y_{top} - y_{bottom})\\,dx$. Sketch first to find limits and which curve is on top.

Tip: $\\int_0^{\\pi/2}\\dfrac{\\sin^n x}{\\sin^n x + \\cos^n x}dx = \\dfrac\\pi4$ by King's property.`,

'm-de': `## Order and degree
Order = highest derivative; degree = its power once the equation is free of radicals and fractions in derivatives.

## Solving
- **Separable:** $\\dfrac{dy}{dx} = f(x)g(y) \\Rightarrow \\int\\dfrac{dy}{g(y)} = \\int f(x)dx$.
- **Homogeneous** ($dy/dx = F(y/x)$): put $y = vx$, then it separates.
- **Linear:** $\\dfrac{dy}{dx} + Py = Q$. Multiply by $e^{\\int P dx}$ (the integrating factor) so the left side becomes $\\dfrac{d}{dx}(y\\,e^{\\int P})$; then $y\\,\\text{IF} = \\int Q\\,\\text{IF}\\,dx + C$.

## Forming equations
Differentiate as many times as there are arbitrary constants, then eliminate them.

## Growth and decay
$\\dfrac{dN}{dt} = kN \\Rightarrow N = N_0e^{kt}$ — population, radioactive decay, Newton's cooling.

Tip: Equations like $x\\,dy - y\\,dx$ hint at $d(y/x)$.`,

'm-coord': `## Straight lines
Slope $m = \\tan\\theta$. Forms: $y = mx + c$, point-slope, intercept $\\dfrac xa + \\dfrac yb = 1$, normal form. Distance of a point from $ax + by + c = 0$: $\\dfrac{|ax_1 + by_1 + c|}{\\sqrt{a^2+b^2}}$ (project onto the normal). Angle between lines: $\\tan\\theta = \\left|\\dfrac{m_1 - m_2}{1 + m_1m_2}\\right|$.

## Circle
$(x-h)^2 + (y-k)^2 = r^2$; general form centre $(-g, -f)$, $r = \\sqrt{g^2 + f^2 - c}$. A line touches when its distance from the centre equals $r$.

## Conics from their definitions
- **Parabola:** distance from focus = distance from directrix: $y^2 = 4ax$.
- **Ellipse:** sum of distances to foci = $2a$: $\\dfrac{x^2}{a^2} + \\dfrac{y^2}{b^2} = 1$, $b^2 = a^2(1 - e^2)$.
- **Hyperbola:** difference = $2a$: $b^2 = a^2(e^2 - 1)$.
Tangents: replace $x^2 \\to xx_1$, $y^2 \\to yy_1$, $x \\to \\tfrac{x + x_1}{2}$. Condition of tangency for $y = mx + c$: parabola $c = a/m$, ellipse $c^2 = a^2m^2 + b^2$.

Tip: Parametric points ($at^2, 2at$), ($a\\cos\\theta, b\\sin\\theta$) make chord and normal problems easy.`,

'm-3d': `## Direction
Direction cosines $l, m, n$ satisfy $l^2 + m^2 + n^2 = 1$. Angle between lines: $\\cos\\theta = l_1l_2 + m_1m_2 + n_1n_2$.

## Lines
Through point $\\vec a$ along $\\vec b$: $\\vec r = \\vec a + \\lambda\\vec b$.
Shortest distance between skew lines: the common perpendicular is along $\\vec b_1\\times\\vec b_2$, so $d = \\dfrac{|(\\vec a_2 - \\vec a_1)\\cdot(\\vec b_1\\times\\vec b_2)|}{|\\vec b_1\\times\\vec b_2|}$. Lines meet if this is 0.

## Planes
Normal $\\vec n$ through $\\vec a$: $(\\vec r - \\vec a)\\cdot\\vec n = 0$, i.e. $ax + by + cz = d$. Distance of a point: $\\dfrac{|ax_1 + by_1 + cz_1 - d|}{\\sqrt{a^2+b^2+c^2}}$. Angle between a line and a plane uses $\\sin\\theta$.

Tip: The image of a point in a plane: move twice the distance along the normal.`,

'm-vectors': `## Products
Dot: $\\vec a\\cdot\\vec b = |a||b|\\cos\\theta$ — a scalar; zero for perpendicular vectors. Projection of $\\vec a$ on $\\vec b$ $= \\dfrac{\\vec a\\cdot\\vec b}{|b|}$.
Cross: $|\\vec a\\times\\vec b| = |a||b|\\sin\\theta$, perpendicular to both; magnitude is the area of the parallelogram.

## Scalar triple product
$[\\vec a\\ \\vec b\\ \\vec c] = \\vec a\\cdot(\\vec b\\times\\vec c)$ = volume of the parallelepiped; zero means the three vectors are coplanar.

## Vector triple product
$\\vec a\\times(\\vec b\\times\\vec c) = (\\vec a\\cdot\\vec c)\\vec b - (\\vec a\\cdot\\vec b)\\vec c$ — it lies in the plane of $\\vec b$ and $\\vec c$.

## Section formula
Point dividing $AB$ in $m:n$: $\\dfrac{m\\vec b + n\\vec a}{m + n}$.

Tip: Unit vector along $\\vec a$: $\\vec a/|\\vec a|$; the angle bisector direction is $\\hat a + \\hat b$.`,

'm-stats-prob': `## Statistics
Mean, median, mode. Variance = mean of squares − square of mean: $\\sigma^2 = \\dfrac{\\sum x_i^2}{n} - \\bar x^2$. Adding a constant leaves $\\sigma$ unchanged; multiplying by $k$ multiplies $\\sigma$ by $|k|$.

## Probability
$P(A) = \\dfrac{\\text{favourable}}{\\text{total}}$ for equally likely outcomes. $P(A\\cup B) = P(A) + P(B) - P(A\\cap B)$.
**Conditional:** $P(A|B) = \\dfrac{P(A\\cap B)}{P(B)}$. Independent: $P(A\\cap B) = P(A)P(B)$.
**Total probability and Bayes:** split by cases $E_i$: $P(A) = \\sum P(E_i)P(A|E_i)$, and $P(E_i|A) = \\dfrac{P(E_i)P(A|E_i)}{P(A)}$.

## Binomial distribution
$n$ independent trials with success $p$: $P(X = r) = {}^nC_rp^rq^{n-r}$ (choose which trials succeed). Mean $np$, variance $npq$.

Tip: "At least one success" $= 1 - q^n$.`,

'm-trig': `## Building blocks
From the unit circle: $\\sin^2\\theta + \\cos^2\\theta = 1$. The addition formula $\\cos(A - B) = \\cos A\\cos B + \\sin A\\sin B$ comes from the distance between two points on the circle; all other compound, double and half-angle formulas follow from it.

## Transformations
Sum to product: $\\sin C + \\sin D = 2\\sin\\dfrac{C+D}{2}\\cos\\dfrac{C-D}{2}$ — useful for simplifying and solving.

## Equations
General solutions: $\\sin\\theta = \\sin\\alpha \\Rightarrow \\theta = n\\pi + (-1)^n\\alpha$; $\\cos\\theta = \\cos\\alpha \\Rightarrow 2n\\pi \\pm\\alpha$; $\\tan\\theta = \\tan\\alpha \\Rightarrow n\\pi + \\alpha$.

## Triangles
Sine rule $\\dfrac{a}{\\sin A} = 2R$ (from the circumcircle); cosine rule $a^2 = b^2 + c^2 - 2bc\\cos A$ (from coordinates).

## Inverse trig
Principal ranges matter: $\\sin^{-1}x + \\cos^{-1}x = \\dfrac\\pi2$; $\\tan^{-1}x + \\tan^{-1}y = \\tan^{-1}\\dfrac{x+y}{1-xy}$ when $xy < 1$.

Tip: Maximum of $a\\sin\\theta + b\\cos\\theta$ is $\\sqrt{a^2 + b^2}$.`
});
