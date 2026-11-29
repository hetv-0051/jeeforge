/* v8.1 target number of questions for each topic first filled in v8.1. Rule (owner: "appropriate numbers"):
   weight = previous-year questions of the chapter ÷ topics in the chapter;
   50 if weight ≥ 25 (often asked), 40 if 12–24, otherwise 30 (≈ the bank's 75th percentile for well-covered topics).
   One cap: Human evolution 40 (NCERT has too little on it for 50 non-repetitive questions).
   Numbers checked against audit/syllabus_coverage.json on 29 Nov 2026. */
module.exports = {
  'p-wep|Motion in a vertical circle': 50,                 // 125 PYQ / 5 topics = 25
  'p-rotation|Centre of mass': 40,                         // 87 / 5 = 17
  'p-rotation|Equilibrium of rigid bodies': 40,
  'p-matter|Thermal expansion and calorimetry': 30,        // 69 / 7 = 10
  'p-matter|Heat transfer: conduction, convection, radiation': 30,
  "p-optics|Wavefronts and Huygens' principle": 40,        // 150 / 9 = 17
  'p-experiments|Vernier callipers and screw gauge': 30,   // no PYQ chapter tag yet
  'p-experiments|Mechanics and heat experiments': 30,
  'p-experiments|Electricity and optics experiments': 30,
  'p-emi-ac|LR, RC and LC transients': 30,
  'c-basic|Percentage composition, empirical and molecular formula': 50,   // 256 / 4 = 64
  'c-basic|Stoichiometry and limiting reagent': 50,
  "c-equilibrium|Physical equilibria and Henry's law": 50,                // 216 / 7 = 31
  'c-electrochem|Batteries, fuel cells and corrosion': 40,                // 71 / 6 = 12
  'c-dfblock|Actinoids': 40,                                             // 77 / 4 = 19
  'c-purification|Methods of purification and chromatography': 30,
  "c-purification|Qualitative analysis of elements (Lassaigne's test)": 30,
  'c-purification|Quantitative analysis (Dumas, Kjeldahl, Carius)': 30,
  'c-goc|Structural isomerism': 30,                                      // 74 / 7 = 11
  'c-hydrocarbons|Alkynes': 40,                                          // 69 / 4 = 17
  'c-halo|Haloarenes': 30,
  'c-practical|Titrations and indicators': 30,
  'c-practical|Preparations and experiments': 30,
  'c-hydrogen|Hydrogen, hydrides, water and hydrogen peroxide': 30,
  'c-metallurgy|Ores, concentration and extraction of metals': 30,
  'm-binomial|Binomial coefficients and their properties': 50,           // 65 / 2 = 32
  'b-plant-kingdom|Plant life cycles and alternation of generations': 30,
  'b-locomotion|Skeletal system and joints': 30,
  'b-locomotion|Disorders of muscles and bones': 30,
  'b-plant-repro|Apomixis and polyembryony': 30,                         // 39 / 4 = 10
  'b-molecular|Human Genome Project and DNA fingerprinting': 30,
  'b-evolution|Human evolution': 40,                                     // 93 / 3 = 31 → capped at 40
  'b-health|Drugs and alcohol abuse': 30,
  'b-biotech-apps|Applications in medicine, transgenic animals and ethics': 30
};
