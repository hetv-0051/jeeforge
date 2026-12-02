/* JEEForge v8.3 chapter notes — Physics. Summaries built on derivations (no formula lists). Written with AI for
   JEEForge; teacher check pending (HANDOFF). Keys = official chapter ids (jf-syllabus.js), so the class is known. */
window.JF_DOCNOTES = window.JF_DOCNOTES || {};
Object.assign(window.JF_DOCNOTES, {
'p-units': `## The idea
Every physical quantity is a number times a unit. Units are built from seven SI base units (m, kg, s, A, K, mol, cd), so every quantity has a **dimension** such as $[M^aL^bT^c]$.

## Deriving a relation from dimensions
Suppose the period of a pendulum depends on length $l$, mass $m$ and $g$: $T = k\\,l^a m^b g^c$.
1. Write dimensions: $[T] = [L]^a[M]^b[LT^{-2}]^c$.
2. Match powers: $M: b=0$, $L: a+c=0$, $T: -2c=1$.
3. So $c=-\\tfrac12$, $a=\\tfrac12$, giving $T = k\\sqrt{l/g}$.
The method cannot find $k$ (here $2\\pi$) and fails when the relation has sums or exponentials.

## Errors
For $Z = A^pB^q/C^r$, take logs and differentiate: $\\dfrac{\\Delta Z}{Z} = p\\dfrac{\\Delta A}{A} + q\\dfrac{\\Delta B}{B} + r\\dfrac{\\Delta C}{C}$. Relative errors **add**, multiplied by the powers, so the quantity with the highest power matters most.

Tip: The least count of a vernier is 1 MSD − 1 VSD; always subtract the zero error with its sign.`,

'p-kinematics': `## The idea
Velocity is the rate of change of position and acceleration the rate of change of velocity: $v = \\dfrac{dx}{dt}$, $a = \\dfrac{dv}{dt}$. Everything else follows by integrating.

## Equations of motion (constant $a$)
1. $a = dv/dt \\Rightarrow \\int_u^v dv = a\\int_0^t dt \\Rightarrow v = u + at$.
2. $dx/dt = u + at \\Rightarrow s = ut + \\tfrac12 at^2$.
3. Use $a = v\\,\\dfrac{dv}{dx}$: $\\int_u^v v\\,dv = a\\int_0^s dx \\Rightarrow v^2 = u^2 + 2as$.

## Projectile
Split the motion: horizontal $x = u\\cos\\theta\\,t$ (no acceleration), vertical $y = u\\sin\\theta\\,t - \\tfrac12 gt^2$.
- Time of flight: set $y=0$, so $T = \\dfrac{2u\\sin\\theta}{g}$.
- Range: $R = u\\cos\\theta\\,T = \\dfrac{u^2\\sin 2\\theta}{g}$, largest at $45^\\circ$.
- Eliminate $t$: $y = x\\tan\\theta - \\dfrac{gx^2}{2u^2\\cos^2\\theta}$, a parabola.

## Relative velocity
$\\vec v_{AB} = \\vec v_A - \\vec v_B$. For a river of speed $v_r$ and swimmer speed $v$, crossing in least time means heading straight across: $t = d/v$, drift $= v_r d/v$.

Tip: The area under a $v$–$t$ graph is displacement; its slope is acceleration.`,

'p-nlm': `## The idea
Force is the rate of change of momentum: $\\vec F = \\dfrac{d\\vec p}{dt}$. For constant mass this is $\\vec F = m\\vec a$. Forces always come in equal and opposite pairs acting on **different** bodies.

## Impulse
Integrate Newton's second law: $\\int \\vec F\\,dt = \\Delta\\vec p$. A long stopping time (airbag, bending knees) lowers the force for the same change in momentum.

## Conservation of momentum
For two bodies with only internal forces, $\\vec F_{12} = -\\vec F_{21}$, so $\\dfrac{d}{dt}(\\vec p_1 + \\vec p_2) = 0$.

## Atwood machine
Masses $m_1 > m_2$ on a light string over a smooth pulley:
1. $m_1 g - T = m_1 a$ and $T - m_2 g = m_2 a$.
2. Add: $a = \\dfrac{(m_1-m_2)g}{m_1+m_2}$.
3. Substitute: $T = \\dfrac{2m_1m_2 g}{m_1+m_2}$.

## Friction and banking
Static friction adjusts up to $\\mu_s N$. On a banked road without friction, $N\\sin\\theta = \\dfrac{mv^2}{r}$ and $N\\cos\\theta = mg$, so $\\tan\\theta = \\dfrac{v^2}{rg}$.

Tip: Draw a free-body diagram for each body before writing any equation.`,

'p-wep': `## The idea
Work is force along displacement: $W = \\int \\vec F\\cdot d\\vec r$. Energy is the capacity to do work.

## Work–energy theorem
1. $W = \\int F\\,dx = \\int m\\dfrac{dv}{dt}dx = \\int m v\\,dv$.
2. So $W_{net} = \\tfrac12 mv^2 - \\tfrac12 mu^2 = \\Delta K$.
This holds for any force, conservative or not.

## Potential energy
For a conservative force $F = -\\dfrac{dU}{dx}$. Spring: $U = \\int_0^x kx\\,dx = \\tfrac12 kx^2$. Gravity near the ground: $U = mgh$.

## Vertical circle
At the top, the minimum speed needs tension zero: $mg = \\dfrac{mv_{top}^2}{r} \\Rightarrow v_{top} = \\sqrt{gr}$. Energy from bottom to top: $v_{bottom}^2 = v_{top}^2 + 4gr = 5gr$.

## Collisions
Momentum is always conserved. For a 1D elastic collision (kinetic energy also conserved) with $m_2$ at rest:
$v_1 = \\dfrac{m_1-m_2}{m_1+m_2}u_1$, $v_2 = \\dfrac{2m_1}{m_1+m_2}u_1$. Equal masses swap velocities. The coefficient of restitution $e$ = speed of separation / speed of approach.

Tip: Power is $P = \\vec F\\cdot\\vec v$, the rate of doing work.`,

'p-rotation': `## The idea
Rotation mirrors translation: angle ↔ position, $\\omega$ ↔ $v$, torque $\\tau$ ↔ force, moment of inertia $I$ ↔ mass, so $\\tau = I\\alpha$ and $L = I\\omega$.

## Centre of mass
$\\vec r_{cm} = \\dfrac{\\sum m_i\\vec r_i}{\\sum m_i}$. External force moves the centre of mass as if all the mass were there.

## Moment of inertia of a rod about its centre
1. Take a slice $dx$ of mass $\\dfrac{M}{L}dx$ at distance $x$.
2. $I = \\int_{-L/2}^{L/2} \\dfrac{M}{L}x^2\\,dx = \\dfrac{ML^2}{12}$.
Parallel axis: $I = I_{cm} + Md^2$, so about one end $I = \\dfrac{ML^2}{3}$.

## Rolling without slipping
The contact point is at rest: $v = R\\omega$. Kinetic energy $= \\tfrac12 mv^2 + \\tfrac12 I\\omega^2 = \\tfrac12 mv^2\\left(1 + \\dfrac{k^2}{R^2}\\right)$.
Down an incline from height $h$: $v = \\sqrt{\\dfrac{2gh}{1 + k^2/R^2}}$, so a solid sphere beats a ring.

## Angular momentum
$\\vec\\tau = \\dfrac{d\\vec L}{dt}$. With no external torque $I\\omega$ stays constant: a skater pulling in the arms spins faster.

Tip: For rolling, write torque about the centre of mass and use friction as the unknown.`,

'p-gravitation': `## The idea
Every two masses attract: $F = \\dfrac{GMm}{r^2}$.

## $g$ with height and depth
- Height: $g_h = \\dfrac{GM}{(R+h)^2} \\approx g\\left(1 - \\dfrac{2h}{R}\\right)$ for small $h$.
- Depth: only the inner sphere pulls, $M' = M\\dfrac{(R-d)^3}{R^3}$, so $g_d = g\\left(1-\\dfrac{d}{R}\\right)$, zero at the centre.

## Potential energy and escape speed
1. $U(r) = -\\int_\\infty^r \\dfrac{GMm}{r^2}dr = -\\dfrac{GMm}{r}$.
2. To escape, $\\tfrac12 mv_e^2 - \\dfrac{GMm}{R} \\ge 0 \\Rightarrow v_e = \\sqrt{\\dfrac{2GM}{R}} = \\sqrt{2gR}$ ≈ 11.2 km/s.

## Satellites
Gravity gives the centripetal force: $\\dfrac{GMm}{r^2} = \\dfrac{mv^2}{r} \\Rightarrow v_o = \\sqrt{GM/r}$.
Period $T = \\dfrac{2\\pi r}{v_o} \\Rightarrow T^2 = \\dfrac{4\\pi^2}{GM}r^3$ (Kepler's third law).
Energy: $K = \\dfrac{GMm}{2r}$, $U = -\\dfrac{GMm}{r}$, total $E = -\\dfrac{GMm}{2r}$.

Tip: Kepler's second law (equal areas in equal times) is conservation of angular momentum.`,

'p-matter': `## Elasticity
Stress = force/area, strain = change/original. Young's modulus $Y = \\dfrac{F/A}{\\Delta l/l}$. Energy stored per unit volume $= \\tfrac12 \\times$ stress $\\times$ strain.

## Fluids at rest
Pressure grows with depth: for a thin layer, $dP = \\rho g\\,dh$, so $P = P_0 + \\rho g h$. Buoyant force equals the weight of fluid displaced (Archimedes).

## Bernoulli's principle
Apply work–energy to a tube of flow: work by pressure $(P_1 - P_2)\\Delta V$ equals the change in kinetic plus potential energy, giving $P + \\tfrac12\\rho v^2 + \\rho g h$ = constant. With continuity $A_1v_1 = A_2v_2$, a narrow pipe has fast flow and low pressure. Torricelli: $v = \\sqrt{2gh}$ from a tank hole.

## Viscosity
Stokes: drag $= 6\\pi\\eta r v$. At terminal speed, weight = buoyancy + drag: $v_t = \\dfrac{2r^2(\\rho-\\sigma)g}{9\\eta}$.

## Surface tension
Excess pressure in a drop: balance $2\\pi r T = \\Delta P\\,\\pi r^2 \\Rightarrow \\Delta P = 2T/r$ (a soap bubble has two surfaces: $4T/r$). Capillary rise $h = \\dfrac{2T\\cos\\theta}{\\rho g r}$.

## Heat
Heat flows by conduction ($\\dfrac{dQ}{dt} = kA\\dfrac{\\Delta T}{L}$), convection and radiation (Stefan: $E = \\sigma T^4$).

Tip: Thermal resistances $L/kA$ add in series exactly like electrical resistances.`,

'p-thermo': `## First law
Heat given = rise in internal energy + work done by the gas: $dQ = dU + P\\,dV$.

## Work in processes
- Isobaric: $W = P\\Delta V$.
- Isothermal ideal gas: $W = \\int \\dfrac{nRT}{V}dV = nRT\\ln\\dfrac{V_2}{V_1}$, and $\\Delta U = 0$ so $Q = W$.
- Isochoric: $W = 0$, $Q = nC_v\\Delta T$.

## Adiabatic: $PV^\\gamma$ = constant
1. $dQ = 0$: $nC_v dT = -P\\,dV$.
2. From $PV = nRT$: $nR\\,dT = P\\,dV + V\\,dP$.
3. Divide, use $C_p - C_v = R$ and $\\gamma = C_p/C_v$: $\\gamma\\dfrac{dV}{V} + \\dfrac{dP}{P} = 0$.
4. Integrate: $PV^\\gamma$ = constant. Work $= \\dfrac{P_1V_1 - P_2V_2}{\\gamma - 1}$.

## Mayer's relation
At constant pressure the extra heat does work: $nC_p\\Delta T = nC_v\\Delta T + nR\\Delta T \\Rightarrow C_p - C_v = R$.

## Heat engines
Efficiency $\\eta = W/Q_1 = 1 - Q_2/Q_1$. For a Carnot engine $Q_2/Q_1 = T_2/T_1$, so $\\eta = 1 - T_2/T_1$, the best possible between those temperatures.

Tip: On a $P$–$V$ diagram, work is the area under the curve; a cycle's work is the enclosed area.`,

'p-ktg': `## The idea
A gas is many tiny molecules in random motion; pressure is their momentum change at the walls.

## Pressure from molecules
1. A molecule hitting a wall at speed $v_x$ changes momentum by $2mv_x$ every $2L/v_x$.
2. Force from one molecule $= mv_x^2/L$; sum over $N$: $F = \\dfrac{Nm\\overline{v_x^2}}{L}$.
3. Random motion: $\\overline{v_x^2} = \\overline{v^2}/3$, so $P = \\dfrac{1}{3}\\dfrac{Nm}{V}\\overline{v^2} = \\dfrac13\\rho v_{rms}^2$.

## Temperature
Compare with $PV = nRT$: $\\tfrac12 m\\overline{v^2} = \\tfrac32 k_BT$. Temperature measures average kinetic energy, and $v_{rms} = \\sqrt{3RT/M}$.

## Equipartition
Each degree of freedom carries $\\tfrac12 k_BT$. Monoatomic $f=3$, diatomic $f=5$: $U = \\tfrac f2 nRT$, $C_v = \\tfrac f2 R$, $\\gamma = 1 + \\tfrac2f$ (5/3 and 7/5).

## Mean free path
$\\lambda = \\dfrac{1}{\\sqrt2\\,\\pi d^2 n}$: shorter in denser gases or for bigger molecules.

Tip: $v_{rms} > v_{avg} > v_{mp}$ in the ratio $\\sqrt3:\\sqrt{8/\\pi}:\\sqrt2$.`,

'p-shm-waves': `## Simple harmonic motion
A restoring force $F = -kx$ gives $\\dfrac{d^2x}{dt^2} = -\\omega^2 x$ with $\\omega = \\sqrt{k/m}$. The solution is $x = A\\sin(\\omega t + \\phi)$.
- Velocity: $v = \\omega\\sqrt{A^2 - x^2}$; energy $\\tfrac12 kA^2$ swaps between kinetic and potential.
- Simple pendulum: for small angles the restoring force is $-mg\\,x/l$, so $\\omega = \\sqrt{g/l}$ and $T = 2\\pi\\sqrt{l/g}$.

## Springs
In series $1/k = 1/k_1 + 1/k_2$; in parallel $k = k_1 + k_2$.

## Waves on a string
Speed $v = \\sqrt{T/\\mu}$; sound in a gas $v = \\sqrt{\\gamma P/\\rho}$ (Laplace's correction to Newton's isothermal value).

## Standing waves
Two equal waves moving opposite ways add to $y = 2A\\sin kx\\cos\\omega t$: fixed nodes and antinodes.
- String fixed at both ends: $L = n\\lambda/2$, $f_n = \\dfrac{nv}{2L}$ (all harmonics).
- Closed pipe: $L = (2n-1)\\lambda/4$, only odd harmonics.

## Beats and Doppler
Beats: frequency $|f_1 - f_2|$. Doppler: $f' = f\\dfrac{v \\pm v_o}{v \\mp v_s}$ (signs that raise the pitch when source and observer approach).

Tip: In a closed pipe the first overtone is the third harmonic.`,

'p-electrostatics': `## Coulomb and the field
$F = \\dfrac{1}{4\\pi\\varepsilon_0}\\dfrac{q_1q_2}{r^2}$; the field $\\vec E = \\vec F/q$ points away from positive charge.

## Gauss's law
Flux through a closed surface $= q_{in}/\\varepsilon_0$. Use symmetry:
- Infinite line: cylinder, $E\\,2\\pi r l = \\lambda l/\\varepsilon_0 \\Rightarrow E = \\dfrac{\\lambda}{2\\pi\\varepsilon_0 r}$.
- Infinite sheet: $E = \\dfrac{\\sigma}{2\\varepsilon_0}$; between plates of a capacitor $\\sigma/\\varepsilon_0$.
- Shell: zero inside, like a point charge outside.

## Potential
$V = -\\int \\vec E\\cdot d\\vec r$, so for a point charge $V = \\dfrac{kq}{r}$, and $\\vec E = -\\nabla V$.

## Dipole
On the axis $E = \\dfrac{2kp}{r^3}$, on the equator $\\dfrac{kp}{r^3}$. In a uniform field: torque $\\vec\\tau = \\vec p\\times\\vec E$, energy $U = -\\vec p\\cdot\\vec E$.

## Capacitors
Parallel plates: $V = Ed = \\dfrac{Qd}{\\varepsilon_0A} \\Rightarrow C = \\dfrac{\\varepsilon_0 A}{d}$; a dielectric multiplies $C$ by $K$.
Energy: charging adds $dW = V\\,dq = \\dfrac{q}{C}dq$, so $U = \\dfrac{Q^2}{2C} = \\tfrac12 CV^2$.

Tip: Capacitors in series share charge; in parallel they share voltage.`,

'p-current': `## Drift and Ohm's law
Current $I = neAv_d$. Electrons accelerate for an average time $\\tau$ between collisions: $v_d = \\dfrac{eE\\tau}{m}$. Then $J = \\dfrac{ne^2\\tau}{m}E = \\sigma E$, which is Ohm's law, with $\\rho = \\dfrac{m}{ne^2\\tau}$.

## Resistance
$R = \\rho l/A$; stretching a wire $n$ times (same volume) raises $R$ by $n^2$. Series: add $R$; parallel: add $1/R$.

## Cells
Terminal voltage $V = \\varepsilon - Ir$. Maximum power goes to the load when $R = r$.

## Kirchhoff's rules
Junction: currents in = currents out (charge conservation). Loop: sum of potential changes = 0 (energy conservation).

## Wheatstone bridge
Balanced when $P/Q = R/S$: then no current flows through the galvanometer, which is the basis of the metre bridge.

## Potentiometer
Potential drop per length is uniform, so $\\varepsilon_1/\\varepsilon_2 = l_1/l_2$, and internal resistance $r = R\\left(\\dfrac{l_1}{l_2}-1\\right)$.

Tip: Power $P = I^2R = V^2/R$; bulbs in series: the one with higher $R$ glows brighter.`,

'p-magnetism': `## Force on charges and currents
$\\vec F = q\\vec v\\times\\vec B$, on a wire $\\vec F = I\\vec l\\times\\vec B$. In a uniform field a charge moves in a circle: $qvB = \\dfrac{mv^2}{r} \\Rightarrow r = \\dfrac{mv}{qB}$, $T = \\dfrac{2\\pi m}{qB}$ (independent of speed, used in the cyclotron).

## Biot–Savart
$dB = \\dfrac{\\mu_0}{4\\pi}\\dfrac{I\\,dl\\sin\\theta}{r^2}$. Centre of a loop: every element is at $R$ and perpendicular, so $B = \\dfrac{\\mu_0 I}{2R}$.

## Ampère's law
$\\oint \\vec B\\cdot d\\vec l = \\mu_0 I$.
- Long wire: $B\\,2\\pi r = \\mu_0 I \\Rightarrow B = \\dfrac{\\mu_0I}{2\\pi r}$.
- Solenoid: $B = \\mu_0 nI$ inside.
- Parallel wires: force per length $\\dfrac{\\mu_0I_1I_2}{2\\pi d}$, attracting for same direction.

## Loop in a field
Torque $\\vec\\tau = \\vec m\\times\\vec B$ with $m = NIA$: the moving-coil galvanometer. To make an ammeter add a small shunt in parallel; a voltmeter, a large resistance in series.

## Magnetic materials
Diamagnetic (weakly repelled), paramagnetic (weakly attracted, Curie's law $\\chi \\propto 1/T$), ferromagnetic (domains, strong).

Tip: A magnetic force never does work; it only bends the path.`,

'p-emi-ac': `## Faraday and Lenz
$\\varepsilon = -\\dfrac{d\\Phi}{dt}$; the induced current opposes the change that causes it (energy conservation).
Motional emf: a rod of length $l$ moving at $v$ in $B$ sweeps area $lv$ per second, so $\\varepsilon = Blv$.

## Self-inductance
$\\Phi = LI$, $\\varepsilon = -L\\dfrac{dI}{dt}$. Solenoid: $L = \\mu_0 n^2 A l$. Energy: $U = \\int LI\\,dI = \\tfrac12 LI^2$.
RL circuit: $I = I_0(1 - e^{-t/\\tau})$ with $\\tau = L/R$.

## AC circuits
RMS value: $I_{rms} = I_0/\\sqrt2$. Reactances: $X_L = \\omega L$, $X_C = \\dfrac{1}{\\omega C}$. In series LCR, $V = I\\sqrt{R^2 + (X_L - X_C)^2}$, so $Z = \\sqrt{R^2 + (X_L - X_C)^2}$.
Resonance when $X_L = X_C$: $\\omega_0 = \\dfrac{1}{\\sqrt{LC}}$, current is largest. Power $P = V_{rms}I_{rms}\\cos\\phi$ with $\\cos\\phi = R/Z$.

## Transformer
Same flux change per turn: $\\dfrac{V_s}{V_p} = \\dfrac{N_s}{N_p}$, and (ideal) $V_pI_p = V_sI_s$.

Tip: A pure inductor or capacitor takes no average power (wattless current).`,

'p-emw': `## Displacement current
Charging a capacitor, current stops at the plates but the field grows. Maxwell added $I_d = \\varepsilon_0\\dfrac{d\\Phi_E}{dt}$ so Ampère's law works everywhere.

## Electromagnetic waves
Changing $E$ makes $B$ and vice versa; the waves travel at $c = \\dfrac{1}{\\sqrt{\\mu_0\\varepsilon_0}}$. $\\vec E$, $\\vec B$ and the direction of travel are mutually perpendicular, with $E_0 = cB_0$. They carry energy and momentum (radiation pressure $I/c$ on an absorber).

## Spectrum (long to short wavelength)
Radio, microwave, infrared, visible, ultraviolet, X-rays, gamma rays. Uses: radio for communication, microwaves for radar and ovens, IR for heating and remotes, UV for sterilising, X-rays for imaging.

Tip: Energy in an EM wave is shared equally between the electric and magnetic fields.`,

'p-optics': `## Mirrors and lenses
Mirror: $\\dfrac1v + \\dfrac1u = \\dfrac1f$, $f = R/2$. Lens maker's equation from two refracting surfaces: $\\dfrac1f = (\\mu-1)\\left(\\dfrac{1}{R_1} - \\dfrac{1}{R_2}\\right)$; lens formula $\\dfrac1v - \\dfrac1u = \\dfrac1f$. Power $P = 1/f$ (in m), lenses in contact add powers.

## Refraction and TIR
Snell: $\\mu_1\\sin i = \\mu_2\\sin r$. Beyond the critical angle ($\\sin C = 1/\\mu$) light reflects totally — optical fibres. Prism: $\\mu = \\dfrac{\\sin\\frac{A+D_m}{2}}{\\sin\\frac A2}$.

## Young's double slit
1. Path difference at angle $\\theta$: $d\\sin\\theta \\approx \\dfrac{dy}{D}$.
2. Bright fringes when it equals $n\\lambda$: $y_n = \\dfrac{n\\lambda D}{d}$.
3. Fringe width $\\beta = \\dfrac{\\lambda D}{d}$; in a medium it shrinks by $\\mu$.
Intensity: $I = 4I_0\\cos^2\\dfrac{\\phi}{2}$.

## Diffraction and polarisation
Single slit: first minimum at $a\\sin\\theta = \\lambda$, central maximum twice as wide as the others. Malus: $I = I_0\\cos^2\\theta$; Brewster: $\\tan i_B = \\mu$.

## Instruments
Microscope magnification $\\approx \\dfrac{L}{f_o}\\dfrac{D}{f_e}$; telescope $f_o/f_e$.

Tip: Use the sign convention: distances against the incoming light are negative.`,

'p-dual': `## Photoelectric effect
Light comes in packets of energy $h\\nu$. One photon frees one electron:
$h\\nu = \\phi + K_{max}$, and the stopping potential satisfies $eV_0 = K_{max}$.
- Below the threshold frequency $\\nu_0 = \\phi/h$, no electrons at any intensity.
- Intensity changes the number of electrons, not their energy.
- A graph of $V_0$ against $\\nu$ has slope $h/e$.

## de Broglie waves
Matter has a wavelength $\\lambda = \\dfrac{h}{p}$. For an electron through potential $V$: $p = \\sqrt{2meV}$, so $\\lambda = \\dfrac{h}{\\sqrt{2meV}} \\approx \\dfrac{1.227}{\\sqrt V}$ nm. Confirmed by Davisson–Germer electron diffraction.

Tip: Photon momentum is $p = E/c = h/\\lambda$.`,

'p-atoms-nuclei': `## Bohr model
1. Angular momentum is quantised: $mvr = \\dfrac{nh}{2\\pi}$.
2. Electrostatic force is centripetal: $\\dfrac{kZe^2}{r^2} = \\dfrac{mv^2}{r}$.
3. Solve: $r_n \\propto \\dfrac{n^2}{Z}$ (0.529 Å for $n=1$), $E_n = -13.6\\dfrac{Z^2}{n^2}$ eV.
Emission: $\\dfrac1\\lambda = RZ^2\\left(\\dfrac{1}{n_1^2} - \\dfrac{1}{n_2^2}\\right)$ (Lyman to $n=1$, Balmer to $n=2$).

## Nucleus
Radius $R = R_0A^{1/3}$, so nuclear density is the same for all nuclei. Mass defect × $c^2$ = binding energy; binding energy per nucleon peaks near iron, so heavy nuclei release energy by fission and light ones by fusion.

## Radioactive decay
$\\dfrac{dN}{dt} = -\\lambda N \\Rightarrow N = N_0e^{-\\lambda t}$. Half-life: $\\tfrac12 = e^{-\\lambda T_{1/2}} \\Rightarrow T_{1/2} = \\dfrac{\\ln 2}{\\lambda}$; mean life $1/\\lambda$.

Tip: In α decay $A$ drops by 4 and $Z$ by 2; in β⁻ decay $Z$ rises by 1.`,

'p-electronics': `## Semiconductors
Intrinsic silicon has equal electrons and holes. Doping with group 15 atoms gives n-type, group 13 gives p-type.

## p–n junction
Diffusion leaves a depletion layer with a barrier potential. Forward bias lowers the barrier and current flows; reverse bias widens it and only a tiny current flows until breakdown. A Zener diode uses breakdown to hold a steady voltage.

## Rectifiers
A half-wave rectifier passes one half of each cycle; a full-wave (centre-tap or bridge) passes both, giving output at twice the input frequency. A capacitor filter smooths it.

## Special diodes
LED (forward bias, emits light), photodiode (reverse bias, light makes current), solar cell (no bias, makes emf).

## Logic gates
AND, OR, NOT; NAND and NOR are universal: any gate can be built from them. Read gates with truth tables.

Tip: A diode conducts only when the p side is at higher potential than the n side.`,

'p-experiments': `## How to approach experiments
Know what is measured, which graph is drawn, and what its slope or intercept gives.
- **Vernier and screw gauge:** least count, zero error (subtract with sign).
- **Simple pendulum:** plot $T^2$ against $l$; slope $= 4\\pi^2/g$.
- **Metre bridge:** $S = R\\dfrac{100 - l}{l}$, swap the resistances to cancel end errors.
- **Ohm's law:** $V$–$I$ graph slope gives $R$.
- **Focal length of a mirror or lens:** $u$–$v$ method, or plot $1/v$ against $1/u$.
- **Prism:** $i$–$D$ graph gives the angle of minimum deviation.
- **Young's modulus (Searle's):** load–extension slope.
- **Surface tension (capillary rise)** and **viscosity (terminal speed)** use the relations from Properties of Matter.

Tip: The quantity with the largest relative error decides how precise the result is.`
});
