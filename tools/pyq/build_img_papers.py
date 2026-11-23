"""Build image-based PYQ packs (question = cropped image of the official paper, answer = key).
Usage: python3 build_img_papers.py <adv_dir> <out_data_dir>"""
import json, re, sys, os, shutil
ADV, OUT = sys.argv[1], sys.argv[2]
FIG_URL = '/data/pyq/img/'

CH = {
 'physics': [
  ('Units, Dimensions & Errors', 'dimension|dimensional|least count|vernier|screw gauge|significant|error in|percentage error|planck.s constant'),
  ('Kinematics', 'projectile|velocity.time|relative velocity|displacement|acceleration of the particle|trajectory'),
  ('Laws of Motion', 'friction|pulley|tension in the string|newton|inclined plane|block of mass'),
  ('Work, Energy & Power', 'work done by|kinetic energy|potential energy|power deliver|spring constant|collision|coefficient of restitution'),
  ('Rotational Motion', 'moment of inertia|torque|angular momentum|rolling|disc|rod of|angular velocity|centre of mass|center of mass'),
  ('Gravitation', 'gravitation|satellite|orbit|escape velocity|planet|star of mass'),
  ('Properties of Matter & Fluids', 'young.s modulus|surface tension|viscosity|bernoulli|fluid|liquid of density|buoyan|capillary|stress|strain|bulk modulus'),
  ('Thermal Physics & Thermodynamics', 'thermodynamic|ideal gas|adiabatic|isothermal|heat|temperature|specific heat|carnot|kinetic theory|rms speed|thermal|calorimet|black body|radiation'),
  ('Oscillations & Waves', 'simple harmonic|oscillat|pendulum|spring|wave|string of|standing|beat|doppler|sound|resonance|organ pipe'),
  ('Electrostatics', 'electric field|charge|coulomb|electric potential|dipole|gauss|electric flux|conducting sphere'),
  ('Capacitance', 'capacitor|capacitance|dielectric'),
  ('Current Electricity', 'resistance|resistor|current in|battery|emf|kirchhoff|wheatstone|potentiometer|ammeter|voltmeter|galvanometer|cell of'),
  ('Magnetic Effects & Magnetism', 'magnetic field|magnetic moment|biot|ampere|solenoid|cyclotron|lorentz|magnet'),
  ('Electromagnetic Induction & AC', 'induct|faraday|lenz|alternating|ac source|lcr|rms value|transformer|self.inductance|eddy'),
  ('Ray Optics', 'lens|mirror|refract|prism|focal|image of|optical|refractive index|total internal'),
  ('Wave Optics', 'interference|diffraction|young.s double|slit|polari|fringe|coherent'),
  ('Modern Physics', 'photoelectric|photon|de broglie|bohr|hydrogen atom|nucle|radioactiv|half.life|decay|x.ray|binding energy|work function|wavelength of the emitted'),
  ('Semiconductors', 'semiconductor|diode|transistor|logic gate|p.n junction'),
 ],
 'chemistry': [
  ('Mole Concept & Stoichiometry', 'mole|molar mass|stoichiometr|limiting reagent|empirical formula|percentage composition|molarity|normality'),
  ('Atomic Structure', 'orbital|quantum number|bohr|electron in|de broglie|hydrogen atom|spectrum|radial node|heisenberg'),
  ('Chemical Bonding', 'hybridi|vsepr|bond order|molecular orbital|dipole moment|geometry of|lone pair|octet|bond angle|paramagnetic|diamagnetic species'),
  ('States of Matter & Gases', 'ideal gas|real gas|van der waals|rms|compressibility|gas x|gas y'),
  ('Thermodynamics', 'enthalpy|entropy|gibbs|internal energy|heat capacity|exothermic|endothermic|calorimet|hess'),
  ('Equilibrium', 'equilibrium constant|kp|kc|ph of|buffer|solubility product|ksp|hydrolysis|ionization constant|le chatelier|dissociation'),
  ('Electrochemistry', 'electrode|cell potential|emf|nernst|faraday|electroly|conductance|conductivity|galvanic'),
  ('Chemical Kinetics', 'rate constant|order of the reaction|rate of reaction|half.life|activation energy|arrhenius|first order|mechanism'),
  ('Solutions', 'osmotic|raoult|vapour pressure|vapor pressure|boiling point|freezing point|colligative|molality|van.t hoff'),
  ('Solid State & Surface Chemistry', 'unit cell|crystal|packing|lattice|fcc|bcc|adsorption|colloid|micelle'),
  ('Periodic Table, s- & p-Block', 'periodic|ionization enthalpy|electron affinity|electronegativity|xenon|xef|halogen|nitrogen|phosph|sulph|borax|boron|silicon|noble gas|oxoacid|alkali|alkaline earth|ozone|chlorine'),
  ('d- & f-Block, Metallurgy', 'transition|lanthanoid|actinoid|kmno4|dichromate|permanganate|ore|metallurgy|roasting|smelting|calcination'),
  ('Coordination Compounds', 'complex|ligand|coordination|crystal field|\\[co|\\[fe|\\[ni|\\[cr|\\[cu|\\[pt|isomer.*complex|cfse|carbonyl'),
  ('General Organic & Isomerism', 'isomer|stereo|chiral|optical activity|enantiomer|resonance|inductive|carbocation|acidic strength|basicity order|iupac'),
  ('Hydrocarbons', 'alkene|alkyne|alkane|benzene|ozonolysis|aromatic|markovnikov|hydroboration|cyclohex'),
  ('Haloalkanes & Haloarenes', 'sn1|sn2|halide|haloalkane|bromide|chloride.*organic|elimination|grignard'),
  ('Alcohols, Phenols & Ethers', 'alcohol|phenol|ether|glycol|hydroxy'),
  ('Aldehydes, Ketones & Carboxylic Acids', 'aldehyde|ketone|carbonyl|aldol|cannizzaro|carboxylic|ester|acetal|tollens|haloform|wittig'),
  ('Amines & Diazonium', 'amine|diazonium|aniline|nitro|hofmann|amide'),
  ('Biomolecules & Polymers', 'glucose|fructose|sucrose|amino acid|peptide|protein|nucleotide|dna|rna|polymer|vitamin|carbohydrate|enzyme'),
 ],
 'mathematics': [
  ('Sets, Relations & Functions', 'relation|function f|domain|range of|one.one|onto|bijective|inverse function|set of all|reflexive|symmetric and|equivalence'),
  ('Complex Numbers', 'complex number|arg\\(|modulus|\\bz\\b|imaginary|conjugate|iota'),
  ('Quadratic Equations & Polynomials', 'roots of|quadratic|polynomial|discriminant'),
  ('Sequences & Series', 'arithmetic progression|geometric progression|a\\.p|g\\.p|series|sum of the first|terms of'),
  ('Permutations & Combinations', 'number of ways|arrange|permutation|combination|selected|committee|seven.digit|digits|distinct letters'),
  ('Binomial Theorem', 'binomial|coefficient of|expansion of'),
  ('Probability', 'probability|random|dice|coin|events|bayes|conditional'),
  ('Statistics', 'mean deviation|variance|median|mode|standard deviation|frequency distribution'),
  ('Matrices & Determinants', 'matrix|matrices|determinant|adj|trace|system of linear'),
  ('Trigonometry', 'sin|cos|tan|trigonometric|cot|sec'),
  ('Straight Lines & Circles', 'straight line|circle|tangent to the circle|radius|chord|centre|center'),
  ('Conic Sections', 'parabola|ellipse|hyperbola|focus|directrix|latus rectum|eccentricity'),
  ('Limits, Continuity & Differentiability', 'limit|lim|continuous|differentiable|discontinu'),
  ('Application of Derivatives', 'maximum|minimum|increasing|decreasing|tangent at|normal at|local max|local min|critical point|rolle|mean value'),
  ('Integrals & Area', 'integral|∫|area of the region|area bounded|definite integral|area of'),
  ('Differential Equations', 'differential equation|dy/dx|dy dx|solution of the differential|y\\(x\\) be the solution'),
  ('Vector Algebra', 'vector|î|ĵ|unit vector|dot product|cross product|coplanar'),
  ('Three Dimensional Geometry', 'plane|line l|direction ratio|skew|distance of the point|three.dimensional|r3|ℝ3|ℝ 3'),
 ]}
def chapter(subj, text):
    t = text.lower(); best, bs = 'General', 0
    for i, (name, kw) in enumerate(CH.get(subj, [])):
        sc = len(re.findall(kw, t))
        if subj == 'mathematics' and name == 'Trigonometry': sc *= 0.35   # sin/cos appear everywhere
        if sc > bs: best, bs = name, sc
    return best

def parse_ans(typ, a):
    if a is None: return None
    a = a.strip().replace('−', '-').replace('\uf02d', '-').replace('–', '-')
    a = re.sub(r'^[.\s]+', '', a)
    m = re.search(r'\(Range\s*(-?\d+(?:\.\d+)?)\s*to\s*(-?\d+(?:\.\d+)?)\)', a, re.I)
    if m: a = '[' + m.group(1) + ' to ' + m.group(2) + ']'
    a = re.sub(r'^\(([A-D](?:\s*,\s*[A-D])*)\)$', r'\1', a)
    if a == 'BONUS': return 'BONUS'
    if typ in ('mcq', 'match'):
        m = re.fullmatch(r'\(?([A-D])\)?', a); return 'ABCD'.index(m.group(1)) if m else None
    if typ == 'multi':
        if not re.fullmatch(r'[A-D](\s*[,&]\s*[A-D])*', a): return None
        return sorted(set('ABCD'.index(x) for x in re.findall(r'[A-D]', a)))
    rng = re.findall(r'\[?\s*(-?\d+(?:\.\d+)?)\s*(?:to|–)\s*(-?\d+(?:\.\d+)?)\s*\]?', a)
    if rng:
        r = [[float(x), float(y)] for x, y in rng]
        return {'min': r[0][0], 'max': r[0][1]} if len(r) == 1 else {'any': r}
    alts = re.findall(r'-?\d+(?:\.\d+)?', a)
    if ' OR ' in a.upper() and alts and re.fullmatch(r'[\d.\s\-\[\]ORor]+', a):
        return {'any': [[float(x), float(x)] for x in alts]}
    m = re.fullmatch(r'\[?\s*(-?\d+(?:\.\d+)?)\s*\]?', a)
    return float(m.group(1)) if m and '.' in m.group(1) else (int(m.group(1)) if m else None)

KEYTOK = {
  'Ans': r'Ans[\.:]*\s*\.?\s*\(?\s*([A-D](?:\s*[,&]\s*[A-D])*|[-−]?\d+(?:\.\d+)?(?:\s*(?:to|–)\s*\d+(?:\.\d+)?)?)\s*\)?',
  'Sol': r'Sol\.\s*\(?([A-D](?:\s*,\s*[A-D])*|[-−]?\d+(?:\.\d+)?(?:\s*(?:to|–)\s*\d+(?:\.\d+)?)?)\)?(?=\s)'}
PAPERS = [
  dict(f='2025_1', year=2025, paper=1, date='18 May 2025', key='inline', keylabel='official answer key printed in the paper (jeeadv.ac.in)'),
  dict(f='2025_2', year=2025, paper=2, date='18 May 2025', key='inline', keylabel='official answer key printed in the paper (jeeadv.ac.in)'),
  dict(f='2024_2', year=2024, paper=2, date='26 May 2024', key='fj', fj='507', keylabel='FIITJEE published answers, matched question-by-question'),
  dict(f='2023_1', year=2023, paper=1, date='4 June 2023', key='fj', fj='482', keylabel='FIITJEE published answers, matched question-by-question'),
  dict(f='2023_2', year=2023, paper=2, date='4 June 2023', key='fj', fj='481', keylabel='FIITJEE published answers, matched question-by-question'),
]
os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)
index = json.load(open(os.path.join(OUT, 'index.json')))
index['papers'] = [p for p in index['papers'] if not p.get('image')]
held_total = 0
for P in PAPERS:
    d = json.load(open(os.path.join(ADV, P['f'] + '.json')))
    qs = d['questions']
    if P['key'] == 'inline': raw = [q['ans'] for q in qs]
    elif P['key'] == 'fj':
        K = json.load(open(os.path.join(ADV, '..', 'fj', 'advkeys.json')))[P['fj']]['ans']
        SUB = ['mathematics', 'physics', 'chemistry']
        raw = [K.get('%d|%d' % (SUB.index(q['subject']), q['qno'])) for q in qs]
    else:
        t = open(os.path.join(ADV, 'keys', P['f'] + '.txt')).read()
        toks = [re.sub(r'\s+', '', x) for x in re.findall(KEYTOK[P['key']], t)]
        raw = [toks[i] if i < P['upto'] and i < len(toks) else None for i in range(len(qs))]
    pid = 'JEE_ADV_%d_P%d' % (P['year'], P['paper'])
    out_q, held = [], 0
    sub_off = {}
    for i, q in enumerate(qs):
        a = parse_ans(q['type'], raw[i])
        if a is None: held += 1; continue
        n = i + 1
        for src in [q['para'], q['img']]:
            if src: shutil.copy(os.path.join(ADV, 'crops', P['f'], src), os.path.join(OUT, 'img', src))
        o = None if q['type'] == 'num' else ['Option A', 'Option B', 'Option C', 'Option D']
        bonus = a == 'BONUS'
        ansTxt = 'marks awarded to all (official)' if bonus else (('(' + 'ABCD'[a] + ')') if isinstance(a, int) and q['type'] != 'num' else
                 ', '.join('(' + 'ABCD'[k] + ')' for k in a) if isinstance(a, list) else
                 (str(a['min']) + ' to ' + str(a['max'])) if isinstance(a, dict) and 'min' in a else
                 ' or '.join('%g to %g' % tuple(r) for r in a['any']) if isinstance(a, dict) else str(a))
        item = {'id': 300000000 + P['year'] * 10000 + P['paper'] * 100 + n, 'n': n, 'qno': q['qno'], 's': q['subject'],
                'ch': chapter(q['subject'], q['text']), 'd': 'hard', 'type': q['type'] if q['type'] != 'match' else 'match',
                'q': '', 'fig': [FIG_URL + x for x in [q['para'], q['img']] if x], 'o': o, 'a': 0 if bonus else a,
                'sol': ('Official answer: ' + ansTxt + '.\nA step-by-step JEEForge solution for this question is being written.'),
                'con': '', 'img': 1, 'chAuto': 1}
        if bonus: item['bonus'] = 1
        if q['type'] == 'match' and o is None: item['o'] = ['Option A', 'Option B', 'Option C', 'Option D']
        out_q.append(item)
    held_total += held
    secs = []
    for s in d['sections']:
        ns = [i for i in s['q'] if any(x['n'] == i for x in out_q)]
        if not ns: continue
        nm = {'mathematics': 'Maths', 'physics': 'Phy', 'chemistry': 'Chem'}[s['subject']]
        k = sum(1 for x in secs if x['subject'] == s['subject']) + 1
        tl = {'mcq': 'Single correct', 'multi': 'One or more correct', 'num': 'Numerical', 'match': 'Matching list'}[s['type']]
        secs.append({'subject': s['subject'], 'type': s['type'], 'marking': s['marking'], 'name': nm + ' · S' + str(k),
                     'label': {'mathematics': 'Mathematics', 'physics': 'Physics', 'chemistry': 'Chemistry'}[s['subject']] + ' — Section ' + str(k) + ' · ' + tl, 'q': ns})
    meta = {'id': pid, 'exam': 'JEE_ADV', 'year': P['year'], 'paper': P['paper'], 'date': P['date'], 'time': 180,
            'label': 'JEE Advanced %d · Paper %d' % (P['year'], P['paper']), 'short': '%d · Paper %d' % (P['year'], P['paper']),
            'file': 'JEE_ADV/%d_P%d.json' % (P['year'], P['paper']), 'source': 'official paper, jeeadv.ac.in archive (shown as images)',
            'answerKey': P['keylabel'], 'image': True, 'count': len(out_q), 'heldBack': held,
            'bySubject': {s: sum(1 for x in out_q if x['s'] == s) for s in ('mathematics', 'physics', 'chemistry')},
            'complete': held <= 2, 'chapters': {}}
    for x in out_q: meta['chapters'][x['s'] + '|' + x['ch']] = meta['chapters'].get(x['s'] + '|' + x['ch'], 0) + 1
    paper = dict(meta); paper['sections'] = secs; paper['questions'] = out_q
    json.dump(paper, open(os.path.join(OUT, meta['file']), 'w'), ensure_ascii=False, separators=(',', ':'))
    index['papers'].append(meta)
    print(pid, 'questions', len(out_q), 'held back', held, 'complete', meta['complete'], 'max', sum(len(s['q']) * s['marking']['correct'] for s in secs))
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, indent=1)
print('total held back', held_total)
