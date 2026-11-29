/* v8.1 JEEForge syllabus taxonomy: one list of official chapters → topics for JEE Main, JEE Advanced and NEET UG.
   Exams: M = JEE Main 2027 (NTA syllabus, 24 Oct 2026), A = JEE Advanced (latest official: 2026, IIT Roorkee; the 2027
   syllabus from IIT Delhi is not out yet), N = NEET UG (latest official: NMC syllabus for 2026; 2027 not out yet).
   Each chapter: id, name (official wording, short), cls (11/12), ex (exams), alias (regex on our old `ch` names),
   topics: [name, keyword regex (lower-case text of chapter + question + key idea + solution), exams override?].
   The FIRST topic of a chapter is its fallback when no keyword matches (the audit counts those for review).
   Used by tools/syllabus_build.js (→ data/syllabus/*.json), tools/syllabus_tag.js (→ c/t on every question) and
   tools/syllabus_coverage.js (→ audit/syllabus_coverage.md). Keep chapter ids and topic names stable: questions store them. */
const MAN = ['M', 'A', 'N'], MA = ['M', 'A'], A = ['A'], MN = ['M', 'N'];
module.exports = {
  physics: [
    { id: 'p-units', name: 'Units and Measurements', cls: 11, ex: MAN, alias: /unit|dimension|measure|error|significant|vernier|screw gauge/, topics: [
      ['Units, SI system and significant figures', 'si unit|fundamental unit|derived unit|significant fig|least count|system of unit'],
      ['Errors in measurement', 'error|percentage error|relative error|absolute error|uncertaint'],
      ['Dimensional analysis', 'dimension|\\[m|mlt|dimensional']] },
    { id: 'p-kinematics', name: 'Kinematics', cls: 11, ex: MAN, alias: /kinematic|motion in a (straight )?line|motion in a plane|projectile|relative velocity/, topics: [
      ['Motion in a straight line and graphs', 'straight line|uniformly accelerat|v-t|x-t|position-time|velocity-time|retard|free fall|thrown (up|vertical)|dropped|average speed|instantaneous|from rest|acceleration|displacement|distance covered|velocity at t|x ?= ?[0-9t]|v ?= ?[0-9t]|position|stopping distance|trains?|car (moving|travell)'],
      ['Relative velocity', 'relative velocit|river|rain|boat|swim|with respect to'],
      ['Projectile motion', 'projectile|range|angle of projection|horizontal(ly)? thrown|time of flight|maximum height'],
      ['Uniform circular motion (kinematics)', 'circular motion|angular velocity|centripetal accel|uniform circular']] },
    { id: 'p-nlm', name: 'Laws of Motion', cls: 11, ex: MAN, alias: /laws of motion|newton|friction|nlm/, topics: [
      ['Newton\'s laws, momentum and impulse', 'newton\'s (first|second|third)|inertia|impulse|linear momentum|net force|apparent weight|lift|block of mass|recoil|resultant|weight|elevator|normal (force|reaction)|reaction force|f ?= ?ma'],
      ['Pulleys, constraints and equilibrium of forces', 'pulley|tension in|atwood|concurrent forces|block on block|connected by a string|massless string'],
      ['Friction', 'friction|kinetic friction|static friction|rough (surface|incline)|angle of repose|limiting friction'],
      ['Dynamics of circular motion (banking)', 'banked|banking|level road|circular road|centripetal force|turn|conical pendulum']] },
    { id: 'p-wep', name: 'Work, Energy and Power', cls: 11, ex: MAN, alias: /work|energy (&|and) power|collision/, topics: [
      ['Work and the work-energy theorem', 'work done|work-energy|kinetic energy|variable force|work energy theorem|f·d|joule'],
      ['Potential energy, springs and conservation of energy', 'potential energy|spring|conservative|mechanical energy|conservation of energy|compress'],
      ['Power', 'power|watt|horse|rate of doing'],
      ['Motion in a vertical circle', 'vertical circle|loop|lowest point|highest point|bob.*whirl'],
      ['Collisions', 'collision|elastic|inelastic|coefficient of restitution|collide|bounce']] },
    { id: 'p-rotation', name: 'Rotational Motion', cls: 11, ex: MAN, alias: /rotation|rigid body|centre of mass|center of mass|moment of inertia/, topics: [
      ['Centre of mass', 'centre of mass|center of mass|com |c\\.m'],
      ['Moment of inertia and radius of gyration', 'moment of inertia|radius of gyration|parallel axis|perpendicular axis|mr²|mr\\^2'],
      ['Torque, angular momentum and its conservation', 'torque|angular momentum|angular impulse|conservation of angular|spinning|skater|angular velocity|angular acceleration|rpm|iω|τ ?=|α ?=|pivot|disc|rod'],
      ['Rolling motion', 'rolling|rolls|slipping|without slip|incline.*(sphere|cylinder|ring|disc)'],
      ['Equilibrium of rigid bodies', 'equilibrium of|ladder|rigid body equil|toppl|beam|moments']] },
    { id: 'p-gravitation', name: 'Gravitation', cls: 11, ex: MAN, alias: /gravitation|satellite|kepler|escape/, topics: [
      ['Law of gravitation and acceleration due to gravity', 'universal law|gravitational force|acceleration due to gravity|value of g|altitude|depth|g at|g\'|newton\'s law of gravitation'],
      ['Kepler\'s laws', 'kepler|areal velocity|time period.*planet|planet.*period'],
      ['Gravitational potential and energy', 'gravitational potential|potential energy|field intensity|gravitational field'],
      ['Satellites and escape velocity', 'satellite|escape|orbital velocity|orbit|geostationary|binding energy']] },
    { id: 'p-matter', name: 'Properties of Solids and Liquids', cls: 11, ex: MAN, alias: /properties of (matter|solids)|fluid|elastic|surface tension|viscos|thermal propert|calorimetr|heat transfer|bulk/, topics: [
      ['Elasticity (stress, strain, moduli)', 'stress|strain|young|bulk modulus|modulus of rigidity|hooke|elastic|poisson'],
      ['Fluid pressure, Pascal\'s law and buoyancy', 'pressure|pascal|hydraulic|buoyan|archimedes|float|submerged|density of liquid'],
      ['Viscosity and Stokes\' law', 'viscos|stokes|terminal velocity|streamline|turbulent|reynolds|critical velocity'],
      ['Bernoulli\'s principle and continuity', 'bernoulli|continuity|venturi|torricelli|efflux|flow rate'],
      ['Surface tension and capillarity', 'surface tension|surface energy|capillar|angle of contact|drop|bubble|excess pressure'],
      ['Thermal expansion and calorimetry', 'thermal expansion|coefficient of (linear|volume)|calorimet|specific heat|latent heat|change of state|melting|mixture|water equivalent'],
      ['Heat transfer: conduction, convection, radiation', 'conduction|convection|radiation|thermal conductivity|stefan|wien|newton\'s law of cooling|black body|emissiv']] },
    { id: 'p-thermo', name: 'Thermodynamics', cls: 11, ex: MAN, alias: /thermodynamic|thermal physics/, topics: [
      ['First law, heat, work and internal energy', 'first law|internal energy|zeroth|heat supplied|work done by (the )?gas|du|δu|cv|cp'],
      ['Thermodynamic processes (isothermal, adiabatic, cyclic)', 'isotherm|adiabat|isobar|isochor|cyclic|polytropic|process|pv\\^|γ'],
      ['Second law, heat engines and refrigerators', 'second law|carnot|efficiency|engine|refrigerator|reversible|irreversible|coefficient of performance|entropy']] },
    { id: 'p-ktg', name: 'Kinetic Theory of Gases', cls: 11, ex: MAN, alias: /kinetic theory|ktg|gas law|ideal gas/, topics: [
      ['Ideal gas equation', 'ideal gas|pv ?= ?nrt|equation of state|gas law|boyle|charles'],
      ['Pressure, temperature and rms speed', 'rms|root mean square|most probable|average speed|kinetic energy of (gas|molecule)|kinetic interpretation'],
      ['Degrees of freedom and specific heats', 'degrees? of freedom|equipartition|monatomic|diatomic|specific heat of gas|cp/cv|γ'],
      ['Mean free path', 'mean free path|collision frequency|avogadro']] },
    { id: 'p-shm-waves', name: 'Oscillations and Waves', cls: 11, ex: MAN, alias: /oscillat|wave(?!s? optic)|shm|simple harmonic|sound|pendulum/, topics: [
      ['Simple harmonic motion', 'shm|simple harmonic|amplitude|phase|x ?= ?a ?sin|energy in shm|oscillat'],
      ['Spring and pendulum systems', 'pendulum|spring constant|spring-mass|mass attached|time period of|k ?=|springs in'],
      ['Wave motion and speed of waves', 'wave speed|speed of (sound|wave)|transverse|longitudinal|progressive|wave equation|wavelength|y ?= ?a ?sin'],
      ['Superposition, standing waves, strings and pipes', 'standing wave|stationary|string|organ pipe|closed pipe|open pipe|harmonic|overtone|node|antinode|resonance tube|sonometer'],
      ['Beats', 'beat'],
      ['Doppler effect', 'doppler|source moving|observer moving|apparent frequency', A]] },
    { id: 'p-electrostatics', name: 'Electrostatics', cls: 12, ex: MAN, alias: /electrostat|capacit|coulomb|gauss|electric (field|potential|charge)/, topics: [
      ['Charges and Coulomb\'s law', 'coulomb|point charge|charges? q|quantisation|conservation of charge|force between'],
      ['Electric field and dipole', 'electric field|field lines|dipole|torque on (a|the) dipole|field due to'],
      ['Gauss\'s law', 'gauss|flux|infinite (wire|sheet|plane)|spherical shell|uniformly charged'],
      ['Electric potential and potential energy', 'potential|equipotential|potential energy|volt|work done in moving'],
      ['Capacitors and dielectrics', 'capacit|dielectric|parallel plate|energy stored|farad|series and parallel']] },
    { id: 'p-current', name: 'Current Electricity', cls: 12, ex: MAN, alias: /current electricity|resist|circuit|ohm|kirchhoff|wheatstone|potentiometer/, topics: [
      ['Drift velocity, Ohm\'s law and resistivity', 'drift|mobility|ohm|resistivity|conductivity|temperature coefficient|current density'],
      ['Combination of resistors', 'resistors? in (series|parallel)|equivalent resistance|combination of resistors|resistor network|star-delta|ohm resistors'],
      ['Cells, emf and internal resistance', 'emf|internal resistance|cell|terminal voltage|battery'],
      ['Kirchhoff\'s laws, Wheatstone and metre bridge', 'kirchhoff|wheatstone|metre bridge|meter bridge|junction rule|loop rule|potentiometer|balanced bridge'],
      ['Electrical energy and power', 'power|heat produced|joule heating|energy consumed|bulb|watt|kwh']] },
    { id: 'p-magnetism', name: 'Magnetic Effects of Current and Magnetism', cls: 12, ex: MAN, alias: /magnet|biot|ampere|cyclotron|lorentz|galvanometer|current loop|current-carrying|charged particle|mass spectrometer|solenoid|helical|moving charge|velocity selector/, topics: [
      ['Biot–Savart law', 'biot|circular loop|field at (the )?centre|arc|current element'],
      ['Ampere\'s law and solenoids', 'ampere|solenoid|toroid|long (straight )?wire'],
      ['Force on moving charges (Lorentz force)', 'lorentz|moving charge|cyclotron|helical|radius of (the )?path|charged particle.*magnetic|qvb'],
      ['Force and torque on current loops, galvanometer', 'torque on (a|the) (current|coil|loop)|galvanometer|ammeter|voltmeter|shunt|parallel (wires|conductors)|force between'],
      ['Magnetic dipole and bar magnet', 'bar magnet|magnetic dipole|magnetic moment|axial|equatorial|earth\'s magnetic'],
      ['Magnetic materials', 'para|dia|ferro|susceptib|permeab|curie|hysteresis|magnetisation|magnetization']] },
    { id: 'p-emi-ac', name: 'Electromagnetic Induction and Alternating Currents', cls: 12, ex: MAN, alias: /induction|alternating|\bac\b|induct|transformer|faraday|lenz|motional|eddy|emf in|emf from|back-emf|emf —|lcr|rms|reactance|resonance|power factor|wattless|quality factor|half-power|bandwidth|coupling|active and reactive/, topics: [
      ['Faraday\'s and Lenz\'s laws, eddy currents', 'faraday|lenz|induced emf|motional|flux change|eddy|rotating (rod|coil)'],
      ['Self and mutual inductance', 'self.?inductance|mutual|inductor|henry|energy stored in (an )?inductor'],
      ['AC: rms values, reactance and impedance', 'rms|peak|reactance|impedance|phasor|alternating'],
      ['LCR circuits, resonance and power', 'lcr|resonan|power factor|wattless|quality factor|average power'],
      ['AC generator and transformer', 'generator|transformer|turns ratio|step.?up|step.?down'],
      ['LR, RC and LC transients', 'time constant|charging|discharging|growth of current|decay of current|lc oscillation', A]] },
    { id: 'p-emw', name: 'Electromagnetic Waves', cls: 12, ex: MAN, alias: /electromagnetic wave|em wave/, topics: [
      ['Displacement current and EM wave properties', 'displacement current|maxwell|e0|b0|transverse|poynting|intensity|speed of em|c ?= ?1'],
      ['Electromagnetic spectrum and uses', 'spectrum|radio|microwave|infrared|ultraviolet|x-ray|gamma|visible']] },
    { id: 'p-optics', name: 'Optics', cls: 12, ex: MAN, alias: /optic|lens|mirror|refraction|reflection|prism|interference|diffraction|polari/, topics: [
      ['Reflection and spherical mirrors', 'mirror|reflection|concave mirror|convex mirror|plane mirror'],
      ['Refraction and total internal reflection', 'refraction|refractive index|snell|total internal|critical angle|apparent depth|glass slab'],
      ['Lenses and lens maker\'s formula', 'lens|focal length|power of (a|the) lens|lens maker|combination of lenses|magnification'],
      ['Prism and dispersion', 'prism|deviation|dispersion|minimum deviation'],
      ['Optical instruments', 'microscope|telescope|magnifying power|eye|resolving'],
      ['Wavefronts and Huygens\' principle', 'huygens|wavefront'],
      ['Interference and Young\'s double slit', 'interference|young|ydse|double.?slit|fringe|coherent|path difference'],
      ['Diffraction', 'diffraction|single slit|central maximum'],
      ['Polarisation', 'polari|brewster|malus|polaroid']] },
    { id: 'p-dual', name: 'Dual Nature of Matter and Radiation', cls: 12, ex: MAN, alias: /dual nature|photoelectric|de broglie|photon/, topics: [
      ['Photoelectric effect', 'photoelectric|work function|stopping potential|threshold|photo.?current|einstein|photon'],
      ['Matter waves (de Broglie)', 'de broglie|matter wave|wavelength of (an )?electron|davisson']] },
    { id: 'p-atoms-nuclei', name: 'Atoms and Nuclei', cls: 12, ex: MAN, alias: /atom|nucle|modern physics|radioactiv|x.?ray|bohr/, topics: [
      ['Rutherford and Bohr models, hydrogen spectrum', 'rutherford|alpha.?particle scattering|bohr|hydrogen spectrum|energy level|lyman|balmer|paschen|orbit|rydberg|ionisation energy|ionization energy'],
      ['Nucleus, mass defect and binding energy', 'mass defect|binding energy|nuclear radius|nucleon|mass-energy|amu|e ?= ?mc'],
      ['Nuclear fission and fusion', 'fission|fusion|reactor|chain reaction'],
      ['Radioactivity and decay', 'radioactiv|half.?life|decay|activity|alpha decay|beta decay|mean life|disintegrat', A],
      ['X-rays', 'x.?ray|moseley|cut.?off wavelength', A]] },
    { id: 'p-electronics', name: 'Electronic Devices', cls: 12, ex: MAN, alias: /semiconductor|electronic|diode|logic gate|transistor/, topics: [
      ['Semiconductors and p-n junction', 'semiconductor|intrinsic|extrinsic|n-type|p-type|doping|hole|band gap|depletion|p-n|pn junction|forward bias|reverse bias'],
      ['Diode as a rectifier', 'rectifier|half.?wave|full.?wave|ripple'],
      ['LED, photodiode, solar cell and Zener diode', 'led|photodiode|solar cell|zener|voltage regulator'],
      ['Logic gates', 'logic gate|nand|nor|and gate|or gate|not gate|truth table|boolean']] },
    { id: 'p-experiments', name: 'Experimental Skills', cls: 12, ex: MAN, alias: /experiment|practical/, topics: [
      ['Vernier callipers and screw gauge', 'vernier|screw gauge|least count|zero error|pitch'],
      ['Mechanics and heat experiments', 'pendulum.*graph|moments|young\'s modulus.*wire|searle|surface tension.*capillary|viscosity.*ball|specific heat.*mixture|resonance tube|cooling curve'],
      ['Electricity and optics experiments', 'metre bridge|meter bridge|ohm\'s law experiment|galvanometer.*half|u-v|focal length.*method|refractive index.*prism|i-v characteristic|identification of']] }
  ],
  chemistry: [
    { id: 'c-basic', name: 'Some Basic Concepts in Chemistry', cls: 11, ex: MAN, alias: /basic concept|mole concept|stoichiom|avogadro/, topics: [
      ['Laws of chemical combination and atomic masses', 'law of (definite|multiple|conservation|reciprocal)|dalton|atomic mass|molecular mass|gay.?lussac'],
      ['Mole concept and molar mass', 'mole|avogadro|molar mass|number of (atoms|molecules)|gram atom'],
      ['Percentage composition, empirical and molecular formula', 'percentage composition|empirical|molecular formula|% by mass'],
      ['Stoichiometry and limiting reagent', 'stoichiom|limiting reagent|balanced equation|yield|excess']] },
    { id: 'c-atom', name: 'Atomic Structure', cls: 11, ex: MAN, alias: /atomic structure|quantum number|orbital/, topics: [
      ['Bohr model and hydrogen spectrum', 'bohr|hydrogen spectrum|lyman|balmer|rydberg|radius of (the )?orbit|energy of (the )?electron'],
      ['Dual nature, uncertainty and EM radiation', 'de broglie|heisenberg|uncertainty|photoelectric|electromagnetic radiation|wave number|frequency of|planck'],
      ['Quantum numbers and orbitals', 'quantum number|orbital|nodes?|azimuthal|magnetic quantum|spin|ψ|psi|radial'],
      ['Electronic configuration (Aufbau, Pauli, Hund)', 'electronic configuration|aufbau|pauli|hund|half.?filled|exchange energy|configuration of']] },
    { id: 'c-bonding', name: 'Chemical Bonding and Molecular Structure', cls: 11, ex: MAN, alias: /bond|vsepr|hybridi|molecular orbital|lewis|resonance|dipole/, topics: [
      ['Ionic bonding and lattice enthalpy', 'ionic bond|lattice (energy|enthalpy)|born.?haber|electrovalent'],
      ['Fajans\' rule, polarity and dipole moment', 'fajan|polari|dipole moment|covalent character|electronegativ'],
      ['VSEPR theory and shapes of molecules', 'vsepr|shape|geometry|lone pair|bond angle|see.?saw|t.?shape|square pyramid'],
      ['Valence bond theory, hybridisation and resonance', 'hybridi|sp3|sp2|sp3d|valence bond|resonance|sigma|pi bond|formal charge|lewis'],
      ['Molecular orbital theory and bond order', 'molecular orbital|mot|bond order|paramagnetic|diamagnetic|homonuclear|lcao|bond length|bond energy'],
      ['Hydrogen bonding and metallic bonding', 'hydrogen bond|metallic bond|van der waals']] },
    { id: 'c-thermo', name: 'Chemical Thermodynamics', cls: 11, ex: MAN, alias: /thermodynamic|enthalp|hess|entropy|gibbs|born.?haber|bond enthalpy|state function|heat capacity|kirchhoff/, topics: [
      ['System, state functions, work and heat', 'state function|extensive|intensive|system|surroundings|isothermal|work done|reversible'],
      ['First law, enthalpy and heat capacity', 'first law|internal energy|δh|δu|enthalpy change|heat capacity|cp|cv|δng'],
      ['Hess\'s law and enthalpies of reactions', 'hess|enthalpy of (formation|combustion|neutrali|atomi|solution|hydration|sublimation)|bond (dissociation )?enthalpy|bond energy|kirchhoff'],
      ['Entropy, Gibbs energy and spontaneity', 'entropy|gibbs|spontane|δs|δg|third law'],
      ['Gibbs energy and equilibrium constant', 'δg°|δg ?= ?-rt|ln ?k|equilibrium constant.*gibbs|gibbs.*equilibrium']] },
    { id: 'c-solutions', name: 'Solutions', cls: 12, ex: MAN, alias: /solution(?!.*electro)|colligative|raoult/, topics: [
      ['Concentration of solutions', 'molality|molarity|mole fraction|normality|ppm|% (w|by)|concentration'],
      ['Raoult\'s law, ideal and non-ideal solutions', 'raoult|vapour pressure|vapor pressure|ideal solution|non-ideal|azeotrop|positive deviation|negative deviation'],
      ['Colligative properties', 'colligative|freezing point|boiling point|osmotic|relative lowering|cryoscopic|ebullioscopic'],
      ['van\'t Hoff factor and abnormal molar mass', 'van\'t hoff|vant hoff|abnormal|association|dissociation.*colligative|i ?=']] },
    { id: 'c-equilibrium', name: 'Equilibrium', cls: 11, ex: MAN, alias: /equilibri|ph|buffer|ksp|solubility product|acid|base|hydrolysis|le chatelier|kp|kc|ice table|ionic product/, topics: [
      ['Physical equilibria and Henry\'s law', 'henry|physical equilibri|solid.?liquid|liquid.?gas|dissolution of gas'],
      ['Law of mass action, Kc and Kp', 'kc|kp|law of mass action|equilibrium constant|reaction quotient|degree of dissociation|ice table'],
      ['Le Chatelier\'s principle', 'le chatelier|effect of (pressure|temperature|volume|inert|catalyst)|shift|haber|contact process'],
      ['Acids, bases and pH', 'arrhenius acid|bronsted|brønsted|lewis acid|conjugate|ph of|poh|ka|kb|ionisation constant|ionization constant|strong acid|weak acid|weak base|ionic product of water|kw'],
      ['Hydrolysis of salts', 'hydrolysis|salt of (a )?weak'],
      ['Buffer solutions', 'buffer|henderson'],
      ['Solubility product and common ion effect', 'ksp|solubility product|common ion|precipitat|sparingly soluble|molar solubility']] },
    { id: 'c-electrochem', name: 'Redox Reactions and Electrochemistry', cls: 12, ex: MAN, alias: /redox|electrochem|oxidation number|nernst|conductance|cell potential|electrolys/, topics: [
      ['Oxidation number and balancing redox reactions', 'oxidation number|oxidation state|redox|balanc|oxidising agent|reducing agent|disproportion|n.?factor'],
      ['Conductance and Kohlrausch\'s law', 'conductance|conductivity|molar conductivity|kohlrausch|limiting molar|cell constant'],
      ['Galvanic cells and electrode potentials', 'galvanic|daniell|electrode potential|e°|standard reduction|cell potential|emf of|salt bridge|electrochemical series'],
      ['Nernst equation and Gibbs energy', 'nernst|δg ?= ?-nfe|concentration cell|log ?q'],
      ['Electrolysis and Faraday\'s laws', 'electrolys|faraday|deposit|charge passed|coulomb'],
      ['Batteries, fuel cells and corrosion', 'dry cell|lead accumulator|battery|fuel cell|corrosion|rust']] },
    { id: 'c-kinetics', name: 'Chemical Kinetics', cls: 12, ex: MAN, alias: /kinetic(?! theory)|rate (law|of reaction|constant)|half.?life|arrhenius|order|molecularity|activation energy|collision theory|catalyst on|van't hoff rule|temperature coefficient|transition state/, topics: [
      ['Rate of reaction and factors', 'rate of (a )?reaction|average rate|instantaneous rate|factors affecting'],
      ['Order, molecularity and rate law', 'order|molecularity|rate law|rate constant|units of k|initial rate|mechanism|elementary'],
      ['Integrated rate laws and half-life', 'integrated|half.?life|first.?order|zero.?order|second.?order|t1/2|t½|pseudo'],
      ['Temperature, Arrhenius equation and activation energy', 'arrhenius|activation energy|temperature coefficient|ea|pre-?exponential|catalyst'],
      ['Collision theory', 'collision theory|collision frequency|effective collision|transition state']] },
    { id: 'c-periodic', name: 'Classification of Elements and Periodicity', cls: 11, ex: MAN, alias: /periodic|classification of elements/, topics: [
      ['Periodic law and the periodic table', 'periodic law|mendeleev|modern periodic|block|group|period|atomic number'],
      ['Atomic and ionic radii', 'radius|radii|isoelectronic|size'],
      ['Ionisation enthalpy and electron gain enthalpy', 'ionisation (enthalpy|energy)|ionization (enthalpy|energy)|electron gain|electron affinity'],
      ['Electronegativity, valence and reactivity', 'electronegativ|valence|valency|oxidation state|reactivity|metallic character|acidic oxide|basic oxide']] },
    { id: 'c-pblock', name: 'p-Block Elements', cls: 12, ex: MAN, alias: /p.?block|group 1[3-8]|halogen|noble gas|boron|carbon family|nitrogen family|oxygen family/, topics: [
      ['Group 13 (boron family)', 'boron|borax|diborane|alum|alumin|group 13|thallium|gallium|boric'],
      ['Group 14 (carbon family)', 'carbon family|silicon|silica|silicone|tin|lead|germanium|group 14|co2|carbon monoxide|graphite|diamond|fullerene'],
      ['Group 15 (nitrogen family)', 'nitrogen|ammonia|nitric|phosph|group 15|arsenic|bismuth|pcl5|pcl3|n2o'],
      ['Group 16 (oxygen family)', 'oxygen|ozone|sulph|sulfur|so2|h2so4|group 16|selenium|tellurium|oxide'],
      ['Group 17 (halogens)', 'halogen|chlorine|fluorine|bromine|iodine|interhalogen|hcl|group 17|bleach|oxoacid'],
      ['Group 18 (noble gases)', 'noble gas|xenon|xef|helium|neon|argon|krypton|group 18'],
      ['General trends and anomalous first elements', 'inert pair|anomalous|trend|first element']] },
    { id: 'c-dfblock', name: 'd- and f-Block Elements', cls: 12, ex: MAN, alias: /d.?(&|and).?f|d.?block|f.?block|transition|lanthan|actin|oxidation states|magnetic moment|alloys|catalytic propert|oxidising power/, topics: [
      ['Properties of transition elements', 'transition|oxidation states?|colour|color|magnetic moment|catalytic|interstitial|alloy|spin.?only|d-d|variable'],
      ['Potassium dichromate and permanganate', 'k2cr2o7|kmno4|dichromate|permanganate|chromate'],
      ['Lanthanoids and lanthanoid contraction', 'lanthan|4f'],
      ['Actinoids', 'actin|5f|uranium|thorium']] },
    { id: 'c-coord', name: 'Coordination Compounds', cls: 12, ex: MAN, alias: /co.?ordination|complex|ligand|werner|cfse|crystal field/, topics: [
      ['Werner\'s theory, ligands and denticity', 'werner|ligand|denticity|chelat|coordination number|ambident|edta|primary valence|secondary valence'],
      ['IUPAC nomenclature of complexes', 'iupac|name of|nomenclature|formula of the complex'],
      ['Isomerism in complexes', 'isomer|geometrical|optical|linkage|ionisation isomer|ionization isomer|hydrate|cis|trans|fac|mer'],
      ['Valence bond theory of complexes', 'vbt|valence bond|inner orbital|outer orbital|hybridi|d2sp3|sp3d2|dsp2'],
      ['Crystal field theory, colour and magnetism', 'crystal field|cfse|cft|spectrochemical|high spin|low spin|δo|δt|colour|color|magnetic'],
      ['Stability and importance of complexes', 'stability constant|chelate effect|biological|qualitative analysis|extraction of metals|haemoglobin|chlorophyll|cisplatin']] },
    { id: 'c-purification', name: 'Purification and Characterisation of Organic Compounds', cls: 11, ex: MAN, alias: /purification|characteri|chromatograph|lassaigne|kjeldahl|dumas|carius/, topics: [
      ['Methods of purification and chromatography', 'crystalli|sublimation|distillation|steam distillation|differential extraction|chromatograph|rf value'],
      ['Qualitative analysis of elements (Lassaigne\'s test)', 'lassaigne|sodium fusion|detection of (nitrogen|sulphur|halogen|phosph)|prussian blue|beilstein'],
      ['Quantitative analysis (Dumas, Kjeldahl, Carius)', 'dumas|kjeldahl|carius|estimation of|percentage of (carbon|nitrogen|sulphur|halogen)|liebig']] },
    { id: 'c-goc', name: 'Some Basic Principles of Organic Chemistry', cls: 11, ex: MAN, alias: /organic: basic|basic principles of organic|general organic|goc|isomerism|nomenclature|stereo|carbocation|ambident|acidity|basicity/, topics: [
      ['Classification and IUPAC nomenclature', 'iupac|nomenclature|name of|functional group|homologous|classification of organic'],
      ['Structural isomerism', 'structural isomer|chain isomer|position isomer|functional isomer|metamer|tautomer|number of isomers'],
      ['Stereoisomerism (geometrical and optical)', 'stereo|optical|chiral|enantiomer|diastereomer|meso|r/s|cis|trans|geometrical isomer|racemi|e/z'],
      ['Reaction intermediates (carbocations, radicals, carbanions)', 'carbocation|carbanion|free radical|carbene|intermediate|stability of|homolytic|heterolytic|electrophile|nucleophile'],
      ['Electronic effects (inductive, resonance, hyperconjugation)', 'inductive|resonance|mesomeric|hyperconjugation|electromeric|\\+i effect|-i effect|\\+m effect|-m effect'],
      ['Acidity and basicity of organic compounds', 'acidic strength|acidity|basicity|basic strength|pka|most acidic|least acidic|most basic'],
      ['Types of organic reactions', 'substitution|addition|elimination|rearrangement|type of reaction']] },
    { id: 'c-hydrocarbons', name: 'Hydrocarbons', cls: 11, ex: MAN, alias: /hydrocarbon|alkane|alkene|alkyne|benzene|aromatic/, topics: [
      ['Alkanes and conformations', 'alkane|conformation|newman|sawhorse|staggered|eclipsed|halogenation of alkane|wurtz|free radical substitution|methane|ethane'],
      ['Alkenes (Markovnikov, peroxide effect, ozonolysis)', 'alkene|markovnikov|markownikoff|peroxide|anti-markovnikov|ozonolysis|hydroboration|electrophilic addition|ethene|propene'],
      ['Alkynes', 'alkyne|acetylene|ethyne|terminal alkyne|acidic hydrogen|lindlar'],
      ['Benzene, aromaticity and electrophilic substitution', 'benzene|aromatic|huckel|hückel|nitration|friedel|electrophilic (aromatic )?substitution|directive|ortho|para|meta|toluene|arene']] },
    { id: 'c-halo', name: 'Organic Compounds Containing Halogens', cls: 12, ex: MAN, alias: /halo(alkane|arene|gen)|alkyl halide|sn1|sn2|e2|swarts|finkelstein|allylic|vinyl|agno|saytzeff|hofmann \(bulky|elimination|snar|nucleophilic aromatic/, topics: [
      ['Preparation and properties of haloalkanes', 'preparation of (alkyl|halo)|swarts|finkelstein|thionyl|pcl5|hx|alkyl halide|haloalkane|boiling point'],
      ['SN1, SN2 and elimination mechanisms', 'sn1|sn2|e1|e2|nucleophilic substitution|elimination|saytzeff|zaitsev|hofmann elimination|inversion|racemi|walden'],
      ['Haloarenes', 'haloarene|aryl halide|chlorobenzene|snar|benzyne|dow'],
      ['Polyhalogen compounds and uses', 'chloroform|iodoform|freon|ddt|carbon tetrachloride|polyhalogen']] },
    { id: 'c-oxygen', name: 'Organic Compounds Containing Oxygen', cls: 12, ex: MAN, alias: /oxygen\)|alcohol|phenol|ether|aldehyde|ketone|carboxyl|carbonyl|esterif|grignard|reimer|kolbe|lucas|iodoform test|cannizzaro|aldol/, topics: [
      ['Alcohols', 'alcohol|lucas|dehydration|primary alcohol|secondary alcohol|tertiary alcohol|victor meyer|ethanol|methanol|oxidation of alcohol'],
      ['Phenols', 'phenol|reimer|kolbe|fries|picric|azo coupling|cresol'],
      ['Ethers', 'ether|williamson|anisole|hi cleav'],
      ['Aldehydes and ketones: nucleophilic addition', 'aldehyde|ketone|carbonyl|nucleophilic addition|hcn|hydrazone|oxime|semicarbazone|grignard|tollens|fehling|wolff|clemmensen'],
      ['Aldol, Cannizzaro and haloform reactions', 'aldol|cannizzaro|haloform|iodoform|α-hydrogen|alpha.?hydrogen|crossed'],
      ['Carboxylic acids and derivatives', 'carboxylic|acid strength|ester|amide|anhydride|acid chloride|hvz|decarboxyl|benzoic|acetic acid']] },
    { id: 'c-nitrogen', name: 'Organic Compounds Containing Nitrogen', cls: 12, ex: MAN, alias: /nitrogen\)|amine|diazonium|nitro/, topics: [
      ['Amines: structure and basicity', 'basicity|basic character|pkb|primary amine|secondary amine|tertiary amine|aniline|structure of amine|hinsberg'],
      ['Preparation and reactions of amines', 'gabriel|hofmann bromamide|carbylamine|reduction of nitro|amine.*prepar|acetylation|nitro compound'],
      ['Diazonium salts', 'diazonium|sandmeyer|gattermann|coupling|benzenediazonium|diazotisation|diazotization']] },
    { id: 'c-biomolecules', name: 'Biomolecules', cls: 12, ex: MAN, alias: /biomolecul/, topics: [
      ['Carbohydrates', 'carbohydrate|glucose|fructose|sucrose|lactose|maltose|starch|cellulose|aldose|ketose|anomer|mutarotation|glycosidic|reducing sugar'],
      ['Amino acids and proteins', 'amino acid|protein|peptide|zwitterion|denaturation|primary structure|secondary structure|helix|essential amino'],
      ['Enzymes, vitamins and hormones', 'enzyme|vitamin|hormone|deficiency|insulin|thyroxine'],
      ['Nucleic acids', 'dna|rna|nucleic|nucleotide|nucleoside|base pair|adenine|guanine|thymine|uracil|cytosine']] },
    { id: 'c-practical', name: 'Principles Related to Practical Chemistry', cls: 12, ex: MAN, alias: /practical/, topics: [
      ['Detection of elements and functional groups', 'test for|functional group|detection|lassaigne|ferric chloride|2,4-dnp|tollens|fehling|ninhydrin|litmus|bicarbonate test'],
      ['Qualitative salt analysis', 'salt analysis|cation|anion|group reagent|precipitate|brown ring|flame test|nessler|h2s'],
      ['Titrations and indicators', 'titrat|indicator|phenolphthalein|methyl orange|mohr\'s salt.*kmno4|oxalic acid'],
      ['Preparations and experiments', 'mohr\'s salt|potash alum|acetanilide|aniline yellow|enthalpy of (solution|neutrali)|lyophilic|lyophobic|kinetic study']] },
    // JEE Advanced only (no longer in JEE Main 2027 / NEET UG 2026)
    { id: 'c-states', name: 'States of Matter: Gases and Liquids', cls: 11, ex: A, alias: /states of matter|gas(es)?\b|gaseous|van der waals|boyle|charles|graham|dalton's law|gay-lussac|critical constant|compressibility|liquid state|kinetic theory|rms speed/, topics: [
      ['Gas laws and ideal gas equation', 'boyle|charles|gay.?lussac|avogadro|ideal gas|pv ?= ?nrt|combined gas'],
      ['Dalton\'s and Graham\'s laws', 'dalton|partial pressure|graham|diffusion|effusion'],
      ['Kinetic theory and molecular speeds', 'kinetic theory|rms|most probable|average speed|maxwell'],
      ['Real gases and van der Waals equation', 'van der waals|real gas|compressibility|critical|boyle temperature|liquefaction'],
      ['Liquid state: vapour pressure, viscosity, surface tension', 'liquid state|surface tension|viscosity|vapour pressure of liquid']] },
    { id: 'c-solid', name: 'Solid State', cls: 12, ex: A, alias: /solid state/, topics: [
      ['Crystal lattices and unit cells', 'unit cell|lattice|bcc|fcc|ccp|hcp|simple cubic|coordination number|crystal system|bravais'],
      ['Packing efficiency, density and voids', 'packing|efficiency|density of|void|tetrahedral|octahedral|radius ratio'],
      ['Defects and properties of solids', 'defect|schottky|frenkel|f-centre|non-stoichiometric|semiconductor|magnetic propert']] },
    { id: 'c-surface', name: 'Surface Chemistry', cls: 12, ex: A, alias: /surface chem|adsorption|colloid|catalysis|emulsion|micelle|freundlich|langmuir/, topics: [
      ['Adsorption and isotherms', 'adsorption|physisorption|chemisorption|freundlich|langmuir|isotherm'],
      ['Catalysis', 'catalys|catalyst|promoter|poison|enzyme catalysis|zeolite'],
      ['Colloids and emulsions', 'colloid|sols?\\b|tyndall|brownian|hardy|gold number|peptization|coagulation|emulsion|micelle|lyophilic|lyophobic|zeta']] },
    { id: 'c-hydrogen', name: 'Hydrogen', cls: 11, ex: A, alias: /hydrogen\b(?! bond)|hydride|heavy water|hydrogen peroxide/, topics: [
      ['Hydrogen, hydrides, water and hydrogen peroxide', 'hydride|heavy water|d2o|h2o2|hydrogen peroxide|hard water|isotope of hydrogen']] },
    { id: 'c-sblock', name: 's-Block Elements', cls: 11, ex: A, alias: /s.?block|alkali|alkaline earth/, topics: [
      ['Alkali metals', 'alkali metal|sodium|potassium|lithium|caesium|naoh|na2co3|solvay'],
      ['Alkaline earth metals', 'alkaline earth|magnesium|calcium|beryllium|barium|plaster|cement|caco3']] },
    { id: 'c-metallurgy', name: 'Isolation of Metals (Metallurgy)', cls: 12, ex: A, alias: /metallurg|isolation of|ore|extraction/, topics: [
      ['Ores, concentration and extraction of metals', 'ore|froth|calcination|roasting|smelting|ellingham|refining|extraction|metallurg|blast furnace|electrolytic refining|zone refining']] },
    { id: 'c-environment', name: 'Environmental Chemistry', cls: 11, ex: A, alias: /environment/, topics: [
      ['Pollution of air, water and soil', 'pollution|smog|ozone (layer|depletion|hole)|acid rain|greenhouse|bod|cod|pollutant']] },
    { id: 'c-polymers', name: 'Polymers', cls: 12, ex: A, alias: /polymer/, topics: [
      ['Polymers: types and preparation', 'polymer|nylon|terylene|bakelite|teflon|pvc|rubber|monomer|condensation polymer|addition polymer']] },
    { id: 'c-everyday', name: 'Chemistry in Everyday Life', cls: 12, ex: A, alias: /everyday life/, topics: [
      ['Drugs, food chemicals and cleansing agents', 'drug|antibiotic|analgesic|antiseptic|antacid|tranquil|detergent|soap|sweetener|preservative']] }
  ],
  mathematics: [
    { id: 'm-sets', name: 'Sets, Relations and Functions', cls: 11, ex: MA, alias: /^sets|relation|function(?!s? ?&? ?equation)/, topics: [
      ['Sets, Venn diagrams and power set', 'set|venn|power set|subset|union|intersection|complement'],
      ['Relations and equivalence relations', 'relation|reflexive|symmetric|transitive|equivalence'],
      ['Functions: types and composition', 'one-one|onto|injective|surjective|bijective|composition|fog|gof|into|many-one|function'],
      ['Domain, range and inverse of functions', 'domain|range|inverse of|periodic|even function|odd function|greatest integer|\\[x\\]', A]] },
    { id: 'm-complex-quad', name: 'Complex Numbers and Quadratic Equations', cls: 11, ex: MA, alias: /complex|quadratic|polynomial/, topics: [
      ['Algebra of complex numbers', 'complex number|a ?\\+ ?ib|i\\^|conjugate|real part|imaginary part|iota'],
      ['Modulus, argument and Argand plane', 'modulus|argument|argand|polar form|\\|z\\||locus of z|amplitude'],
      ['Cube roots of unity and De Moivre', 'cube root|ω|omega|de moivre|roots of unity', A],
      ['Quadratic equations and nature of roots', 'quadratic|discriminant|nature of roots|real roots|equal roots|b²-4ac|b\\^2-4ac'],
      ['Relations between roots and coefficients', 'sum of (the )?roots|product of (the )?roots|α ?\\+ ?β|αβ|alpha|roots (are )?α|formation of']] },
    { id: 'm-matrices', name: 'Matrices and Determinants', cls: 12, ex: MA, alias: /matri|determinant/, topics: [
      ['Matrix algebra and types of matrices', 'matrix|matrices|symmetric|skew|transpose|identity|order of|a\\^2|trace|orthogonal|idempotent|nilpotent'],
      ['Determinants and their properties', 'determinant|\\|a\\||minor|cofactor|area of (a )?triangle'],
      ['Adjoint and inverse', 'adjoint|adj|inverse'],
      ['Systems of linear equations', 'system of (linear )?equations|consistent|inconsistent|cramer|unique solution|infinitely many|no solution']] },
    { id: 'm-pnc', name: 'Permutations and Combinations', cls: 11, ex: MA, alias: /permutation|combination/, topics: [
      ['Fundamental principle of counting', 'fundamental principle|ways|counting'],
      ['Permutations', 'permutation|arrange|arrangement|npr|word|letters|circular|seated|rank'],
      ['Combinations and selections', 'combination|select|choose|ncr|committee|team|subset|distribut|diagonals|triangles formed']] },
    { id: 'm-binomial', name: 'Binomial Theorem', cls: 11, ex: MA, alias: /binomial/, topics: [
      ['General and middle terms', 'general term|middle term|term independent|coefficient of x|coeff|tr\\+1|r-th term|rth term|expansion|t₅|t5|term in'],
      ['Binomial coefficients and their properties', 'sum of (the )?coefficients|binomial coefficient|ncr|greatest term|divisib|remainder|c0|c1']] },
    { id: 'm-sequences', name: 'Sequence and Series', cls: 11, ex: MA, alias: /sequence|series|progression/, topics: [
      ['Arithmetic progression', 'arithmetic|a\\.p|ap\\b|common difference|nth term|terms of ap'],
      ['Geometric progression', 'geometric|g\\.p|gp\\b|common ratio|infinite gp|sum to infinity'],
      ['Arithmetic and geometric means', 'arithmetic mean|geometric mean|a\\.m|g\\.m|am ?≥ ?gm|am-gm|insert'],
      ['Special series and summation', 'σ|sum of (the )?(first )?n|n²|n\\^2|n\\^3|telescop|method of differences|harmonic', A]] },
    { id: 'm-calculus-diff', name: 'Limit, Continuity and Differentiability', cls: 12, ex: MA, alias: /limit|continuity|differentiab|derivative|differentiation|differential calculus/, topics: [
      ['Limits', 'limit|lim|l\'hospital|indeterminate|x ?→|tends to'],
      ['Continuity and differentiability', 'continu|differentiab|discontinu|left hand|right hand'],
      ['Methods of differentiation', 'derivative of|dy/dx|differentiate|chain rule|implicit|parametric|second derivative|d²y|logarithmic differentiation|d/dx|nth derivative|product rule|quotient rule'],
      ['Rate of change and monotonicity', 'rate of change|increasing|decreasing|monoton|rate at which'],
      ['Maxima and minima', 'maxim|minim|greatest value|least value|local max|local min|extremum'],
      ['Tangents, normals and mean value theorems', 'tangent|normal|rolle|mean value|lmvt|lagrange', A]] },
    { id: 'm-integrals', name: 'Integral Calculus', cls: 12, ex: MA, alias: /integra|area under|area bounded/, topics: [
      ['Indefinite integration (substitution, parts, partial fractions)', 'indefinite|∫|integrat|by parts|substitution|partial fraction|antiderivative'],
      ['Definite integrals and properties', 'definite|∫_|∫ from|limits of integration|0 to|from 0|properties of definite|newton-leibniz|leibniz'],
      ['Area under curves', 'area (bounded|enclosed|under|between)|region']] },
    { id: 'm-de', name: 'Differential Equations', cls: 12, ex: MA, alias: /differential equation/, topics: [
      ['Order and degree; forming equations', 'order|degree|formation|family of curves'],
      ['Variable separable equations', 'separab|separation of variables|e\\^\\(x ?\\+ ?y\\)|exact|clairaut|general solution|particular solution'],
      ['Homogeneous differential equations', 'homogeneous|y ?= ?vx'],
      ['Linear differential equations', 'linear differential|integrating factor|i\\.f|dy/dx ?\\+ ?p']] },
    { id: 'm-coord', name: 'Co-ordinate Geometry', cls: 11, ex: MA, alias: /coordinate|co-ordinate|straight line|circle|parabola|ellipse|hyperbola|conic/, topics: [
      ['Basics: distance, section formula and locus', 'distance formula|section formula|locus|centroid|orthocentre|circumcentre|incentre|area of (the )?triangle'],
      ['Straight lines', 'straight line|slope|intercept|perpendicular distance|angle between (the )?lines|concurren|pair of (straight )?lines|line through'],
      ['Circles', 'circle|radius|chord|tangent to (the|a) circle|x² ?\\+ ?y²|x\\^2 ?\\+ ?y\\^2'],
      ['Parabola', 'parabola|y² ?= ?4ax|y\\^2 ?= ?4ax|focus|directrix|latus rectum'],
      ['Ellipse', 'ellipse|eccentricity|major axis|minor axis|x²/a²|x\\^2/a\\^2'],
      ['Hyperbola', 'hyperbola|asymptote|rectangular hyperbola|conjugate axis']] },
    { id: 'm-3d', name: 'Three Dimensional Geometry', cls: 12, ex: MA, alias: /three dimensional|3d|3-d/, topics: [
      ['Direction cosines and ratios', 'direction cosine|direction ratio|dcs|drs|angle between (the )?(two )?lines|distance (between|of) (the )?points?|from (the )?origin|coordinates of|tetrahedron|section formula'],
      ['Lines in space and shortest distance', 'line|skew|shortest distance|symmetric form|x-1|r ?= ?a ?\\+ ?λ'],
      ['Planes', 'plane|normal to the plane|ax ?\\+ ?by ?\\+ ?cz|distance (of|from) (a|the) point.*plane', A]] },
    { id: 'm-vectors', name: 'Vector Algebra', cls: 12, ex: MA, alias: /vector/, topics: [
      ['Vectors, components and addition', 'unit vector|position vector|components|addition of vectors|collinear|magnitude'],
      ['Scalar (dot) product', 'dot product|scalar product|a·b|a\\.b|projection|angle between'],
      ['Vector (cross) product', 'cross product|vector product|a ?× ?b|axb|area of (the )?parallelogram'],
      ['Scalar triple product', 'triple product|coplanar|volume of (the )?parallelepiped|\\[a b c\\]', A]] },
    { id: 'm-stats-prob', name: 'Statistics and Probability', cls: 11, ex: MA, alias: /statistic|probabilit/, topics: [
      ['Mean, median and mode', 'mean|median|mode'],
      ['Variance, standard deviation and mean deviation', 'variance|standard deviation|mean deviation|σ|dispersion'],
      ['Probability basics and addition theorem', 'probability|dice|coin|card|event|sample space|mutually exclusive|at least'],
      ['Conditional probability, multiplication theorem and Bayes', 'conditional|bayes|independent|p\\(a\\|b\\)|given that|multiplication theorem'],
      ['Random variables and probability distributions', 'random variable|distribution|expectation|binomial distribution|mean of the distribution|e\\(x\\)']] },
    { id: 'm-trig', name: 'Trigonometry', cls: 11, ex: MA, alias: /trigonom|properties of triangle|inverse trig/, topics: [
      ['Trigonometric identities and functions', 'identity|sin²|cos²|sin\\^2|tan|sec|cosec|cot|period of|maximum value of|compound angle|sin ?\\(a|radian|degree|angle|sin|cos|revolution|quadrant'],
      ['Trigonometric equations', 'trigonometric equation|general solution of (sin|cos|tan|2|the equation (sin|cos|tan))|number of solutions of (sin|cos|tan)|sin ?x ?= ?|cos ?x ?= ?|tan ?x ?= ?', A],
      ['Inverse trigonometric functions', 'inverse|sin⁻¹|cos⁻¹|tan⁻¹|sin\\^-1|arcsin|arctan|principal value'],
      ['Properties of triangles', 'triangle abc|sine rule|cosine rule|circumradius|inradius|a/sin', A]] }
  ],
  biology: [
    { id: 'b-living', name: 'The Living World', cls: 11, ex: ['N'], alias: /living world/, topics: [
      ['Characteristics of living organisms and taxonomy', 'living|taxonom|nomenclature|binomial|taxon|herbarium|museum|botanical garden|classification|species|genus|hierarchy|key']] },
    { id: 'b-classification', name: 'Biological Classification', cls: 11, ex: ['N'], alias: /biological classification|kingdom (monera|protista|fungi)|virus|viroid|lichen/, topics: [
      ['Five-kingdom classification and Monera', 'five kingdom|whittaker|monera|bacteria|archae|cyanobacteria|mycoplasma'],
      ['Protista', 'protist|diatom|dinoflagell|euglen|slime mould|protozoa|plasmodium|amoeba'],
      ['Fungi', 'fungi|fungus|mycelium|ascomycet|basidiomycet|phycomycet|deuteromycet|yeast|mushroom'],
      ['Viruses, viroids and lichens', 'virus|viroid|prion|lichen|bacteriophage|tmv']] },
    { id: 'b-plant-kingdom', name: 'Plant Kingdom', cls: 11, ex: ['N'], alias: /plant kingdom/, topics: [
      ['Algae', 'alga|chlorophyc|phaeophyc|rhodophyc|spirogyra|chlamydomonas'],
      ['Bryophytes and pteridophytes', 'bryophyt|moss|liverwort|pteridophyt|fern|selaginella|equisetum|prothallus'],
      ['Gymnosperms and angiosperms', 'gymnosperm|angiosperm|cycas|pinus|double fertili|ovule'],
      ['Plant life cycles and alternation of generations', 'life cycle|haplontic|diplontic|haplo-diplontic|alternation of generation']] },
    { id: 'b-animal-kingdom', name: 'Animal Kingdom', cls: 11, ex: ['N'], alias: /animal kingdom/, topics: [
      ['Basis of classification', 'symmetry|coelom|germ layer|diploblastic|triploblastic|segmentation|notochord|organ level|cellular level'],
      ['Non-chordates', 'porifera|cnidaria|ctenophora|platyhelminth|aschelminth|annelida|arthropod|mollusc|echinoderm|hemichordat|sponge|hydra|earthworm|cockroach|starfish'],
      ['Chordates', 'chordat|vertebrat|cyclostom|pisces|amphibia|reptil|aves|mammal|fish|frog|snake|bird']] },
    { id: 'b-morphology', name: 'Morphology of Flowering Plants', cls: 11, ex: ['N'], alias: /morphology/, topics: [
      ['Root, stem and leaf', 'root|stem|leaf|phyllotaxy|venation|tendril|thorn|rhizome|tuber|modification'],
      ['Inflorescence and flower', 'inflorescence|flower|aestivation|placentation|gynoecium|androecium|hypogynous|epigynous|perianth'],
      ['Fruit, seed and families', 'fruit|seed|endosperm|fabaceae|solanaceae|liliaceae|floral formula|family']] },
    { id: 'b-anatomy', name: 'Anatomy of Flowering Plants', cls: 11, ex: ['N'], alias: /anatomy/, topics: [
      ['Plant tissues', 'meristem|tissue|parenchyma|collenchyma|sclerenchyma|xylem|phloem|tracheid|sieve'],
      ['Tissue systems and anatomy of root, stem and leaf', 'epidermis|stomata|vascular bundle|dicot|monocot|endodermis|pericycle|cortex|kranz|mesophyll'],
      ['Secondary growth', 'secondary growth|cambium|annual ring|heartwood|sapwood|bark|cork|lenticel']] },
    { id: 'b-animal-structure', name: 'Structural Organisation in Animals', cls: 11, ex: ['N'], alias: /structural organisation|animal tissue/, topics: [
      ['Animal tissues', 'epithelium|epithelial|connective|muscle tissue|neural tissue|cartilage|bone|blood tissue|junction'],
      ['Frog: morphology and anatomy', 'frog|rana']] },
    { id: 'b-cell', name: 'Cell: The Unit of Life', cls: 11, ex: ['N'], alias: /cell: |cell biology|unit of life|cell structure/, topics: [
      ['Cell theory, prokaryotic and eukaryotic cells', 'cell theory|prokaryot|eukaryot|mesosome|plasmid|bacterial cell'],
      ['Cell membrane and cell wall', 'cell membrane|plasma membrane|fluid mosaic|cell wall|middle lamella'],
      ['Cell organelles', 'mitochondri|chloroplast|plastid|endoplasmic|golgi|lysosome|vacuole|ribosome|centrosome|cilia|flagell|cytoskeleton|peroxisome'],
      ['Nucleus and chromosomes', 'nucleus|nucleolus|chromatin|chromosome|centromere|satellite|nuclear pore']] },
    { id: 'b-biomolecules', name: 'Biomolecules', cls: 11, ex: ['N'], alias: /biomolecul/, topics: [
      ['Carbohydrates, lipids and amino acids', 'carbohydrate|sugar|polysaccharide|lipid|fatty acid|amino acid|glycogen|cellulose|starch'],
      ['Proteins and nucleic acids', 'protein|peptide|nucleic|nucleotide|dna|rna|structure of protein'],
      ['Enzymes', 'enzyme|substrate|inhibit|cofactor|coenzyme|km|active site|activation energy']] },
    { id: 'b-cell-cycle', name: 'Cell Cycle and Cell Division', cls: 11, ex: ['N'], alias: /cell (cycle|division)/, topics: [
      ['Cell cycle and interphase', 'cell cycle|interphase|g1|g2|s phase|g0'],
      ['Mitosis', 'mitosis|mitotic|prophase|metaphase|anaphase|telophase|cytokinesis'],
      ['Meiosis', 'meiosis|meiotic|crossing over|synapsis|chiasma|leptotene|zygotene|pachytene|diplotene|diakinesis']] },
    { id: 'b-photosynthesis', name: 'Photosynthesis in Higher Plants', cls: 11, ex: ['N'], alias: /photosynth/, topics: [
      ['Pigments and light reaction', 'pigment|chlorophyll|light reaction|photosystem|ps i|ps ii|photophosphoryl|z scheme|photolysis|electron transport'],
      ['Calvin cycle, C4 pathway and photorespiration', 'calvin|c3|c4|rubisco|photorespiration|hatch|kranz|cam|co2 fixation'],
      ['Factors affecting photosynthesis', 'factor|limiting|blackman|light intensity']] },
    { id: 'b-respiration-plants', name: 'Respiration in Plants', cls: 11, ex: ['N'], alias: /respiration in plants/, topics: [
      ['Glycolysis and fermentation', 'glycolysis|fermentation|pyruvate|anaerobic'],
      ['Krebs cycle and electron transport', 'krebs|tca|citric|electron transport|oxidative phosphorylation|atp synthase|etc'],
      ['Respiratory quotient and amphibolic pathway', 'respiratory quotient|rq|amphibolic|balance sheet']] },
    { id: 'b-plant-growth', name: 'Plant Growth and Development', cls: 11, ex: ['N'], alias: /plant growth/, topics: [
      ['Growth, differentiation and development', 'growth rate|differentiation|dedifferentiation|plasticity|arithmetic growth|geometric growth'],
      ['Plant growth regulators', 'auxin|gibberellin|cytokinin|ethylene|abscisic|aba|hormone|pgr|apical dominance']] },
    { id: 'b-breathing', name: 'Breathing and Exchange of Gases', cls: 11, ex: ['N'], alias: /breathing|respiration$|human physiology — respiration/, topics: [
      ['Respiratory organs and mechanism of breathing', 'alveoli|lung|diaphragm|inspiration|expiration|tidal volume|vital capacity|respiratory volume'],
      ['Exchange and transport of gases', 'oxygen dissociation|haemoglobin|hemoglobin|bohr effect|transport of (o2|co2|oxygen)|partial pressure|carbonic anhydrase|regulation of respiration|emphysema|asthma']] },
    { id: 'b-circulation', name: 'Body Fluids and Circulation', cls: 11, ex: ['N'], alias: /body fluid|circulation/, topics: [
      ['Blood, lymph and blood groups', 'blood group|plasma|rbc|wbc|platelet|clotting|coagulation|lymph|rh factor|erythroblastosis'],
      ['Human heart and cardiac cycle', 'heart|cardiac|sa node|av node|ecg|systole|diastole|purkinje|bundle of his|heart sound'],
      ['Double circulation and disorders', 'double circulation|pulmonary|systemic|hypertension|angina|coronary|heart failure']] },
    { id: 'b-excretion', name: 'Excretory Products and their Elimination', cls: 11, ex: ['N'], alias: /excret|osmoregulation/, topics: [
      ['Modes of excretion and human excretory system', 'ammonotel|ureotel|uricotel|kidney|nephron|glomerul|bowman|loop of henle'],
      ['Urine formation and its regulation', 'filtration|reabsorption|secretion|counter.?current|adh|renin|angiotensin|aldosterone|anp|gfr|micturition'],
      ['Disorders and role of other organs', 'dialysis|uremia|renal calculi|glomerulonephritis|lungs|liver|skin']] },
    { id: 'b-locomotion', name: 'Locomotion and Movement', cls: 11, ex: ['N'], alias: /locomotion/, topics: [
      ['Muscle and muscle contraction', 'muscle|sarcomere|actin|myosin|sliding filament|contraction|tropomyosin|troponin'],
      ['Skeletal system and joints', 'skeleton|bone|joint|vertebra|rib|skull|girdle|synovial'],
      ['Disorders of muscles and bones', 'myasthenia|tetany|muscular dystrophy|arthritis|osteoporosis|gout']] },
    { id: 'b-neural', name: 'Neural Control and Coordination', cls: 11, ex: ['N'], alias: /neural/, topics: [
      ['Neuron and nerve impulse', 'neuron|axon|dendrite|impulse|resting potential|action potential|synapse|neurotransmitter|depolari|myelin'],
      ['Central nervous system and reflexes', 'brain|cerebrum|cerebellum|medulla|hypothalamus|spinal cord|reflex|cns|pns']] },
    { id: 'b-chemical', name: 'Chemical Coordination and Integration', cls: 11, ex: ['N'], alias: /chemical coordination|endocrin/, topics: [
      ['Endocrine glands and hormones', 'pituitary|thyroid|adrenal|pancreas|insulin|glucagon|gonad|pineal|thymus|parathyroid|hormone|gland|oxytocin|cortisol|estrogen|testosterone'],
      ['Mechanism of hormone action and disorders', 'mechanism of hormone|receptor|second messenger|camp|diabetes|goitre|cretinism|acromegaly|addison|cushing']] },
    { id: 'b-plant-repro', name: 'Sexual Reproduction in Flowering Plants', cls: 12, ex: ['N'], alias: /reproduction in (flowering )?plants|plant reproduction|reproduction$/, topics: [
      ['Flower structure, microsporogenesis and megasporogenesis', 'stamen|anther|pollen|microspor|megaspor|embryo sac|ovule|nucellus|pistil'],
      ['Pollination', 'pollination|self.?incompatib|cleistogam|chasmogam|geitonogamy|xenogamy|pollinat'],
      ['Double fertilisation, endosperm, embryo and seed', 'double fertili|triple fusion|endosperm|embryo|seed|cotyledon|scutellum'],
      ['Apomixis and polyembryony', 'apomixis|polyembryony|parthenocarp']] },
    { id: 'b-human-repro', name: 'Human Reproduction', cls: 12, ex: ['N'], alias: /human reproduction/, topics: [
      ['Male and female reproductive systems', 'testis|seminiferous|leydig|sertoli|ovary|uterus|fallopian|oviduct|vagina|reproductive system|epididymis|prostate'],
      ['Gametogenesis and menstrual cycle', 'spermatogenesis|oogenesis|sperm|ovum|menstrua|lh surge|ovulation|follicul|luteal|corpus luteum'],
      ['Fertilisation, implantation, pregnancy and parturition', 'fertili|implant|blastocyst|placenta|pregnan|parturition|lactation|hcg|embryonic development']] },
    { id: 'b-repro-health', name: 'Reproductive Health', cls: 12, ex: ['N'], alias: /reproductive health/, topics: [
      ['Contraception and population', 'contracept|iud|pill|vasectomy|tubectomy|condom|population|birth control|mtp'],
      ['STIs and assisted reproductive technologies', 'sexually transmitted|sti|std|infertility|ivf|zift|gift|icsi|ai |artificial insemination|amniocentesis']] },
    { id: 'b-inheritance', name: 'Principles of Inheritance and Variation', cls: 12, ex: ['N'], alias: /inheritance (&|and) variation|genetics(?! &)/, topics: [
      ['Mendel\'s laws and monohybrid/dihybrid crosses', 'mendel|monohybrid|dihybrid|dominan|segregation|independent assortment|test cross|phenotyp|genotyp|9:3:3:1|3:1'],
      ['Incomplete dominance, co-dominance and multiple alleles', 'incomplete dominance|co-?dominance|multiple allele|abo|pleiotrop|polygenic'],
      ['Chromosomal theory, linkage and sex determination', 'linkage|chromosomal theory|morgan|drosophila|recombination|sex determination|xx|xy|zw'],
      ['Mutation and genetic disorders', 'mutation|disorder|haemophilia|hemophilia|colour blind|color blind|sickle|thalassemia|phenylketonuria|down|turner|klinefelter|pedigree']] },
    { id: 'b-molecular', name: 'Molecular Basis of Inheritance', cls: 12, ex: ['N'], alias: /molecular basis/, topics: [
      ['DNA structure, packaging and search for genetic material', 'double helix|watson|chargaff|nucleosome|histone|griffith|hershey|avery|genetic material|packaging'],
      ['Replication', 'replication|semiconservative|meselson|okazaki|dna polymerase|helicase|ligase'],
      ['Transcription and genetic code', 'transcription|rna polymerase|promoter|splicing|genetic code|codon|anticodon|exon|intron'],
      ['Translation and regulation (lac operon)', 'translation|ribosome|trna|lac operon|operon|repressor|regulation'],
      ['Human Genome Project and DNA fingerprinting', 'human genome|dna fingerprint|vntr|hgp|satellite dna']] },
    { id: 'b-evolution', name: 'Evolution', cls: 12, ex: ['N'], alias: /evolution/, topics: [
      ['Origin of life and evidence of evolution', 'origin of life|miller|oparin|evidence|homologous|analogous|fossil|convergent|divergent|peppered moth'],
      ['Mechanism: Darwin, Hardy-Weinberg and natural selection', 'darwin|natural selection|hardy|weinberg|gene flow|genetic drift|adaptive radiation|mutation theory|de vries|lamarck|founder'],
      ['Human evolution', 'human evolution|homo|australopithec|neanderthal|dryopithecus|ramapithecus']] },
    { id: 'b-health', name: 'Human Health and Disease', cls: 12, ex: ['N'], alias: /health (and|&) disease/, topics: [
      ['Common diseases in humans', 'malaria|typhoid|pneumonia|ascariasis|filaria|ringworm|amoebiasis|common cold|dengue|plasmodium|disease'],
      ['Immunity and vaccination', 'immun|antibod|antigen|vaccin|lymphocyte|b cell|t cell|interferon|allerg|autoimmun|mhc'],
      ['AIDS and cancer', 'aids|hiv|cancer|tumour|tumor|carcinogen|metastasis|oncogene'],
      ['Drugs and alcohol abuse', 'drug abuse|opioid|cannabinoid|cocaine|alcohol|addiction|heroin|morphine|smoking']] },
    { id: 'b-microbes', name: 'Microbes in Human Welfare', cls: 12, ex: ['N'], alias: /microbes/, topics: [
      ['Microbes in household products and industry', 'curd|lactobacillus|yeast|bread|cheese|fermentation|antibiotic|penicillin|citric acid|statin|streptokinase|cyclosporin|industrial'],
      ['Microbes in sewage treatment, biogas, biocontrol and biofertilisers', 'sewage|activated sludge|biogas|methanogen|biocontrol|bt|trichoderma|baculovirus|biofertili|rhizobium|mycorrhiza|azotobacter|bod']] },
    { id: 'b-biotech-principles', name: 'Biotechnology: Principles and Processes', cls: 12, ex: ['N'], alias: /biotechnology: principles|biotechnology$/, topics: [
      ['Restriction enzymes and cloning vectors', 'restriction|endonuclease|ecori|palindrom|vector|plasmid|ori|selectable marker|pbr322|sticky end'],
      ['Recombinant DNA processes', 'recombinant|pcr|gel electrophoresis|competent|transformation|bioreactor|downstream|gene gun|microinjection|insertional inactivation|blue-white']] },
    { id: 'b-biotech-apps', name: 'Biotechnology and its Applications', cls: 12, ex: ['N'], alias: /biotechnology (&|and) its applications/, topics: [
      ['Applications in agriculture (Bt crops, RNAi)', 'bt cotton|cry|bt toxin|rnai|transgenic plant|golden rice|pest resistant|meloidogyne'],
      ['Applications in medicine, transgenic animals and ethics', 'insulin|gene therapy|ada|elisa|transgenic animal|rosie|biopiracy|patent|gm|geac|molecular diagnosis']] },
    { id: 'b-organisms', name: 'Organisms and Populations', cls: 12, ex: ['N'], alias: /organisms (&|and) populations|ecology/, topics: [
      ['Population attributes and growth', 'population|natality|mortality|age pyramid|logistic|exponential|carrying capacity|growth curve'],
      ['Population interactions', 'mutualism|competition|predation|parasitism|commensalism|amensalism|interaction|gause']] },
    { id: 'b-ecosystem', name: 'Ecosystem', cls: 12, ex: ['N'], alias: /ecosystem/, topics: [
      ['Structure, productivity and decomposition', 'productivity|gpp|npp|decomposition|detritus|humus|stratification'],
      ['Energy flow and ecological pyramids', 'energy flow|food chain|food web|trophic|pyramid|10 percent|10%'],
      ['Ecological succession and nutrient cycles', 'succession|pioneer|climax|nutrient cycl|carbon cycle|phosphorus cycle|sere']] },
    { id: 'b-biodiversity', name: 'Biodiversity and its Conservation', cls: 12, ex: ['N'], alias: /biodiversity/, topics: [
      ['Patterns and importance of biodiversity', 'species richness|latitudinal|species-area|rivet|hotspot|biodiversity|endemic'],
      ['Loss of biodiversity and conservation', 'extinct|habitat loss|evil quartet|alien species|in situ|ex situ|national park|sanctuary|biosphere reserve|sacred grove|red list']] }
  ]
};
/* Chapters that are in our bank but no longer in any of the three syllabi (NCERT rationalisation 2023 → JEE Main 2024+,
   NEET UG 2024+). Questions here are kept (IDs stable) but flagged "not in syllabus" in the audit and the app. */
module.exports.retired = {
  physics: [],
  chemistry: [],
  mathematics: [
    { id: 'm-reasoning', name: 'Mathematical Reasoning', alias: /mathematical reasoning|statement|tautolog/, topics: [['Mathematical reasoning', 'statement|tautolog|negation|contrapositive|converse']] },
    { id: 'm-lpp', name: 'Linear Programming', alias: /linear programming|lpp/, topics: [['Linear programming', 'linear programming|feasible|objective function|constraint']] }
  ],
  biology: [
    { id: 'b-transport', name: 'Transport in Plants', alias: /transport in plants/, topics: [['Transport in plants', 'water potential|osmosis|transpiration|ascent of sap|guttation|plasmolysis|imbibition|translocation|apoplast|symplast|stomatal|root pressure|mass flow']] },
    { id: 'b-mineral', name: 'Mineral Nutrition', alias: /mineral nutrition/, topics: [['Mineral nutrition', 'macronutrient|micronutrient|deficiency symptom|nitrogen fixation|nitrogenase|leghaemoglobin|hydroponic|chlorosis|essential element']] },
    { id: 'b-digestion', name: 'Digestion and Absorption', alias: /digestion/, topics: [['Digestion and absorption', 'digest|stomach|intestine|pancrea(tic juice)|bile|saliva|pepsin|trypsin|villi|absorption|chyme|gastric']] },
    { id: 'b-env-issues', name: 'Environmental Issues', alias: /environmental issues|ecology and environment/, topics: [['Environmental issues', 'pollution|greenhouse|ozone|eutrophication|deforestation|global warming|biomagnification|catalytic converter|e-waste']] },
    { id: 'b-repro-organisms', name: 'Reproduction in Organisms', alias: /reproduction in organisms/, topics: [['Reproduction in organisms', 'asexual|binary fission|budding|vegetative propagation|life span|zoospore|conidia|gemmule']] }
  ]
};
