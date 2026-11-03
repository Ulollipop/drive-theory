"""Build the guided curriculum (lesson content version 2).

Reads work/curriculum/chapters/*.json and writes:
  outputs/driving-theory/learning-curriculum.js
  outputs/driving-theory-backend/lesson-seed-v3-curriculum.sql

Run from the package root:  python work/curriculum/build_curriculum.py
It checks the same limits as verify-learning-content.cjs, so a failing chapter is
reported here before the browser build.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / 'outputs' / 'driving-theory'
BACKEND = ROOT / 'outputs' / 'driving-theory-backend'
CHAPTERS = Path(__file__).resolve().parent / 'chapters'
LANGS = ('en', 'ru', 'uz')
STEP_ID = re.compile(r'^[a-zA-Z0-9.:-]{1,100}$')
SOURCE = {'url': 'https://lex.uz/ru/docs/5953887', 'title': 'Uzbekistan Traffic Rules · Resolution 172', 'checkedAt': '2026-10-30'}
EXPECTED_CHAPTERS, EXPECTED_UNITS = 24, 67

errors = []
def check(ok, message):
    if not ok: errors.append(message)

def localized(value, minimum, where):
    for code in LANGS:
        text = value.get(code) if isinstance(value, dict) else None
        check(isinstance(text, str) and len(text.strip()) >= minimum, f'{where}: {code} missing or shorter than {minimum}')

def bank_ids():
    src = (APP / 'data.js').read_text(encoding='utf8')
    tests = json.loads(src[src.index('['):src.rindex(']') + 1])
    return {q['id'] for t in tests for q in t['questions']}

def existing_lessons():
    """Lesson id -> question IDs, read from the version-1 lesson sources."""
    lessons = {}
    for name in ('learning-content.js', 'learning-content-extra.js'):
        src = (APP / name).read_text(encoding='utf8')
        for match in re.finditer(r"\blesson\('([a-z-]+)'.*?,\[((?:'\d+-shablon:\d+',?)+)\]\);", src, re.S):
            lessons[match[1]] = re.findall(r"'([^']+)'", match[2])
    src = (APP / 'learning-lessons-v2.js').read_text(encoding='utf8')
    for match in re.finditer(r'"id":"([a-z-]+)","topicId".*?"questionIds":(\[[^\]]*\])', src, re.S):
        lessons[match[1]] = json.loads(match[2])
    return lessons

def figures_by_page():
    manifest = json.loads((APP / 'books' / 'figure-manifest.json').read_text(encoding='utf8'))
    # Manifest paths are relative to books/; the app needs them relative to its root.
    return {p['page']: ['books/' + f['src'] for f in p['figures']] for p in manifest}

def main():
    bank, legacy, figures = bank_ids(), existing_lessons(), figures_by_page()
    chapters = [json.loads(p.read_text(encoding='utf8')) for p in sorted(CHAPTERS.glob('*.json'))]
    chapters.sort(key=lambda c: c['order'])
    seen_units, out, seed = set(), [], []
    for chapter in chapters:
        cid, new = chapter['id'], chapter.get('new', False)
        check(new or cid in legacy, f'{cid}: not an existing lesson; set "new": true')
        check(not new or cid not in legacy, f'{cid}: already exists; remove "new"')
        if new:
            localized(chapter.get('title'), 3, cid + ' title')
            localized(chapter.get('rule'), 80, cid + ' rule')
            localized(chapter.get('example'), 130, cid + ' example')
        question_ids = chapter.get('questionIds') if new else legacy.get(cid, [])
        check(bool(question_ids), f'{cid}: needs practice questions')
        for qid in question_ids: check(qid in bank, f'{cid}: {qid} is not in the bank')
        units = []
        for unit in chapter['units']:
            uid = unit['id']
            check(STEP_ID.match(uid) and uid not in seen_units, f'{uid}: invalid or repeated unit ID')
            seen_units.add(uid)
            localized(unit.get('title'), 3, uid + ' title')
            localized(unit.get('teaching'), 450, uid + ' teaching')
            localized(unit.get('example'), 130, uid + ' example')
            localized(unit.get('mistake'), 75, uid + ' mistake')
            check(len(unit.get('takeaways', [])) >= 3, uid + ': needs 3 takeaways')
            for i, item in enumerate(unit.get('takeaways', [])): localized(item, 15, f'{uid} takeaway {i + 1}')
            check(bool(unit.get('pages')), uid + ': source pages required')
            unit_figures = [{'src': src, 'page': page, 'id': Path(src).stem} for page in unit.get('pages', []) for src in figures.get(page, [])]
            unit_figures = [f for f in unit_figures if f['id'] not in set(unit.get('skipFigures', []))]
            for f in unit_figures: check((APP / f['src']).exists(), f'{uid}: missing image {f["src"]}')
            units.append({'id': uid, 'title': unit['title'], 'teaching': unit['teaching'], 'example': unit['example'],
                          'mistake': unit['mistake'], 'takeaways': unit['takeaways'], 'pages': unit['pages'], 'figures': unit_figures,
                          'sources': [{**SOURCE, 'url': f'books/reader.html?lang=en&page={unit["pages"][0]}', 'title': 'Avtohamroh 2025 / source book', 'reference': 'Source pages ' + ', '.join(map(str, unit['pages']))}]})
        steps = ['rule', *('unit:' + u['id'] for u in units), 'example', *('check:' + q for q in question_ids)]
        check(len(set(steps)) == len(steps), cid + ': repeated steps')
        entry = {'id': cid, 'order': chapter['order'], 'units': units, 'requiredStepIds': steps}
        if new:
            entry.update({'title': chapter['title'], 'rule': chapter['rule'], 'example': chapter['example'], 'questionIds': question_ids,
                          'source': {**SOURCE, 'reference': chapter['reference']}})
        out.append(entry)
        seed += [(cid, step) for step in steps]
    check(len(out) == EXPECTED_CHAPTERS, f'expected {EXPECTED_CHAPTERS} chapters, found {len(out)}')
    check(len(seen_units) == EXPECTED_UNITS, f'expected {EXPECTED_UNITS} units, found {len(seen_units)}')
    if errors:
        print('\n'.join(errors)); sys.exit(1)

    payload = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    (APP / 'learning-curriculum.js').write_text(
        '/* Guided curriculum, lesson content version 2. Generated by work/curriculum/build_curriculum.py\n'
        ' * from work/curriculum/chapters/*.json; edit those files and regenerate. Load after learning-lessons-v2.js. */\n'
        "(function(g){'use strict';const C=g.DriveContent;if(!C)throw new Error('Load the lesson content before learning-curriculum.js.');\n"
        f'const chapters={payload};\n'
        'for(const ch of chapters){let l=C.lessons.find(x=>x.id===ch.id);\n'
        ' if(!l){l={id:ch.id,topicId:ch.id,reviewed:true,title:ch.title,rule:ch.rule,example:ch.example,source:ch.source,questionIds:ch.questionIds,requiredStepIds:[]};C.lessons.push(l);}\n'
        ' // Keep the version-1 step list so unchanged steps carry over (see learning-curriculum-ui.js).\n'
        " l.legacyRequiredStepIds=l.contentVersion==='1'?[...l.requiredStepIds]:l.legacyRequiredStepIds||[];\n"
        " Object.assign(l,{contentVersion:'2',order:ch.order,units:ch.units,requiredStepIds:ch.requiredStepIds});}\n"
        "const order=new Map(chapters.map(c=>[c.id,c.order]));C.lessons.sort((a,b)=>(order.get(a.id)??999)-(order.get(b.id)??999));\n"
        'C.topics=C.lessons.map(l=>({id:l.id,title:l.title}));\n'
        "})(typeof window!=='undefined'?window:globalThis);\n", encoding='utf8')
    rows = ',\n'.join(f"('{lesson}','2','{step}')" for lesson, step in seed)
    (BACKEND / 'lesson-seed-v3-curriculum.sql').write_text(
        '-- Allowed steps for guided curriculum lessons (content version 2).\n'
        '-- Generated by work/curriculum/build_curriculum.py. Apply BEFORE deploying a frontend\n'
        '-- that includes learning-curriculum.js, or lesson progress cannot sync. Append-only.\n'
        'begin;\ninsert into drive_private.lesson_steps(lesson_id,content_version,step_id) values\n'
        f'{rows}\non conflict do nothing;\ncommit;\n', encoding='utf8')
    print(f'Built {len(out)} chapters, {len(seen_units)} sections, {len(seed)} steps.')

if __name__ == '__main__':
    main()
