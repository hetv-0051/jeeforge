/* v8.1 (part 2) MORE question templates for the topics first filled by v81_numeric.js, so each topic can reach its
   target count (tools/qgen/targets.js) with different kinds of questions, not the same template with new numbers.
   Same rules: seeded, computed keys (rv:"calc"). */
const { pick, int, fmt, opts } = require('./lib');
const g = 9.8, G2 = {};

G2['p-wep|Motion in a vertical circle'] = (r, i) => {
  const R = pick(r, [0.5, 1, 1.5, 2, 2.5, 3, 4]), m = pick(r, [0.2, 0.5, 1, 2]);
  switch (i % 6) {
    case 0: { const h = 2.5 * R; return { q: `A small block slides without friction down a track that ends in a vertical loop of radius ${R} m. The least height above the bottom of the loop from which it must start to go round the loop is:`, ...opts(r, [h, 2 * R, 3 * R, 5 * R], 'm'), sol: `Top of loop needs v² = gR. Energy: mgh = mg(2R) + ½m(gR) ⇒ h = 2.5R = ${fmt(h)} m.`, con: 'Loop-the-loop: h_min = 5R/2', d: 'medium' }; }
    case 1: { const v = Math.sqrt(2 * g * R); return { q: `A bob on a string of length ${R} m is given just enough speed at the lowest point to reach the horizontal position (string horizontal). That speed is:`, ...opts(r, [v, Math.sqrt(g * R), Math.sqrt(5 * g * R), Math.sqrt(3 * g * R)], 'm/s'), sol: `½mv² = mgR ⇒ v = √(2gR) = ${fmt(v)} m/s.`, con: 'Energy conservation in a vertical circle', d: 'easy' }; }
    case 2: { const vb = Math.sqrt(5 * g * R); const vh = Math.sqrt(3 * g * R); return { q: `A bob moving in a vertical circle of radius ${R} m has the minimum speed needed at the bottom to just complete the circle. Its speed when the string is horizontal is:`, ...opts(r, [vh, vb, Math.sqrt(g * R), Math.sqrt(2 * g * R)], 'm/s'), sol: `v_b² = 5gR; at horizontal v² = v_b² − 2gR = 3gR ⇒ v = ${fmt(vh)} m/s.`, con: 'v² = v_b² − 2gh', d: 'medium' }; }
    case 3: { const Th = 3 * m * g; return { q: `A ${m} kg bob just completes a vertical circle on a light string. Tension in the string when it is horizontal is:`, ...opts(r, [Th, m * g, 6 * m * g, 2 * m * g], 'N'), sol: `At horizontal: T = mv²/R with v² = 3gR ⇒ T = 3mg = ${fmt(Th)} N.`, con: 'At the horizontal point, gravity is along the path: T = mv²/R', d: 'medium' }; }
    case 4: { const Tb = 6 * m * g; return { q: `A ${m} kg bob just completes a vertical circle on a string. Tension at the lowest point is:`, ...opts(r, [Tb, 5 * m * g, m * g, 3 * m * g], 'N'), sol: `v_b² = 5gR ⇒ T_b = mg + 5mg = 6mg = ${fmt(Tb)} N (T_top = 0).`, con: 'Critical case: T_bottom = 6mg, T_top = 0', d: 'medium' }; }
    default: { const v = Math.sqrt(4 * g * R); return { q: `A small ball is attached to a light RIGID rod of length ${R} m pivoted at one end. The minimum speed at the bottom to complete a vertical circle is:`, ...opts(r, [v, Math.sqrt(5 * g * R), Math.sqrt(g * R), Math.sqrt(2 * g * R)], 'm/s'), sol: `A rod can push, so the speed at the top may be zero: ½mv² = mg(2R) ⇒ v = √(4gR) = ${fmt(v)} m/s.`, con: 'Rod: v_top can be 0 ⇒ v_bottom = √(4gR)', d: 'hard' }; }
  }
};

G2['p-rotation|Centre of mass'] = (r, i) => {
  switch (i % 4) {
    case 0: { const L = pick(r, [30, 40, 60, 90]); const x = L / 3; return { q: `A uniform triangular plate has its vertices at (0, 0), (${L}, 0) and (0, ${L}) cm. Its centre of mass is at:`, ...opts(r, [`(${fmt(x)}, ${fmt(x)}) cm`, `(${fmt(L / 2)}, ${fmt(L / 2)}) cm`, `(${fmt(L / 4)}, ${fmt(L / 4)}) cm`, `(${fmt(2 * x)}, ${fmt(x)}) cm`]), sol: `Centroid = average of vertices = (${L}/3, ${L}/3) = (${fmt(x)}, ${fmt(x)}) cm.`, con: 'Uniform triangle: COM at the centroid', d: 'easy' }; }
    case 1: { const m1 = pick(r, [2, 3, 4]), m2 = pick(r, [1, 2, 5]), v1 = pick(r, [2, 3, 4]), v2 = pick(r, [-1, 1, 2, -2]); const v = (m1 * v1 + m2 * v2) / (m1 + m2); return { q: `Two particles of masses ${m1} kg and ${m2} kg move along a line with velocities ${v1} m/s and ${v2} m/s. The velocity of their centre of mass is:`, ...opts(r, [v, (v1 + v2) / 2, (m1 * v1 - m2 * v2) / (m1 + m2), m1 * v1 + m2 * v2], 'm/s'), sol: `v_cm = (m₁v₁ + m₂v₂)/(m₁ + m₂) = (${m1 * v1} + ${m2 * v2})/${m1 + m2} = ${fmt(v)} m/s.`, con: 'v_cm = Σmv / Σm', d: 'easy' }; }
    case 2: { const R = pick(r, [6, 9, 12, 15]); const y = 4 * R / (3 * Math.PI); return { q: `The centre of mass of a uniform semicircular plate (disc) of radius ${R} cm lies on its symmetry axis at a distance from the centre of:`, ...opts(r, [y, 2 * R / Math.PI, R / 2, 3 * R / 8], 'cm'), sol: `For a semicircular lamina y = 4R/3π = 4×${R}/(3π) = ${fmt(y)} cm. (A semicircular ring would be 2R/π.)`, con: 'Semicircular disc: 4R/3π; ring: 2R/π', d: 'medium' }; }
    default: { const M = pick(r, [2, 4, 6]), h = pick(r, [20, 45, 80]); const t = Math.sqrt(2 * h / g); return { q: `A shell is fired and explodes in mid-air into fragments. Ignoring air resistance, the centre of mass of the fragments:`, ...opts(r, ['continues along the original parabolic path', 'stops at the point of explosion', 'moves vertically upward', 'falls straight down at once']), sol: `The explosion is an internal force; only gravity acts externally, so the COM keeps the original parabola (M = ${M} kg, fall time from ${h} m ≈ ${fmt(t)} s is irrelevant).`, con: 'Internal forces do not change the motion of the COM', d: 'easy' }; }
  }
};

G2['p-rotation|Equilibrium of rigid bodies'] = (r, i) => {
  switch (i % 3) {
    case 0: { const W = pick(r, [100, 200, 300]), L = pick(r, [2, 4, 6]), F = W / 2; return { q: `A uniform rod of weight ${W} N and length ${L} m is held horizontal by two vertical strings at its ends. Tension in each string is:`, ...opts(r, [F, W, W / 4, 2 * W], 'N'), sol: `By symmetry each string supports half the weight: T = ${W}/2 = ${fmt(F)} N.`, con: 'ΣF = 0 with symmetry', d: 'easy' }; }
    case 1: { const L = pick(r, [4, 5, 6]), W = pick(r, [100, 200]), th = pick(r, [30, 45, 60]); const N2 = W / (2 * Math.tan(th * Math.PI / 180)); return { q: `A uniform ladder of weight ${W} N rests against a smooth vertical wall at ${th}° to the ground (rough ground). The normal force from the wall is:`, ...opts(r, [N2, W / 2, W * Math.tan(th * Math.PI / 180) / 2, W], 'N'), sol: `Moments about the foot: N_wall · L sin θ = W · (L/2) cos θ ⇒ N_wall = W/(2 tan θ) = ${fmt(N2)} N.`, con: 'Ladder: take moments about the foot', d: 'hard' }; }
    default: { const F = pick(r, [10, 20, 40]), d = pick(r, [0.2, 0.5, 1]); const tau = F * d; return { q: `Two equal and opposite parallel forces of ${F} N act on a rigid body ${d} m apart. The body is acted on by:`, ...opts(r, [`a couple of moment ${fmt(tau)} N·m (no net force)`, `a net force of ${2 * F} N`, 'nothing at all (equilibrium)', `a net force of ${F} N and no torque`]), sol: `Net force 0, torque = F × d = ${fmt(tau)} N·m: a couple produces rotation only.`, con: 'Equilibrium needs ΣF = 0 AND Στ = 0', d: 'medium' }; }
  }
};

G2['p-matter|Thermal expansion and calorimetry'] = (r, i) => {
  switch (i % 2) {
    case 0: { const a = pick(r, [1.2e-5, 2e-5]), dT = pick(r, [50, 100]), A = pick(r, [1, 2]); const dA = 2 * a * dT * A * 1e4; return { q: `A metal plate of area ${A} m² (α = ${fmt(a, 2)} /K) is heated by ${dT} K. Its increase in area is:`, ...opts(r, [dA, dA / 2, dA * 1.5, dA / 1e4], 'cm²'), sol: `ΔA = 2αAΔT = 2×${fmt(a, 2)}×${A}×${dT} m² = ${fmt(dA)} cm².`, con: 'Area expansion β = 2α', d: 'easy' }; }
    default: { const m = pick(r, [5, 10, 20]), tw = pick(r, [30, 40, 50]), mw = pick(r, [100, 200, 500]); const melt = mw * 4.2 * tw / 334; const ok = melt >= m; return { q: `${m} g of ice at 0 °C is put into ${mw} g of water at ${tw} °C (L_f = 334 J/g, c = 4.2 J/g·K). Ignoring losses, the ice:`, ...opts(r, ok ? ['melts completely', 'only partly melts', 'does not melt at all', 'freezes the water'] : ['only partly melts', 'melts completely', 'does not melt at all', 'freezes the water']), sol: `Heat available from water cooling to 0 °C = ${mw}×4.2×${tw} = ${fmt(mw * 4.2 * tw)} J; heat to melt all ice = ${m}×334 = ${m * 334} J ⇒ ${ok ? 'enough: all ice melts' : 'not enough: part of the ice stays'}.`, con: 'Compare heat available with latent heat needed', d: 'medium' }; }
  }
};

G2['p-matter|Heat transfer: conduction, convection, radiation'] = (r, i) => {
  switch (i % 2) {
    case 0: { const k1 = pick(r, [1, 2]), k2 = pick(r, [3, 4]); const keq = 2 * k1 * k2 / (k1 + k2); return { q: `Two slabs of equal thickness and area with conductivities ${k1}k and ${k2}k are joined face to face (in series). Their equivalent conductivity is:`, ...opts(r, [`${fmt(keq)}k`, `${fmt((k1 + k2) / 2)}k`, `${k1 + k2}k`, `${fmt(k1 * k2 / (k1 + k2))}k`]), sol: `Series (equal thickness): k_eq = 2k₁k₂/(k₁ + k₂) = ${fmt(keq)}k.`, con: 'Thermal resistances in series add: R = L/(kA)', d: 'medium' }; }
    default: { const r1 = pick(r, [1, 2]), r2 = pick(r, [3, 4]), T1 = pick(r, [400, 600]), T2 = pick(r, [300, 200]); const ratio = (r1 * r1 * T1 ** 4) / (r2 * r2 * T2 ** 4); return { q: `Two black spheres of radii ${r1} cm and ${r2} cm are at ${T1} K and ${T2} K. Ratio of the power radiated (first : second) is:`, ...opts(r, [ratio, (r1 / r2) * (T1 / T2) ** 4, (r1 / r2) ** 2 * (T1 / T2) ** 2, (T1 / T2) ** 4], '', 3), sol: `P ∝ r²T⁴ ⇒ (${r1}/${r2})² × (${T1}/${T2})⁴ = ${fmt(ratio)}.`, con: 'P = σ(4πr²)T⁴', d: 'medium' }; }
  }
};

G2['p-experiments|Vernier callipers and screw gauge'] = (r, i) => {
  switch (i % 2) {
    case 0: { const msr = pick(r, [5, 8, 11]), v = int(r, 2, 8), z = pick(r, [3, -3, 4, -2]), lc = 0.01; const R = msr * 0.1 + v * lc - z * lc; return { q: `A vernier calliper of least count 0.01 cm has a zero error of ${z > 0 ? '+' : '−'}${Math.abs(z)} divisions. Main scale reads ${fmt(msr * 0.1)} cm and the ${v}th vernier division coincides. The corrected reading is:`, ...opts(r, [R, msr * 0.1 + v * lc + z * lc, msr * 0.1 + v * lc, msr * 0.1 + v * 0.1], 'cm'), sol: `Observed = ${fmt(msr * 0.1)} + ${v}×0.01 = ${fmt(msr * 0.1 + v * lc)} cm; corrected = observed − (${fmt(z * lc)}) = ${fmt(R)} cm.`, con: 'Subtract the zero error with its sign', d: 'medium' }; }
    default: { const n = pick(r, [50, 100]), p = pick(r, [0.5, 1]), turns = pick(r, [4, 6, 10]); const adv = turns * p; return { q: `A screw gauge has pitch ${p} mm and ${n} circular divisions. After ${turns} complete rotations of the cap, the spindle moves:`, ...opts(r, [adv, turns * p / n, n * p, turns / p], 'mm'), sol: `One rotation moves the spindle by one pitch: ${turns} × ${p} = ${fmt(adv)} mm.`, con: 'Pitch = distance moved per full rotation', d: 'easy' }; }
  }
};

G2['p-emi-ac|LR, RC and LC transients'] = (r, i) => {
  switch (i % 2) {
    case 0: { const E = pick(r, [6, 12, 24]), R = pick(r, [2, 3, 4, 6]); const I = E / R; return { q: `An inductor and a ${R} Ω resistor are connected in series to a ${E} V battery. The steady current reached after a long time is:`, ...opts(r, [I, 0, E * R, I / 2], 'A'), sol: `In steady state the ideal inductor acts as a plain wire: I = E/R = ${fmt(I)} A.`, con: 'LR circuit: I(t) = (E/R)(1 − e^(−Rt/L))', d: 'easy' }; }
    default: { const C = pick(r, [2, 5, 10]), V = pick(r, [10, 20, 50]); const U = 0.5 * C * 1e-6 * V * V * 1e3; return { q: `A ${C} μF capacitor is charged to ${V} V through a resistor. Energy stored in the capacitor at the end is:`, ...opts(r, [U, 2 * U, U / 2, C * V / 1000], 'mJ'), sol: `U = ½CV² = ½ × ${C}×10⁻⁶ × ${V}² J = ${fmt(U)} mJ (an equal amount is lost as heat in the resistor while charging).`, con: 'U = ½CV²', d: 'medium' }; }
  }
};

const AM = { H: 1, C: 12, N: 14, O: 16, Na: 23, S: 32, Cl: 35.5, Ca: 40, K: 39, Al: 27, Cu: 63.5, Zn: 65 };
const CPD2 = [['NaCl', { Na: 1, Cl: 1 }], ['urea, CO(NH₂)₂', { C: 1, O: 1, N: 2, H: 4 }], ['HNO₃', { H: 1, N: 1, O: 3 }], ['CaO', { Ca: 1, O: 1 }], ['Al₂O₃', { Al: 2, O: 3 }], ['NH₄Cl', { N: 1, H: 4, Cl: 1 }], ['Na₂CO₃', { Na: 2, C: 1, O: 3 }], ['CuSO₄', { Cu: 1, S: 1, O: 4 }], ['ZnO', { Zn: 1, O: 1 }], ['C₁₂H₂₂O₁₁', { C: 12, H: 22, O: 11 }], ['CH₃COOH', { C: 2, H: 4, O: 2 }], ['K₂SO₄', { K: 2, S: 1, O: 4 }]];
const mass2 = (f) => Object.entries(f).reduce((a, [e, n]) => a + AM[e] * n, 0);
G2['c-basic|Percentage composition, empirical and molecular formula'] = (r, i) => {
  if (i % 4 === 3) { const [name, f] = pick(r, CPD2); const els = Object.keys(f); const e = pick(r, els); const M = mass2(f); const p = AM[e] * f[e] / M * 100;
    return { q: `Mass percentage of ${e} in ${name} is (${els.map((x) => x + ' = ' + AM[x]).join(', ')}):`, ...opts(r, [p, AM[e] / M * 100, 100 / els.length, AM[e] * f[e] / (M - AM[e] * f[e]) * 100], '%'), sol: `Molar mass = ${M} g/mol; % ${e} = ${f[e]}×${AM[e]}/${M} × 100 = ${fmt(p)} %.`, con: '% element = (atoms × atomic mass / molar mass) × 100', d: 'easy' }; }
  switch (i % 3) {
    case 0: { const set = pick(r, [['CuSO₄·5H₂O', 249.5, 90], ['Na₂CO₃·10H₂O', 286, 180], ['MgSO₄·7H₂O', 246, 126], ['CaCl₂·2H₂O', 147, 36]]); const p = set[2] / set[1] * 100; return { q: `Percentage of water of crystallisation in ${set[0]} (molar mass ${set[1]} g/mol) is:`, ...opts(r, [p, set[2] / (set[1] - set[2]) * 100, 18 / set[1] * 100, 100 - p], '%'), sol: `Water mass = ${set[2]} g per ${set[1]} g ⇒ ${fmt(p)} %.`, con: '% water = mass of xH₂O / molar mass × 100', d: 'medium' }; }
    case 1: { const n = pick(r, [2, 3, 4]), M = 44 * n / n; const ratio = pick(r, [[2, 6, 1, 'C₂H₆O', 46], [3, 8, 1, 'C₃H₈O', 60], [2, 4, 2, 'C₂H₄O₂', 60]]); const [c, h, o, f, mm] = ratio; const mC = c * 12 / mm * 100; return { q: `On complete combustion, 1 mol of an organic compound gives ${c} mol CO₂ and ${h / 2} mol H₂O. Its molar mass is ${mm} g/mol and it contains oxygen. Its molecular formula is:`, ...opts(r, [f, `C${c}H${h}`, `C${c}H${h / 2}O`, `C${c + 1}H${h}O${o}`]), sol: `C atoms = ${c}, H atoms = 2×${h / 2} = ${h}. Mass of C + H = ${c * 12 + h} g ⇒ O = (${mm} − ${c * 12 + h})/16 = ${o} ⇒ ${f} (C = ${fmt(mC)} %).`, con: 'CO₂ gives carbon count, H₂O gives hydrogen count, the rest is oxygen', d: 'hard', _n: n + M }; }
    default: { const w = pick(r, [0.2, 0.3, 0.46]), co2 = pick(r, [0.44, 0.66, 0.88]); const pc = 12 / 44 * co2 / w * 100; if (pc > 100) return G2['c-basic|Percentage composition, empirical and molecular formula'](r, i + 3); return { q: `${w} g of an organic compound on combustion gave ${co2} g CO₂. The percentage of carbon in it is:`, ...opts(r, [pc, co2 / w * 100, 44 / 12 * co2 / w * 100, 12 / 44 * co2 * 100], '%'), sol: `Mass of C = (12/44) × ${co2} = ${fmt(12 / 44 * co2)} g ⇒ % C = ${fmt(12 / 44 * co2)}/${w} × 100 = ${fmt(pc)} %.`, con: '% C = (12/44) × (m_CO₂ / m) × 100', d: 'medium' }; }
  }
};

// reaction, reactant (name, molar mass, coefficient), product (name, molar mass, coefficient)
const RX = [['CH₄ + 2O₂ → CO₂ + 2H₂O', ['CH₄', 16, 1], ['O₂', 32, 2]], ['CH₄ + 2O₂ → CO₂ + 2H₂O', ['CH₄', 16, 1], ['H₂O', 18, 2]], ['2KClO₃ → 2KCl + 3O₂', ['KClO₃', 122.5, 2], ['O₂', 32, 3]],
  ['Fe₂O₃ + 3CO → 2Fe + 3CO₂', ['Fe₂O₃', 160, 1], ['Fe', 56, 2]], ['C + O₂ → CO₂', ['C', 12, 1], ['CO₂', 44, 1]], ['Mg + 2HCl → MgCl₂ + H₂', ['Mg', 24, 1], ['H₂', 2, 1]],
  ['C₃H₈ + 5O₂ → 3CO₂ + 4H₂O', ['C₃H₈', 44, 1], ['CO₂', 44, 3]], ['2Al + 6HCl → 2AlCl₃ + 3H₂', ['Al', 27, 2], ['H₂', 2, 3]], ['N₂ + 3H₂ → 2NH₃', ['H₂', 2, 3], ['NH₃', 17, 2]]];
G2['c-basic|Stoichiometry and limiting reagent'] = (r, i) => {
  if (i % 5 === 4) { const [eq, a, b] = pick(r, RX); const m = pick(r, [2, 4, 8, 10, 16, 24, 32, 48]); const nb = m / a[1] / a[2] * b[2]; const mb = nb * b[1];
    return { q: `Mass of ${b[0]} ${b[0] === 'O₂' && a[0] === 'CH₄' ? 'needed to burn' : 'formed from'} ${m} g of ${a[0]} (${eq}; molar masses ${a[0]} = ${a[1]}, ${b[0]} = ${b[1]} g/mol):`, ...opts(r, [mb, m / a[1] * b[1], mb * a[2] / b[2] * a[2] / b[2] === mb ? mb * 2 : mb * a[2] / b[2], mb / 2], 'g'), sol: `n(${a[0]}) = ${m}/${a[1]} = ${fmt(m / a[1])} mol ⇒ n(${b[0]}) = ${fmt(m / a[1])} × ${b[2]}/${a[2]} = ${fmt(nb)} mol ⇒ ${fmt(mb)} g.`, con: 'Use the mole ratio of the balanced equation', d: 'medium' }; }
  switch (i % 4) {
    case 0: { const m = pick(r, [10, 20, 25, 40]); const v = m / 100 * 22.7; return { q: `Volume of CO₂ at STP (22.7 L/mol, 1 bar, 273 K) obtained by heating ${m} g CaCO₃ completely is:`, ...opts(r, [v, m / 100 * 22.4 * 2, m / 44 * 22.7, m * 22.7 / 56], 'L'), sol: `n = ${m}/100 = ${fmt(m / 100)} mol CO₂ ⇒ V = ${fmt(m / 100)} × 22.7 = ${fmt(v)} L.`, con: 'Molar volume at STP (1 bar) = 22.7 L', d: 'easy' }; }
    case 1: { const mz = pick(r, [6.5, 13, 32.5]); const h2 = mz / 65 * 2; return { q: `Mass of hydrogen released when ${mz} g of zinc reacts with excess dilute HCl (Zn + 2HCl → ZnCl₂ + H₂; Zn = 65):`, ...opts(r, [h2, mz / 65, mz / 65 * 4, mz / 32.5], 'g'), sol: `n(Zn) = ${fmt(mz / 65)} mol = n(H₂) ⇒ ${fmt(h2)} g.`, con: '1 mol Zn gives 1 mol H₂', d: 'easy' }; }
    case 2: { const al = pick(r, [27, 54]), o2 = pick(r, [16, 32, 48, 96]); const nAl = al / 27, nO = o2 / 32; const need = nAl * 3 / 4; const prod = Math.min(nAl / 2, nO * 2 / 3) * 102; const lim = Math.abs(need - nO) < 1e-9 ? 'Neither — they are in the exact ratio' : need < nO ? 'Al' : 'O₂'; return { q: `${al} g Al and ${o2} g O₂ react: 4Al + 3O₂ → 2Al₂O₃. The limiting reagent and the mass of Al₂O₃ formed are:`, ...opts(r, [`${lim}; ${fmt(prod)} g`, `${lim === 'Al' ? 'O₂' : 'Al'}; ${fmt(prod)} g`, `${lim}; ${fmt(prod * 2)} g`, `${lim}; ${fmt(al + o2)} g`]), sol: `n(Al) = ${fmt(nAl)}, n(O₂) = ${fmt(nO)}; Al needs ${fmt(need)} mol O₂. Limiting: ${lim}. Al₂O₃ = ${fmt(prod / 102)} mol × 102 = ${fmt(prod)} g.`, con: 'Find the limiting reagent, then use it for the product', d: 'hard' }; }
    default: { const pct = pick(r, [80, 90, 75]), m = pick(r, [50, 100, 200]); const co2 = m * pct / 100 / 100 * 44; return { q: `${m} g of a limestone sample that is ${pct} % CaCO₃ is heated strongly. Mass of CO₂ given off is:`, ...opts(r, [co2, m / 100 * 44, m * pct / 100, co2 / 2], 'g'), sol: `Pure CaCO₃ = ${fmt(m * pct / 100)} g = ${fmt(m * pct / 10000)} mol ⇒ CO₂ = ${fmt(co2)} g.`, con: 'Use only the pure part of an impure sample', d: 'medium' }; }
  }
};

G2["c-equilibrium|Physical equilibria and Henry's law"] = (r, i) => {
  switch (i % 4) {
    case 0: { const set = pick(r, [['Ice ⇌ water at 1 atm', '273 K (0 °C), where both phases coexist', ['373 K', 'any temperature', '298 K']], ['Water ⇌ water vapour in a closed vessel', 'the rate of evaporation equals the rate of condensation', ['all the water evaporates', 'vapour pressure keeps rising for ever', 'no molecules leave the liquid']], ['Solid sugar ⇌ sugar in solution (saturated)', 'dissolution and crystallisation occur at equal rates', ['no more sugar ever dissolves', 'the solution is unsaturated', 'sugar decomposes']], ['Iodine (s) ⇌ iodine (vapour) in a closed vessel', 'sublimation and deposition occur at equal rates', ['iodine melts first', 'iodine vapour cannot return to solid', 'iodine reacts with air']]]); return { q: `For the physical equilibrium "${set[0]}", equilibrium means:`, ...opts(r, [set[1], ...set[2]]), sol: `${set[1]}. Physical equilibria are dynamic: opposite processes run at equal rates.`, con: 'Equilibrium is dynamic', d: 'easy' }; }
    case 1: { const KH = pick(r, [2e5, 5e4, 1e5]), x = pick(r, [1e-5, 4e-6, 2e-5]); const p = KH * x; return { q: `A gas has K_H = ${fmt(KH, 2)} bar in water. To get a mole fraction of ${fmt(x, 2)} of the gas in water, its partial pressure must be:`, ...opts(r, [p, x / KH, KH / x, p * 10], 'bar'), sol: `p = K_H x = ${fmt(KH, 2)} × ${fmt(x, 2)} = ${fmt(p)} bar.`, con: "Henry's law p = K_H x", d: 'easy' }; }
    case 2: { const gases = [['He', 144.97], ['H₂', 69.16], ['N₂', 76.48], ['O₂', 34.86], ['CO₂', 1.67]]; const a = pick(r, gases), b = pick(r, gases.filter((x) => x !== a)); const more = a[1] < b[1] ? a[0] : b[0]; return { q: `At 298 K, K_H (kbar) is ${a[1]} for ${a[0]} and ${b[1]} for ${b[0]}. Which gas is more soluble in water at the same partial pressure?`, ...opts(r, [more, more === a[0] ? b[0] : a[0], 'Both equally soluble', 'Neither dissolves']), sol: `Higher K_H means lower solubility (x = p/K_H). ${more} has the smaller K_H, so it is more soluble.`, con: 'Solubility ∝ 1/K_H', d: 'medium' }; }
    default: { const p1 = pick(r, [1, 2]), f = pick(r, [2, 3, 4]); return { q: `The partial pressure of oxygen above water is increased ${f} times at constant temperature. The amount of O₂ dissolved becomes:`, ...opts(r, [`${f} times`, `${f * f} times`, `1/${f} times`, 'unchanged'], ''), sol: `Henry's law: dissolved amount ∝ partial pressure ⇒ ${f} times (starting from ${p1} bar).`, con: 'Gas solubility ∝ partial pressure', d: 'easy' }; }
  }
};

G2['c-purification|Quantitative analysis (Dumas, Kjeldahl, Carius)'] = (r, i) => {
  switch (i % 2) {
    case 0: { const w = pick(r, [0.2, 0.25, 0.4]), agbr = pick(r, [0.188, 0.376, 0.282]); const p = 80 / 188 * agbr / w * 100; return { q: `In Carius method, ${w} g of an organic compound gave ${agbr} g AgBr. Percentage of bromine (Ag = 108, Br = 80):`, ...opts(r, [p, agbr / w * 100, 108 / 188 * agbr / w * 100, 80 / 108 * agbr / w * 100], '%'), sol: `% Br = (80/188) × (${agbr}/${w}) × 100 = ${fmt(p)} %.`, con: '% Br = (80/188) × (m_AgBr / m) × 100', d: 'medium' }; }
    default: { const w = pick(r, [0.25, 0.5]), mg = pick(r, [0.222, 0.444, 0.111]); const p = 62 / 222 * mg / w * 100; return { q: `${w} g of an organic compound containing phosphorus gave ${mg} g of Mg₂P₂O₇. Percentage of phosphorus is (Mg₂P₂O₇ = 222 g/mol, P = 31):`, ...opts(r, [p, 31 / 222 * mg / w * 100, mg / w * 100, 62 / 222 * mg * 100], '%'), sol: `222 g Mg₂P₂O₇ contains 62 g P ⇒ % P = (62/222) × (${mg}/${w}) × 100 = ${fmt(p)} %.`, con: '% P = (62/222) × (m_Mg₂P₂O₇ / m) × 100', d: 'hard' }; }
  }
};

G2['c-practical|Titrations and indicators'] = (r, i) => {
  switch (i % 2) {
    case 0: { const Mk = pick(r, [0.02, 0.01]), Vk = pick(r, [10, 20, 25]), Vf = pick(r, [10, 20, 25]); const Mf = 5 * Mk * Vk / Vf; return { q: `${Vf} mL of Mohr's salt solution needs ${Vk} mL of ${Mk} M KMnO₄ in acid. Molarity of Fe²⁺ in the Mohr's salt solution is:`, ...opts(r, [Mf, Mk * Vk / Vf, Mf / 5 * 2, Mf * 5], 'M'), sol: `MnO₄⁻ + 5Fe²⁺ + 8H⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O ⇒ M(Fe²⁺) = 5 × ${Mk} × ${Vk}/${Vf} = ${fmt(Mf)} M.`, con: 'KMnO₄ : Fe²⁺ = 1 : 5', d: 'hard' }; }
    default: { const m = pick(r, [0.63, 1.26, 3.15]), V = pick(r, [100, 250]); const M = m / 126 / V * 1000; return { q: `${m} g of oxalic acid dihydrate (H₂C₂O₄·2H₂O, M = 126) is dissolved to make ${V} mL of solution. Its molarity is:`, ...opts(r, [M, m / 90 / V * 1000, M * 2, m / V], 'M'), sol: `n = ${m}/126 = ${fmt(m / 126)} mol in ${V / 1000} L ⇒ ${fmt(M)} M.`, con: 'Molarity = moles / litres (use the hydrate\'s molar mass)', d: 'easy' }; }
  }
};

const C = (n, k) => { let x = 1; for (let i = 1; i <= k; i++) x = x * (n - k + i) / i; return Math.round(x); };
G2['m-binomial|Binomial coefficients and their properties'] = (r, i) => {
  const n = int(r, 4, 10);
  switch (i % 5) {
    case 0: { const s = C(2 * n, n); return { q: `(ⁿC₀)² + (ⁿC₁)² + … + (ⁿCₙ)² for n = ${n} equals:`, ...opts(r, [s, 2 ** n, 2 ** (2 * n), C(2 * n, n - 1)], '', 8), sol: `Σ(ⁿCᵣ)² = ²ⁿCₙ = ${2 * n}C${n} = ${s}.`, con: 'Σ (ⁿCᵣ)² = ²ⁿCₙ (Vandermonde)', d: 'hard' }; }
    case 1: { const s = (2 ** (n + 1) - 1) / (n + 1); return { q: `Σ ⁿCᵣ/(r + 1) (r = 0 to n) for n = ${n} equals:`, ...opts(r, [s, 2 ** n / (n + 1), (2 ** (n + 1)) / (n + 1), 2 ** (n - 1)], '', 5), sol: `Integrate (1 + x)ⁿ from 0 to 1: Σ ⁿCᵣ/(r+1) = (2ⁿ⁺¹ − 1)/(n + 1) = ${fmt(s, 5)}.`, con: 'Integrate the binomial expansion', d: 'hard' }; }
    case 2: { return { q: `ⁿC₀ − ⁿC₁ + ⁿC₂ − … + (−1)ⁿ ⁿCₙ for n = ${n} equals:`, ...opts(r, [0, 2 ** n, 1, -1], '', 3), sol: `Put x = −1 in (1 + x)ⁿ: (1 − 1)ⁿ = 0.`, con: 'Alternating sum of binomial coefficients = 0', d: 'easy' }; }
    case 3: { const k = int(r, 2, n - 1); const v = C(n, k) + C(n, k - 1); return { q: `${n}C${k} + ${n}C${k - 1} equals:`, ...opts(r, [`${n + 1}C${k}`, `${n}C${k + 1}`, `${n + 1}C${k + 1}`, `${2 * n}C${k}`]), sol: `Pascal's rule: ⁿCᵣ + ⁿCᵣ₋₁ = ⁿ⁺¹Cᵣ, so ${n}C${k} + ${n}C${k - 1} = ${n + 1}C${k} = ${v}.`, con: 'ⁿCᵣ + ⁿCᵣ₋₁ = ⁿ⁺¹Cᵣ', d: 'easy' }; }
    default: { const m = int(r, 8, 15); const k = int(r, 1, Math.floor(m / 2) - 1); return { q: `If ${m}Cₓ = ${m}C${k}, and x ≠ ${k}, then x equals:`, ...opts(r, [m - k, k, m + k, m - k - 1], '', 3), sol: `ⁿCₓ = ⁿCₖ ⇒ x = k or x = n − k = ${m - k}.`, con: 'ⁿCᵣ = ⁿCₙ₋ᵣ', d: 'easy' }; }
  }
};

module.exports = { G2 };
