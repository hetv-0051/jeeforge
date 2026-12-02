/* JEEForge v8.3 chapter notes — Chemistry. Summaries built on reasoning and derivations (no formula lists).
   Written with AI for JEEForge; teacher check pending (HANDOFF). Keys = official chapter ids (jf-syllabus.js). */
window.JF_DOCNOTES = window.JF_DOCNOTES || {};
Object.assign(window.JF_DOCNOTES, {
'c-basic': `## The mole
A mole is $6.022\\times10^{23}$ particles. Moles $= \\dfrac{\\text{mass}}{\\text{molar mass}} = \\dfrac{\\text{gas volume at STP}}{22.4\\ \\text{L}}$.

## Stoichiometry
A balanced equation is a ratio of moles. To find a product: convert the given mass to moles, multiply by the mole ratio, convert back.
**Limiting reagent:** divide the moles of each reactant by its coefficient; the smallest value runs out first and decides the yield.

## Concentration
- Molarity $M = \\dfrac{n}{V\\ (\\text{L})}$ changes with temperature (volume changes).
- Molality $m = \\dfrac{n}{\\text{kg of solvent}}$ does not.
- Converting: for density $d$ (g/mL), $M = \\dfrac{1000\\,m\\,d}{1000 + m\\,M_{solute}}$ — from 1 kg solvent plus $m$ moles of solute.

## Empirical formula
Divide each mass % by the atomic mass, then by the smallest result, and round to whole numbers. Molecular formula $= n\\times$ empirical, with $n = \\dfrac{\\text{molar mass}}{\\text{empirical mass}}$.

Tip: Equivalent weight = molar mass ÷ n-factor; equivalents react one to one.`,

'c-atom': `## Bohr model (hydrogen-like)
Quantised angular momentum plus Coulomb attraction give $r_n = 0.529\\dfrac{n^2}{Z}$ Å and $E_n = -13.6\\dfrac{Z^2}{n^2}$ eV. A jump between levels emits $h\\nu = E_{n_2} - E_{n_1}$, which gives the Rydberg formula $\\dfrac1\\lambda = RZ^2\\left(\\dfrac{1}{n_1^2}-\\dfrac{1}{n_2^2}\\right)$.

## Wave nature
de Broglie: $\\lambda = h/mv$. Fitting whole waves round an orbit, $2\\pi r = n\\lambda$, reproduces Bohr's rule. Heisenberg: $\\Delta x\\,\\Delta p \\ge \\dfrac{h}{4\\pi}$, so exact orbits are impossible — we use orbitals (probability regions).

## Quantum numbers
$n$ (shell, energy), $l$ = 0 to $n-1$ (s, p, d, f shape), $m_l$ = $-l$ to $+l$ (orientation), $m_s = \\pm\\tfrac12$. Nodes: radial $n-l-1$, angular $l$.

## Filling electrons
Aufbau ($n+l$ rule: lower first; on a tie, lower $n$), Pauli (two electrons per orbital, opposite spins), Hund (fill singly first). Half-filled and full subshells are extra stable: Cr is $3d^54s^1$, Cu is $3d^{10}4s^1$.

Tip: Number of spectral lines from level $n$ down to 1 is $\\dfrac{n(n-1)}{2}$.`,

'c-bonding': `## Why bonds form
Atoms bond to lower energy, usually reaching a stable octet by sharing (covalent) or transferring (ionic) electrons.

## VSEPR: predicting shape
Count bond pairs + lone pairs around the central atom; they spread out to minimise repulsion (lone pair–lone pair > lone–bond > bond–bond).
- 4 pairs, 0 lone: tetrahedral (CH₄, 109.5°); 1 lone: pyramidal (NH₃, 107°); 2 lone: bent (H₂O, 104.5°).
- 5 pairs: trigonal bipyramidal; lone pairs sit at equatorial positions (SF₄ see-saw, ClF₃ T-shape).

## Hybridisation
Number of pairs = 2, 3, 4, 5, 6 → sp, sp², sp³, sp³d, sp³d².

## Molecular orbital theory
Combine atomic orbitals into bonding and antibonding MOs. Bond order $= \\tfrac12(N_b - N_a)$. O₂ has two unpaired electrons in π* — so it is paramagnetic, which Lewis structures cannot explain. Higher bond order: shorter, stronger bond.

## Polarity and hydrogen bonding
Dipole moments add as vectors (CO₂ and BF₃ are zero). Hydrogen bonds (H on N, O, F) raise boiling points and explain why ice floats.

Tip: For B₂, C₂, N₂, the π2p orbitals lie below σ2p (s–p mixing).`,

'c-thermo': `## First law
$\\Delta U = q + w$ (work done **on** the system positive). At constant pressure the heat is the enthalpy change: $\\Delta H = \\Delta U + \\Delta n_g RT$.

## Hess's law
Enthalpy is a state function, so the $\\Delta H$ of a reaction is the same by any route: add equations and their $\\Delta H$. From formation enthalpies: $\\Delta H = \\sum \\Delta H_f(\\text{products}) - \\sum \\Delta H_f(\\text{reactants})$. From bond enthalpies: bonds broken − bonds formed.

## Entropy and spontaneity
Entropy measures spread of energy: $\\Delta S = q_{rev}/T$. The total entropy of the universe must rise. At constant $T, P$ this becomes $\\Delta G = \\Delta H - T\\Delta S < 0$.
- $\\Delta H<0, \\Delta S>0$: always spontaneous; opposite signs: never.
- Same signs: depends on temperature; crossover at $T = \\Delta H/\\Delta S$.

## Link to equilibrium
$\\Delta G = \\Delta G^\\circ + RT\\ln Q$; at equilibrium $\\Delta G = 0$ and $Q = K$, so $\\Delta G^\\circ = -RT\\ln K$.

Tip: Reversible isothermal expansion of an ideal gas: $w = -nRT\\ln(V_2/V_1)$, $\\Delta U = 0$.`,

'c-solutions': `## Raoult's law
Each volatile component's partial pressure is its mole fraction times its pure vapour pressure: $p_A = x_Ap_A^0$. Total $P = x_Ap_A^0 + x_Bp_B^0$. Positive deviation (weaker A–B attraction) can give minimum-boiling azeotropes; negative deviation gives maximum-boiling ones.

## Colligative properties
For a non-volatile solute, $p_A = x_Ap_A^0$ gives the relative lowering $\\dfrac{p^0 - p}{p^0} = x_{solute}$. Everything else follows from this lowering:
- Boiling point rises: $\\Delta T_b = K_b\\,m$.
- Freezing point falls: $\\Delta T_f = K_f\\,m$.
- Osmotic pressure: $\\pi = CRT$ (like an ideal gas of solute).
They depend on the **number** of particles, so use the van't Hoff factor $i$: NaCl gives $i \\approx 2$, acetic acid dimer in benzene $i \\approx \\tfrac12$.

## Henry's law
Gas solubility is proportional to its partial pressure: $p = K_Hx$. That's why soda fizzes when opened.

Tip: Osmotic pressure is best for finding the molar mass of polymers — even tiny concentrations give measurable $\\pi$.`,

'c-equilibrium': `## Law of mass action
At equilibrium forward and backward rates are equal, so $K_c = \\dfrac{[C]^c[D]^d}{[A]^a[B]^b}$. For gases $K_p = K_c(RT)^{\\Delta n_g}$.
Comparing $Q$ with $K$ tells the direction: $Q<K$ goes forward.

## Le Chatelier
A disturbed equilibrium shifts to undo the change: adding reactant, raising pressure (toward fewer gas moles), heating (toward the endothermic side). Only temperature changes $K$.

## Acids and bases
Water: $K_w = [H^+][OH^-] = 10^{-14}$ at 25 °C, so $pH + pOH = 14$.
Weak acid of concentration $C$: $K_a = \\dfrac{C\\alpha^2}{1-\\alpha} \\approx C\\alpha^2$, so $[H^+] = \\sqrt{K_aC}$ and $pH = \\tfrac12(pK_a - \\log C)$.

## Buffers
For HA + A⁻: $K_a = \\dfrac{[H^+][A^-]}{[HA]}$ rearranges to $pH = pK_a + \\log\\dfrac{[A^-]}{[HA]}$ (Henderson). Best buffering when the ratio is near 1.

## Solubility product
For $A_xB_y$: $K_{sp} = (xs)^x(ys)^y$. A common ion lowers solubility. A precipitate forms when the ionic product exceeds $K_{sp}$.

Tip: Salt of weak acid + strong base: $pH = 7 + \\tfrac12(pK_a + \\log C)$.`,

'c-electrochem': `## Redox
Oxidation = loss of electrons (oxidation number rises). Balance by the ion–electron method: split into half-reactions, balance atoms, then O with H₂O, H with H⁺ (and OH⁻ in base), then charge with electrons.

## Cells
A galvanic cell turns $\\Delta G$ into electrical work: $\\Delta G = -nFE$. With $\\Delta G = \\Delta G^\\circ + RT\\ln Q$ this becomes the **Nernst equation**: $E = E^\\circ - \\dfrac{0.0591}{n}\\log Q$ at 25 °C. At equilibrium $E = 0$, so $E^\\circ = \\dfrac{0.0591}{n}\\log K$.
$E^\\circ_{cell} = E^\\circ_{cathode} - E^\\circ_{anode}$ (both as reduction potentials).

## Conductance
Molar conductivity $\\Lambda_m = \\dfrac{\\kappa\\times1000}{M}$. Strong electrolytes: $\\Lambda_m = \\Lambda_m^\\circ - A\\sqrt C$. Weak ones use Kohlrausch's law: $\\Lambda_m^\\circ$ is the sum of ion contributions, and $\\alpha = \\Lambda_m/\\Lambda_m^\\circ$.

## Electrolysis
Faraday: mass deposited $w = \\dfrac{M\\,I\\,t}{nF}$ — one mole of electrons is $F = 96500$ C.

Tip: The cell with the higher reduction potential is the cathode.`,

'c-kinetics': `## Rate laws
Rate $= k[A]^m[B]^n$; the order ($m+n$) comes from experiment, not the equation.

## Integrated rate laws
- Zero order: $\\dfrac{d[A]}{dt} = -k \\Rightarrow [A] = [A]_0 - kt$; $t_{1/2} = \\dfrac{[A]_0}{2k}$.
- First order: $\\dfrac{d[A]}{[A]} = -k\\,dt \\Rightarrow \\ln\\dfrac{[A]_0}{[A]} = kt$, so $k = \\dfrac{2.303}{t}\\log\\dfrac{[A]_0}{[A]}$ and $t_{1/2} = \\dfrac{0.693}{k}$, independent of concentration.

## Temperature
Arrhenius: $k = Ae^{-E_a/RT}$. Taking logs at two temperatures: $\\log\\dfrac{k_2}{k_1} = \\dfrac{E_a}{2.303R}\\left(\\dfrac{1}{T_1} - \\dfrac{1}{T_2}\\right)$. Only molecules with energy above $E_a$ react; a catalyst lowers $E_a$ without changing $\\Delta H$ or $K$.

Tip: Radioactive decay is first order: 75% complete takes two half-lives.`,

'c-periodic': `## Why trends exist
Across a period, protons increase but electrons enter the same shell, so **effective nuclear charge** rises: atoms shrink and hold electrons tighter. Down a group, new shells are added: atoms grow.

## Trends
- **Atomic radius:** decreases across, increases down. Cations are smaller than their atoms, anions larger.
- **Ionisation enthalpy:** increases across with exceptions — Be > B and N > O, because full s² and half-full p³ are extra stable.
- **Electron gain enthalpy:** most negative for halogens; Cl is more negative than F because F is so small that added electrons repel.
- **Electronegativity:** increases across, decreases down (F highest).
- **Metallic character** and basic oxides increase down a group; non-metals on the right form acidic oxides.

## Diagonal relationship
Li–Mg, Be–Al, B–Si behave alike: similar charge/size ratio.

Tip: Isoelectronic species: more protons → smaller radius (O²⁻ > F⁻ > Na⁺ > Mg²⁺).`,

'c-pblock': `## General pattern
Groups 13–18 fill p orbitals. Down a group the **inert pair effect** makes the lower oxidation state more stable (Tl⁺, Pb²⁺, Bi³⁺), because the ns² pair is poorly shielded and reluctant to bond.

## Key reasoning
- The first member (B, C, N, O, F) is different: small size, no d orbitals, so it forms strong pπ–pπ bonds (N≡N, O=O) and is limited to a covalency of 4.
- **Group 15:** NH₃ is the strongest base and best H-bonder among the hydrides; basicity falls down the group as the lone pair spreads over a bigger atom.
- **Group 16:** O₂ is paramagnetic; ozone is a strong oxidant.
- **Group 17:** F is the strongest oxidant (small size, weak F–F bond, high hydration energy). HF is the weakest hydrohalic acid because the H–F bond is strongest.
- **Group 18:** Xe forms fluorides (XeF₂ linear, XeF₄ square planar, XeF₆ distorted octahedral) — predict shapes with VSEPR.
- Oxoacids: acidity rises with the number of O atoms (HClO < HClO₂ < HClO₃ < HClO₄) because the anion's charge spreads over more oxygens.

Tip: Boron compounds are electron-deficient Lewis acids (BF₃).`,

'c-dfblock': `## d-block
Electrons enter $(n-1)d$. Properties follow from partly filled d orbitals:
- **Variable oxidation states:** ns and (n−1)d energies are close; Mn reaches +7.
- **Colour:** d–d transitions absorb visible light; Sc³⁺ and Zn²⁺ ($d^0$, $d^{10}$) are colourless.
- **Magnetism:** $\\mu = \\sqrt{n(n+2)}$ BM for $n$ unpaired electrons.
- **Catalysis:** variable oxidation states and surfaces (Fe in Haber, V₂O₅ in contact process).

## Important compounds
K₂Cr₂O₇: orange; in acid it oxidises with Cr⁶⁺ → Cr³⁺ (6 electrons per dichromate). KMnO₄: purple; in acid MnO₄⁻ → Mn²⁺ (5 e⁻), in neutral → MnO₂ (3 e⁻).

## f-block
**Lanthanoid contraction:** 4f electrons shield poorly, so size falls steadily across the series. Result: Zr and Hf have almost the same radius and are hard to separate.

Tip: Zn, Cd, Hg are not typical transition elements — full d¹⁰ in all common states.`,

'c-coord': `## Werner's idea
Metals have a primary valence (oxidation state) and a secondary valence (coordination number). Ligands donate lone pairs.

## Naming and isomerism
Ligands alphabetically, then the metal with its oxidation state in Roman numerals. Isomers: ionisation, linkage (NO₂⁻/ONO⁻), geometrical (cis/trans in square planar and octahedral MA₄B₂), optical (non-superimposable mirror images, e.g. [Co(en)₃]³⁺).

## Crystal field theory
Ligands split the d orbitals. In an octahedron $t_{2g}$ is lower by $0.4\\Delta_o$ and $e_g$ higher by $0.6\\Delta_o$.
- Strong-field ligands (CN⁻, CO, en, NH₃) make $\\Delta_o$ larger than the pairing energy → low spin.
- Weak-field ligands (I⁻, Br⁻, Cl⁻, F⁻, H₂O) → high spin.
CFSE $= (-0.4\\,n_{t2g} + 0.6\\,n_{eg})\\Delta_o$. Colour is the complementary colour of the light absorbed for the $t_{2g}\\to e_g$ jump. Tetrahedral splitting is smaller ($\\Delta_t \\approx \\tfrac49\\Delta_o$), so tetrahedral complexes are almost always high spin.

## Valence bond view
Inner-orbital ($d^2sp^3$) vs outer-orbital ($sp^3d^2$) complexes; magnetic moment tells which.

Tip: Effective atomic number = metal electrons − oxidation state + 2 × ligands.`,

'c-purification': `## Purification
- **Crystallisation:** solubility difference at high and low temperature.
- **Distillation:** simple (big boiling point gap), fractional (close boiling points), under reduced pressure (decomposes at its boiling point, e.g. glycerol), steam distillation (steam-volatile, water-immiscible, e.g. aniline).
- **Differential extraction** with a solvent; **chromatography** separates by different adsorption ($R_f$ = distance of spot ÷ distance of solvent front).

## Detecting elements (Lassaigne's test)
Fusing with sodium turns N, S, halogens into NaCN, Na₂S, NaX. N: Prussian blue; S: violet with nitroprusside; halogens: AgX precipitates (boil off CN⁻ and S²⁻ first).

## Estimation (reasoning behind each)
- **Carbon, hydrogen:** burn; CO₂ and H₂O are absorbed and weighed. %C $= \\dfrac{12}{44}\\times\\dfrac{m_{CO_2}}{m}\\times100$.
- **Nitrogen (Kjeldahl):** N → NH₃, absorbed in acid; %N $= \\dfrac{1.4\\,N\\,V}{m}$.
- **Halogens (Carius):** → AgX; %X from the mass of AgX.

Tip: Kjeldahl fails for nitro, azo and ring nitrogen (pyridine).`,

'c-goc': `## Electron effects
- **Inductive (−I/+I):** pull or push through σ bonds, fading with distance.
- **Resonance (±R):** delocalisation through π systems; drawn as contributing structures.
- **Hyperconjugation:** C–H σ electrons donate into an adjacent empty p orbital or π bond.

## Using them: stability
Carbocations: $3^\\circ > 2^\\circ > 1^\\circ$ (hyperconjugation and +I); benzylic and allylic cations are stabilised by resonance. Carbanions run the opposite way. Free radicals follow the carbocation order.

## Acids and bases
Anything that stabilises the conjugate base increases acidity: −I groups and resonance (phenol is acidic because phenoxide is resonance-stabilised; a nitro group in ortho/para increases it). Amines: alkyl groups push electrons and increase basicity; in water, solvation makes 2° the most basic.

## Isomerism
Structural (chain, position, functional, metamerism, tautomerism) and stereo (geometrical cis/trans, optical — a chiral carbon has four different groups).

## Reaction types
Substitution, addition, elimination, rearrangement; electrophiles seek electrons, nucleophiles give them.

Tip: Number of stereoisomers for $n$ different chiral centres = $2^n$ (fewer if a meso form exists).`,

'c-hydrocarbons': `## Alkanes
Free-radical halogenation: initiation, propagation, termination. Selectivity follows radical stability ($3^\\circ > 2^\\circ > 1^\\circ$); bromine is far more selective than chlorine.

## Alkenes
Electrophilic addition through a carbocation:
1. H⁺ adds to the carbon with more H, giving the more stable carbocation.
2. The nucleophile adds to that carbon → **Markovnikov** product.
With peroxide, HBr adds by a radical path → anti-Markovnikov. Ozonolysis splits C=C into carbonyls (tells where the double bond was). Cold dilute KMnO₄ gives a cis-diol.

## Alkynes
Terminal alkynes are acidic (sp carbon holds the electrons close): they react with Na, NH₂⁻ and ammoniacal AgNO₃. Lindlar's catalyst gives a cis alkene; Na/liquid NH₃ gives trans.

## Benzene and aromaticity
Planar, cyclic, conjugated, with $(4n+2)$ π electrons (Hückel). Electrophilic substitution keeps the ring aromatic: electrophile attacks → arenium ion → loses H⁺. Activating groups (–OH, –NH₂, –CH₃) direct ortho/para; deactivating groups (–NO₂, –CHO, –COOH) direct meta; halogens deactivate but direct ortho/para.

Tip: Friedel–Crafts alkylation fails on strongly deactivated rings like nitrobenzene.`,

'c-halo': `## Nucleophilic substitution
- **SN2:** one step, nucleophile attacks from the back, **inversion** of configuration. Rate $= k[RX][Nu]$. Favoured by 1° halides, strong nucleophiles, polar aprotic solvents.
- **SN1:** carbocation first (slow), then attack from either face → **racemisation**. Rate $= k[RX]$. Favoured by 3° and benzylic halides and polar protic solvents.
Reactivity of the leaving group: R–I > R–Br > R–Cl > R–F (weakest C–X bond leaves fastest).

## Elimination
Strong bulky base and heat favour E2: H and X leave together, giving the more substituted alkene (Saytzeff).

## Aryl halides
Much less reactive to substitution: C–X has partial double-bond character from resonance, and the ring repels nucleophiles. Electron-withdrawing groups at ortho/para (–NO₂) make substitution possible.

## Named reactions
Wurtz (R–X + Na → R–R), Fittig, Finkelstein (exchange to iodide), Swarts (to fluoride), Sandmeyer (from diazonium salts).

Tip: Polyhalogen compounds: CHCl₃ in light forms toxic phosgene, so it is stored in dark bottles.`,

'c-oxygen': `## Alcohols and phenols
Alcohols are made by hydration, hydroboration–oxidation (anti-Markovnikov) or reduction of carbonyls. Lucas test: 3° alcohols turn cloudy at once (fast carbocation), 1° hardly at all.
Phenol is more acidic than alcohols: phenoxide's negative charge is delocalised into the ring. The ring is activated: bromine water gives 2,4,6-tribromophenol at once.

## Aldehydes and ketones
The carbonyl carbon is electron-poor, so nucleophiles add to it. Aldehydes react faster than ketones (less hindered, less electron-donation).
- Aldol: an α-H makes an enolate that attacks another carbonyl.
- Cannizzaro: no α-H, strong base → alcohol + acid salt.
- Tests: Tollens' (silver mirror) and Fehling's for aldehydes; iodoform for $CH_3CO-$.
- Reductions: Clemmensen (acid) and Wolff–Kishner (base) turn C=O into CH₂.

## Carboxylic acids
Acidic because the carboxylate is resonance-stabilised. −I groups increase acidity (Cl₃CCOOH ≫ CH₃COOH). HVZ reaction gives α-halo acids; decarboxylation with soda lime removes CO₂.

Tip: Acidity order: carboxylic acid > phenol > water > alcohol.`,

'c-nitrogen': `## Amines
Basic because of the N lone pair. Aromatic amines are weaker bases: the lone pair is delocalised into the ring.
Telling them apart: Hinsberg's reagent (1° gives an alkali-soluble sulphonamide, 2° insoluble, 3° no reaction); carbylamine test (1° amines only, foul smell).

## Preparation
Reduction of nitro compounds, nitriles and amides; **Gabriel phthalimide** gives pure 1° aliphatic amines; **Hoffmann bromamide** gives an amine with one carbon fewer.

## Diazonium salts
ArNH₂ + HNO₂ at 0–5 °C gives ArN₂⁺ (stable only when cold, thanks to resonance with the ring). It is a gateway: Sandmeyer (Cl, Br, CN with Cu(I)), Gattermann, replacement by OH, H (with H₃PO₂), F (Balz–Schiemann), and coupling with phenol or aniline to form coloured azo dyes.

## Aniline's ring
–NH₂ strongly activates ortho/para. Bromine gives the tribromo product; to get one substituent, protect it first as an amide (acetylation).

Tip: Nitration of aniline gives a lot of meta product, because in acid it becomes anilinium (–NH₃⁺, meta-directing).`,

'c-biomolecules': `## Carbohydrates
Glucose is an aldohexose; it exists mainly as a ring (pyranose). The two ring forms (α, β) interconvert in water — **mutarotation**. Disaccharides join by glycosidic bonds: sucrose (non-reducing, both anomeric carbons used), maltose and lactose (reducing). Starch (amylose + amylopectin), cellulose (β-links, which humans cannot digest), glycogen.

## Proteins
Amino acids are zwitterions; they link by peptide (amide) bonds. Structure: primary (sequence), secondary (α-helix, β-sheet from H-bonds), tertiary (folding), quaternary (subunits). Denaturation destroys the higher levels but not the sequence.

## Enzymes
Biological catalysts: specific, lower $E_a$, work best at a particular temperature and pH.

## Nucleic acids
Nucleotide = base + sugar + phosphate. DNA: deoxyribose, A=T and G≡C pairing, double helix. RNA: ribose, uracil instead of thymine, usually single-stranded.

## Vitamins
Fat-soluble A, D, E, K (stored in the body); water-soluble B and C (must be taken daily).

Tip: Hydrolysis of sucrose turns its rotation from + to − (invert sugar).`,

'c-practical': `## Salt analysis — the reasoning
Identify ions by reactions that are specific to them.
- **Anions:** dilute H₂SO₄ releases gases from carbonate (CO₂), sulphide (H₂S), sulphite (SO₂), nitrite (brown fumes). Concentrated H₂SO₄ then tests chloride, bromide, iodide, nitrate (brown ring).
- **Cations:** groups are separated by precipitating reagents in order: Group I (dil. HCl: Pb²⁺, Ag⁺), II (H₂S in acid), III (NH₄OH with NH₄Cl), IV (H₂S in basic), V (carbonates), VI (Mg²⁺). Solubility products decide which precipitate when.

## Organic functional-group tests
Unsaturation (Br₂ water, Baeyer's), alcohol (ceric ammonium nitrate), phenol (FeCl₃ violet), aldehyde (Tollens', Fehling's), ketone (2,4-DNP), carboxylic acid (NaHCO₃ effervescence), amine (carbylamine).

## Titrations
At the end point equivalents match: $N_1V_1 = N_2V_2$. Choose an indicator whose colour change falls in the steep part of the curve: phenolphthalein for weak acid–strong base, methyl orange for strong acid–weak base. KMnO₄ is its own indicator.

Tip: Prepare primary standards (oxalic acid, Mohr's salt) by exact weighing.`,

'c-states': `## Gas laws from one equation
$PV = nRT$ contains Boyle ($T$ fixed), Charles ($P$ fixed) and Avogadro. Dalton: total pressure is the sum of partial pressures, $p_i = x_iP$. Graham: rate of effusion $\\propto 1/\\sqrt{M}$.

## Real gases
Molecules have volume and attract. Van der Waals: $\\left(P + \\dfrac{an^2}{V^2}\\right)(V - nb) = nRT$. Compressibility $Z = PV/nRT$: below 1 when attractions dominate, above 1 at high pressure. Critical temperature $T_c = \\dfrac{8a}{27Rb}$ — above it a gas cannot be liquefied.

## Liquids
Vapour pressure rises with temperature; boiling happens when it equals outside pressure. Surface tension and viscosity fall as temperature rises.

Tip: Higher $a$ means easier liquefaction.`,

'c-solid': `## Unit cells
Atoms per cell: simple cubic 1, bcc 2, fcc 4. Relation between edge $a$ and radius: sc $a = 2r$, bcc $\\sqrt3 a = 4r$ (body diagonal), fcc $\\sqrt2 a = 4r$ (face diagonal).
Density: $d = \\dfrac{ZM}{N_A a^3}$. Packing efficiency: 52%, 68%, 74%.

## Voids
In close packing, $N$ atoms create $N$ octahedral and $2N$ tetrahedral voids. Radius ratio decides which voids a cation fits.

## Defects
Schottky (cation + anion missing, density falls), Frenkel (ion moved to a void, density same), metal excess (F-centres give colour).

Tip: NaCl has fcc Cl⁻ with Na⁺ in all octahedral voids (4 formula units per cell).`,

'c-surface': `## Adsorption
Molecules gather on a surface. Physisorption: weak van der Waals, reversible, falls with temperature. Chemisorption: chemical bond, specific, needs activation.
Freundlich: $\\dfrac{x}{m} = kP^{1/n}$, so $\\log\\dfrac xm = \\log k + \\tfrac1n\\log P$ is a straight line.

## Colloids
Particles 1–1000 nm. Tyndall effect (scatter light), Brownian motion, charge. Coagulation by ions: Hardy–Schulze rule — higher charge on the opposite ion coagulates more. Lyophilic colloids protect lyophobic ones (gold number).

## Catalysis
Homogeneous and heterogeneous; enzymes are biological catalysts. Promoters help, poisons stop catalysts.

Tip: Emulsions are colloids of liquid in liquid; soap is an emulsifier.`,

'c-hydrogen': `## Hydrogen
Isotopes: protium, deuterium, tritium. Hydrides: ionic (s-block), covalent (p-block), metallic (d-block).

## Water and hard water
Temporary hardness (bicarbonates) is removed by boiling; permanent hardness (sulphates, chlorides) by washing soda or ion exchange.

## Hydrogen peroxide
Can be an oxidant or a reductant (oxygen at −1). Its strength is given as volume strength: "10 volume" means 1 L gives 10 L of O₂ at STP, which is 1.79% w/V.

Tip: Heavy water slows neutrons in nuclear reactors.`,

'c-sblock': `## Alkali and alkaline earth metals
Large atoms with one or two outer electrons: strong reductants, low ionisation enthalpy, flame colours. Lithium is anomalous (small size, like Mg).
In liquid ammonia, alkali metals give blue solutions (solvated electrons).

## Compounds
Solubility and stability trends come from lattice energy vs hydration energy: carbonates and sulphates of group 2 become less soluble down the group, hydroxides more soluble.
Industrial: NaOH (chlor-alkali), Na₂CO₃ (Solvay), plaster of Paris (CaSO₄·½H₂O), cement.

Tip: Thermal stability of carbonates rises down the group as the cation gets bigger.`,

'c-metallurgy': `## Getting metals out
1. **Concentrate the ore:** gravity, froth flotation (sulphides), magnetic or leaching.
2. **Convert to oxide:** roasting (sulphides, in air) or calcination (carbonates, no air).
3. **Reduce:** with C or CO, or by electrolysis for very reactive metals.
4. **Refine:** distillation, liquation, electrolysis, zone refining, van Arkel.

## Ellingham diagram
Plots $\\Delta G^\\circ$ of oxide formation against $T$. A metal (or C) whose line lies **below** can reduce the oxide above it. CO formation slopes down, so carbon reduces most oxides at high temperature.

Tip: Aluminium is made by electrolysis of alumina in molten cryolite (Hall–Héroult).`,

'c-environment': `## Pollution and its chemistry
- **Smog:** classical (smoke + SO₂, reducing) and photochemical (NOₓ + hydrocarbons + sunlight → O₃, PAN; oxidising).
- **Acid rain:** SO₂ and NO₂ form acids, pH below 5.6.
- **Ozone hole:** CFCs release Cl radicals that destroy O₃ in chain reactions.
- **Greenhouse effect:** CO₂, CH₄, N₂O, water vapour trap infrared.
- **Water:** BOD measures organic pollution; eutrophication from fertilisers.

Tip: Green chemistry: prevent waste rather than treat it.`,

'c-polymers': `## Types
Addition (chain growth, e.g. polythene, PVC, Teflon) and condensation (step growth, losing small molecules, e.g. nylon-6,6, Terylene, Bakelite).

## Rubber
Natural rubber is cis-polyisoprene; vulcanisation with sulphur cross-links chains — harder, less sticky. Synthetic: neoprene, Buna-S, Buna-N.

## Biodegradable
PHBV and nylon-2-nylon-6 break down naturally.

Tip: Nylon-6 is made from caprolactam alone; nylon-6,6 from hexamethylenediamine + adipic acid.`,

'c-everyday': `## Drugs
Analgesics (aspirin, morphine), antipyretics, antacids (Mg(OH)₂, ranitidine), antihistamines, tranquilisers, antibiotics (bactericidal and bacteriostatic), antiseptics vs disinfectants (same chemical, different concentration).

## Food chemicals
Artificial sweeteners (aspartame, saccharin), preservatives (sodium benzoate), antioxidants (BHA, BHT).

## Cleansing agents
Soaps are sodium salts of fatty acids; they fail in hard water. Detergents (sulphonates) work in hard water; branched chains are not biodegradable.

Tip: Cationic detergents are also germicides.`
});
