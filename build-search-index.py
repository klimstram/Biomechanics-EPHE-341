#!/usr/bin/env python3
"""
EPHE 341: build the search index for the course page.

Reads every published deck (lectures and review material, from
course/hub/lectures.js), the Biomechanics Tutor's questions and the work loop
page, and writes course/hub/search-index.js, which the search box on the
course page loads the first time someone uses it.

Run it from the repository root after changing any slides or questions:

    python3 build-search-index.py

It writes course/hub/search-index.js, and updates the version on the line in
course/index.html that loads it.
Standard library only.
"""
import csv, html, json, os, re, sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(ROOT, 'course')
OUT = os.path.join(SITE, 'hub', 'search-index.js')
MAX_TEXT = 1400          # characters of body text kept per slide


def squash(s):
    return re.sub(r'\s+', ' ', html.unescape(s or '')).strip()


# --------------------------------------------------------------- the decks
class Slides(HTMLParser):
    """Collects every top-level <section>: its id, heading, subheading and
    visible text. Speaker notes, scripts and styles are left out; the words
    drawn inside figures (SVG <text>) are kept, since a label is often the
    only place a term appears."""
    SKIP = {'script', 'style', 'aside', 'noscript', 'template'}
    VOID = {'br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'wbr', 'col', 'area'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.slides, self.cur = [], None
        self.depth = 0          # <section> nesting
        self.skip = 0           # inside something we ignore
        self.grab = None        # 'h' or 'sub' while inside a heading / subhead
        self.gdepth = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'section':
            self.depth += 1
            if self.depth == 1:
                self.cur = {'id': a.get('id') or '', 'h': '', 'sub': '', 'text': []}
            return
        if self.cur is None:
            return
        if tag in self.SKIP:
            self.skip += 1
            return
        if self.skip:
            return
        cls = a.get('class') or ''
        if tag in self.VOID:
            if tag == 'br':
                self.handle_data(' ')
            return
        if self.grab:
            self.gdepth += 1
        elif tag in ('h1', 'h2') and not self.cur['h']:
            self.grab, self.gdepth = 'h', 1
        elif tag == 'p' and re.search(r'\b(subhead|sub)\b', cls) and not self.cur['sub']:
            self.grab, self.gdepth = 'sub', 1
        if tag in ('p', 'li', 'div', 'td', 'th', 'br', 'h3', 'h4', 'tr', 'text', 'tspan'):
            self.cur['text'].append(' ')

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in self.VOID:
            return
        if tag == 'section':
            if self.depth == 1 and self.cur is not None:
                self.slides.append(self.cur)
                self.cur = None
            self.depth -= 1
            return
        if self.cur is None:
            return
        if tag in self.SKIP:
            self.skip = max(0, self.skip - 1)
            return
        if self.grab:
            self.gdepth -= 1
            if self.gdepth <= 0:
                self.grab = None

    def handle_data(self, d):
        if self.cur is None or self.skip:
            return
        if self.grab == 'h':
            self.cur['h'] += d
        elif self.grab == 'sub':
            self.cur['sub'] += d
        else:
            self.cur['text'].append(d)


def read_lectures():
    src = open(os.path.join(SITE, 'hub', 'lectures.js'), encoding='utf-8').read()
    out = []
    # one entry runs from its "{ n: '…'" to the next one (or the end of the list)
    starts = [m for m in re.finditer(r"\{\s*n:\s*'([^']*)'", src)]
    end = src.rfind('];')
    for k, m in enumerate(starts):
        body = src[m.end():(starts[k + 1].start() if k + 1 < len(starts) else end)]
        path = re.search(r"path:\s*'([^']+)'", body)
        title = re.search(r"title:\s*'((?:[^'\\]|\\.)*)'", body)
        if not path or not title:
            continue
        group = re.search(r"group:\s*'([^']+)'", body)
        f = re.search(r"file:\s*'([^']+)'", body)
        out.append({'n': m.group(1), 'title': title.group(1).replace("\\'", "'"),
                    'path': path.group(1).rstrip('/'), 'file': f.group(1) if f else 'index.html',
                    'review': bool(group and group.group(1) == 'review')})
    return out


# --------------------------------------------------------------- the Tutor
def tex(s):
    """LaTeX in the question text, reduced to something a person would type."""
    s = s or ''
    s = re.sub(r'\\(mathrm|text|textbf|mathit|operatorname)\s*\{([^{}]*)\}', r'\2', s)
    s = re.sub(r'\\(mathrm|text)\s*\{\s*\\text\{([^{}]*)\}\s*\}', r'\2', s)
    s = re.sub(r'\\(sqrt)\{([^{}]*)\}', r'√\2', s)
    s = re.sub(r'\\(frac|dfrac)\{([^{}]*)\}\{([^{}]*)\}', r'(\2)/(\3)', s)
    s = s.replace('\\theta', 'θ').replace('\\omega', 'ω').replace('\\alpha', 'α') \
         .replace('\\Delta', 'Δ').replace('\\mu', 'μ').replace('\\tau', 'τ') \
         .replace('\\Sigma', 'Σ').replace('\\sum', 'Σ').replace('\\pi', 'π') \
         .replace('\\cdot', '·').replace('\\times', '×').replace('\\pm', '±') \
         .replace('\\circ', '°').replace('\\,', ' ').replace('\\ ', ' ')
    s = re.sub(r'\\[a-zA-Z]+', ' ', s)
    s = s.replace('$', ' ').replace('{', '').replace('}', '')
    return squash(s)


def slug(s):
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', str(s).lower()))


def tutor_selection(path):
    """None = every question shown; else {slug: set(question numbers)}."""
    try:
        src = open(path, encoding='utf-8').read()
    except OSError:
        return None
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    if re.search(r'TUTOR_SELECTION\s*=\s*null', src):
        return None
    show = {}
    for m in re.finditer(r"['\"]([a-z0-9-]+)['\"]\s*:\s*\[([^\]]*)\]", src):
        show[m.group(1)] = {x.strip().strip("'\"") for x in m.group(2).split(',') if x.strip()}
    return show


def read_tutor():
    base = os.path.join(SITE, 'tools', 'tutor')
    csvp = os.path.join(base, 'Master_questions.csv')
    if not os.path.exists(csvp):
        return []
    sel = tutor_selection(os.path.join(base, 'selection.js'))
    rows = list(csv.DictReader(open(csvp, encoding='utf-8-sig')))
    order, qs = [], {}
    for r in rows:
        sec, num = r['section'].strip(), r['question_number'].strip()
        key = (sec, num)
        if key not in qs:
            qs[key] = {'sec': sec, 'num': num, 'main': r['main_question'].strip(),
                       'full': r['full_question'], 'subs': []}
            order.append(key)
        qs[key]['subs'].append(r.get('sub_question') or '')
    out, disp = [], {}
    for key in order:
        q = qs[key]
        s = slug(q['sec'])
        # Every question goes in. The search box leaves out the ones that
        # selection.js hides when it runs, so hiding or showing a question in
        # admin.html does not need this script to be run again.
        disp[s] = disp.get(s, 0) + 1
        out.append({'sec': q['sec'], 'slug': s, 'num': q['num'], 'disp': disp[s],
                    'main': q['main'], 'text': tex(q['full'] + ' ' + ' '.join(q['subs']))})
    return out


# --------------------------------------------------------------- tool pages
def page_text(path):
    p = Slides()
    s = open(path, encoding='utf-8').read()
    s = re.sub(r'<(script|style)\b.*?</\1>', ' ', s, flags=re.S)
    body = re.search(r'<body\b.*?</body>', s, re.S)
    t = re.sub(r'<[^>]+>', ' ', body.group(0) if body else s)
    return squash(t)


def main():
    decks, items = [], []

    for L in read_lectures():
        f = os.path.join(SITE, L['path'], L['file'])
        if not os.path.exists(f):
            print('  missing', f, file=sys.stderr)
            continue
        di = len(decks)
        decks.append({'n': L['n'], 'title': L['title'],
                      'kind': 'review' if L['review'] else 'lecture',
                      'href': L['path'] + '/' + L['file']})
        p = Slides()
        p.feed(open(f, encoding='utf-8').read())
        for i, sl in enumerate(p.slides):
            h, sub = squash(sl['h']), squash(sl['sub'])
            text = squash(''.join(sl['text']))
            if h and text.startswith(h):
                text = text[len(h):].strip()
            if sub and text.startswith(sub):
                text = text[len(sub):].strip()
            # the hash reveal understands: the slide's own id if it has one
            # (it survives slides being inserted above it), else its index
            target = sl['id'] or str(i)
            items.append([di, target, i + 1, h, sub, text[:MAX_TEXT]])
        print('  %-4s %-36s %3d slides' % (L['n'], L['title'][:36], len(p.slides)))

    tq = read_tutor()
    if tq:
        di = len(decks)
        decks.append({'n': 'T', 'title': 'Biomechanics Tutor', 'kind': 'tutor',
                      'href': 'tools/tutor/index.html'})
        for q in tq:
            items.append([di, 's/' + q['slug'] + '/' + q['num'], q['disp'],
                          q['main'], q['sec'], q['text'][:MAX_TEXT]])
        print('  T    Biomechanics Tutor                   %3d questions' % len(tq))

    wl = os.path.join(SITE, 'tools', 'work-loop', 'index.html')
    if os.path.exists(wl):
        di = len(decks)
        decks.append({'n': 'W', 'title': 'Work loop simulator', 'kind': 'tool',
                      'href': 'tools/work-loop/index.html'})
        items.append([di, '', 0, 'Work loop simulator', 'Virtual Muscle Lab',
                      page_text(wl)[:MAX_TEXT * 2]])

    js = ('/* EPHE 341 search index. Generated by build-search-index.py at the repository\n'
          '   root; do not edit by hand. Re-run that script after changing slides or the\n'
          '   Tutor questions. */\n'
          'window.EPHE341_SEARCH = ' +
          json.dumps({'decks': decks, 'items': items}, ensure_ascii=False, separators=(',', ':')) +
          ';\n')
    open(OUT, 'w', encoding='utf-8').write(js)

    # Point the course page at this exact index, so no browser keeps an old one.
    import hashlib
    v = hashlib.md5(js.encode('utf-8')).hexdigest()[:10]
    hub = os.path.join(SITE, 'index.html')
    page = open(hub, encoding='utf-8').read()
    new = re.sub(r'data-index="hub/search-index\.js\?v=[^"]*"',
                 'data-index="hub/search-index.js?v=' + v + '"', page)
    if new != page:
        open(hub, 'w', encoding='utf-8').write(new)
    print('wrote %s: %d entries, %d KB' % (os.path.relpath(OUT, ROOT), len(items), len(js.encode()) // 1024))


if __name__ == '__main__':
    main()
