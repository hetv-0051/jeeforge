"""All verified PYQs per pack in one file for practice pools.
v7.6: JEE is split so premium content can be gated by the server:
  practice_MAIN.json   JEE Main PYQs                          public (static)
  practice_NEET.json   NEET PYQs                              public (static)
  practice_ADV.json    JEE Advanced PYQs                      gated (Pro, JEE exams) by netlify/edge-functions/gate.js
  practice_JEE_PC.json JEE Main + Adv Physics/Chemistry PYQs  gated (Pro, NEET exam)
Usage: python3 build_practice.py <data/pyq dir>"""
import json, os, sys
OUT = sys.argv[1]
idx = json.load(open(os.path.join(OUT, 'index.json')))
packs = {'MAIN': [], 'ADV': [], 'NEET': []}
PACK_OF = {'JEE_MAIN': 'MAIN', 'JEE_ADV': 'ADV', 'NEET': 'NEET'}
for p in idx['papers']:
    paper = json.load(open(os.path.join(OUT, p['file'])))
    for q in paper['questions']:
        x = {k: v for k, v in q.items() if k not in ('con',)}
        x['pid'] = p['id']
        packs[PACK_OF[p['exam']]].append(x)
packs['JEE_PC'] = [q for q in packs['MAIN'] + packs['ADV'] if q['s'] in ('physics', 'chemistry')]   # for NEET students who add JEE PYQs
old = os.path.join(OUT, 'practice_JEE.json')
if os.path.exists(old): os.remove(old)   # pre-v7.6 combined pack held ungated Advanced questions
for t, qs in packs.items():
    used = {q['pid'] for q in qs}
    json.dump({'papers': {p['id']: {'exam': p['exam'], 'year': p['year'], 'label': p['label'], 'short': p.get('short'), 'paper': p.get('paper'), 'shift': p.get('shift'), 'date': p.get('date')} for p in idx['papers'] if p['id'] in used},
               'questions': qs}, open(os.path.join(OUT, 'practice_' + t + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(t, len(qs), os.path.getsize(os.path.join(OUT, 'practice_' + t + '.json')) // 1024, 'KB')
