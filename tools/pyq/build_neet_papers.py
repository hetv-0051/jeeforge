"""Build NEET packs from crop_neet.py output. Usage: python3 build_neet_papers.py <neet_dir> <out_data_dir>"""
import json, re, sys, os
sys.argv += []
NEET, OUT = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'build_img_papers.py'), encoding='utf8').read()
ns = {'re': re}; exec(src[src.index('CH = {'):src.index('def parse_ans')], ns)
CH = ns['CH']
CH['biology'] = [
 ('Diversity of Living Organisms', 'kingdom|classification|taxonom|binomial|monera|protista|fungi|lichen|virus|viroid|algae|bryophyte|pteridophyte|gymnosperm|angiosperm|phylum|chordat|annelid|arthropod|mollus|echinoderm|cnidari|porifera'),
 ('Plant Morphology & Anatomy', 'root|stem|leaf|inflorescence|flower|fruit|seed|placentation|aestivation|xylem|phloem|cambium|vascular bundle|stomata|meristem|epidermis'),
 ('Animal Tissues & Structural Organisation', 'epithelium|connective tissue|cockroach|frog|earthworm|cartilage|tissue'),
 ('Cell: Structure & Cell Cycle', 'mitochondri|chloroplast|ribosome|golgi|lysosome|nucleus|cell wall|cell membrane|mitosis|meiosis|cell cycle|prophase|metaphase|anaphase|telophase|interphase|centriole'),
 ('Biomolecules & Enzymes', 'enzyme|protein|amino acid|lipid|carbohydrate|nucleotide|polysaccharide|cofactor|competitive inhibit'),
 ('Plant Physiology', 'photosynth|calvin|c4|photorespiration|glycolysis|krebs|respiration|transpiration|auxin|gibberellin|cytokinin|abscisic|ethylene|photoperiod|vernaliz|mineral nutrition|nitrogen fixation|nitrogenase'),
 ('Human Physiology', 'digest|absorption|breathing|lung|alveol|heart|blood|cardiac|kidney|nephron|urine|excret|muscle|bone|skeleton|joint|neuron|nerve|brain|reflex|eye|ear|hormone|gland|thyroid|pituitary|insulin|adrenal'),
 ('Reproduction', 'reproduct|pollination|pollen|ovule|embryo sac|double fertili|endosperm|gamet|sperm|ovum|ovary|testis|menstrua|placenta|pregnan|contracepti|ivf|zift|gift|infertil'),
 ('Genetics & Evolution', 'mendel|dominan|allele|genotype|phenotype|linkage|crossing over|mutation|pedigree|chromosom|dna|rna|replication|transcription|translation|codon|lac operon|genome|evolution|darwin|hardy|natural selection|fossil|homologous|analogous'),
 ('Human Health & Microbes', 'disease|malaria|typhoid|pneumonia|immun|antibod|vaccine|cancer|aids|hiv|drug|microbe|antibiotic|fermentation|biogas|sewage|biofertili'),
 ('Biotechnology', 'restriction enzyme|plasmid|vector|recombinant|pcr|gel electrophoresis|cloning|transgenic|gene therapy|bt cotton|rna interference|biopiracy|ecori'),
 ('Ecology & Environment', 'population|ecosystem|food chain|food web|pyramid|succession|biodiversity|species|endemic|hotspot|pollution|ozone|greenhouse|decomposition|productivity|mutualism|parasitism|competition|predation|biome|carrying capacity'),
]
chapter = ns['chapter']
os.makedirs(os.path.join(OUT, 'NEET'), exist_ok=True); IMG = os.path.join(OUT, 'img', 'neet'); os.makedirs(IMG, exist_ok=True)
from PIL import Image
PAPERS = [dict(k='2025_45', year=2025, code='45', date='4 May 2025', time=180, src='Aakash "Answers & Solutions" booklet (Code 45) — question text and printed answer only; their solutions are not used'),
          dict(k='2024_T1', year=2024, code='T1', date='5 May 2024', src='Aakash "Answers & Solutions" booklet (Code T1) — question text and printed answer only; their solutions are not used'),
          dict(k='2023_E1', year=2023, code='E1', date='7 May 2023', src='Aakash "Questions & Answers" booklet (Code E1) — question text and printed answer only'),
          dict(k='2021_M4', crops='2021_M4b', year=2021, code='M4', date='12 September 2021', src='Official NTA question booklet (Code M4) with the official NTA final answer key'),
          dict(k='2020_E1', year=2020, code='E1', date='13 September 2020', time=180, src='Aakash "Answers & Solutions" booklet (Code E1) — question text and printed answer only; their solutions are not used'),
          dict(k='2022_Q1', year=2022, code='Q1', date='17 July 2022', src='Aakash "Questions & Answers" booklet (Code Q1) — question text and printed answer only')]
index = json.load(open(os.path.join(OUT, 'index.json')))
index['papers'] = [p for p in index['papers'] if p['exam'] != 'NEET']
for P in PAPERS:
    d = json.load(open(os.path.join(NEET, P['k'] + '.json'))); out = []; held = 0
    for q in d['questions']:
        m = re.fullmatch(r'\(*\s*([1-4])\s*\)*', (q['ans'] or '').strip())
        if not m or not q['subject']: held += 1; continue
        q['part'] = q.get('part') or q['subject']
        n = q['qno']; name = 'nt%d_%d.webp' % (P['year'] % 100, n)
        Image.open(os.path.join(NEET, 'crops', P.get('crops', P['k']), q['img'])).convert('L').point(lambda v: 255 if v > 175 else v).save(os.path.join(IMG, name), 'WEBP', quality=70, method=6)   # strips the light-grey watermark
        out.append({'id': 100000000 + P['year'] * 10000 + n, 'n': n, 'qno': n, 's': q['subject'], 'part': q['part'].lower(), 'sec': q['sec'],
                    'ch': chapter(q['subject'], q['text']), 'd': 'medium', 'type': 'mcq', 'q': '', 'fig': ['/data/pyq/img/neet/' + name],
                    'a': int(m.group(1)) - 1, 'img': 1, 'chAuto': 1})
    secs = []
    for part in ['physics', 'chemistry', 'botany', 'zoology', 'biology']:
        for sc in ['A', 'B']:
            ids = [x['n'] for x in out if x['part'] == part and x['sec'] == sc]
            if not ids: continue
            sec = {'subject': 'biology' if part in ('botany', 'zoology', 'biology') else part, 'type': 'mcq', 'marking': {'correct': 4, 'wrong': -1}, 'q': ids,
                   'name': part[:3].title() + ' · ' + sc, 'label': part.title() + ' — Section ' + sc}
            if sc == 'B': sec['attempt'] = 10; sec['label'] += ' · attempt any 10'
            secs.append(sec)
    meta = {'id': 'NEET_%d_%s' % (P['year'], P['code']), 'exam': 'NEET', 'year': P['year'], 'paper': None, 'date': P['date'], 'time': P.get('time', 200),
            'label': 'NEET UG %d · Code %s' % (P['year'], P['code']), 'short': '%d · Code %s' % (P['year'], P['code']), 'file': 'NEET/%d_%s.json' % (P['year'], P['code']),
            'source': P['src'], 'answerKey': 'answer printed with each question in the source booklet', 'image': True, 'count': len(out), 'heldBack': held,
            'complete': held <= 2, 'chapters': {}}
    for x in out: meta['chapters'][x['s'] + '|' + x['ch']] = meta['chapters'].get(x['s'] + '|' + x['ch'], 0) + 1
    paper = dict(meta); paper['sections'] = secs; paper['questions'] = out
    json.dump(paper, open(os.path.join(OUT, meta['file']), 'w'), ensure_ascii=False, separators=(',', ':'))
    index['papers'].append(meta); print(meta['id'], len(out), 'held', held)
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, indent=1)
