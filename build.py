#!/usr/bin/env python3
"""Builds index.html for the course site. Edit the data below, run this, push."""
import html
import zlib
import json
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html")

# PasteShare paste id per caption. Adding a video is one line here, then rebuild.
PASTES = {
    "ماسبق دراسته 1": "clZJyvnbwwmZ",
    "محاضرة 1": "JDxwqpurCCsU",
    "المراجعة النهائية 5 - موضوعات": "A7ASJfhVe9Po",
    "المراجعة النهائية 5 - ايميل": "Klu79t30Ludi",
    "المراجعة النهائية 6 - الامتحانات": "b9FzcuTAsykp",
    "المراجعة النهائية 1 - قواعد 2": "Wt4q81nft7LY",
    "المراجعة النهائية 2 - قواعد 3": "mOq1A7vRAQwp",
    "المراجعة النهائية 3 - مواقف 1": "ZGmcn69jWl1K",
    "المراجعة النهائية 4 - قطع": "F7rJWL5Mi2tU",
    "المراجعة النهائية 3 - مواقف 2": "tCatG3mF0ZDx",
}


def raw_url(pid):
    return "https://techtools.cz/paste-api/pastes/%s/raw?i=0" % pid


def viewer_url(pid):
    return "https://techtools.cz/tools/paste-share/view.html?p=%s" % pid

# caption, raw video url (empty until uploaded), viewer url, cover image (or ""), docs
DOCS = {
    1: [("ملزمة محاضرة 1", "lecture-1-handout.pdf", 14, 1439701),
        ("نموذج إجابة ورقي 1", "lecture-1-answers.pdf", 4, 673639)],
    2: [("ملزمة محاضرة 2", "lecture-2-handout.pdf", 15, 1971974),
        ("نموذج إجابة ورقي 2", "lecture-2-answers.pdf", 6, 700625)],
    3: [("ملزمة محاضرة 3", "lecture-3-handout.pdf", 16, 1947006),
        ("نموذج إجابة ورقي 3", "lecture-3-answers.pdf", 5, 631449)],
    4: [("ملزمة محاضرة 4", "lecture-4-handout.pdf", 18, 2500284),
        ("نموذج إجابة ورقي 4", "lecture-4-answers.pdf", 8, 1092208)],
    5: [("ملزمة محاضرة 5", "lecture-5-handout.pdf", 16, 1454398),
        ("نموذج إجابة ورقي 5", "lecture-5-answers.pdf", 6, 1213395)],
    6: [("ملزمة محاضرة 6", None, 0, 0),
        ("نموذج إجابة ورقي 6", "lecture-6-answers.pdf", 6, 770312)],
    7: [("ملزمة محاضرة 7", "lecture-7-handout.pdf", 20, 2443416),
        ("نموذج إجابة ورقي 7", "lecture-7-answers.pdf", 7, 1219397)],
}

LECTURE_CAPTIONS = ["محاضرة 1", "حصه 2", "حصه 3", "حصه 4", "حصه 5", "حصة 6", "حصه 7"]
LECTURE_COVERS = ["lecture-1-cover.jpg", "lecture-2-cover.jpg", "lecture-3-cover.jpg",
                  "lecture-4-cover.jpg", "lecture-5-cover.jpg", "", "lecture-7-cover.jpg"]

SECTIONS = [
    ("past", "ماسبق دراسته", [
        {"caption": "ماسبق دراسته 1", "raw": "", "viewer": "", "cover": "", "docs": []},
        {"caption": "ماسبق دراسته 2", "raw": "", "viewer": "", "cover": "", "docs": []},
    ]),
    ("lectures", "المحاضرات", [
        {"caption": LECTURE_CAPTIONS[i], "raw": "", "viewer": "", "cover": LECTURE_COVERS[i],
         "docs": DOCS[i + 1]}
        for i in range(7)
    ]),
    ("homework", "الواجبات", [
        {"caption": cap, "raw": "", "viewer": "", "cover": "", "docs": [], "under": lecture}
        for cap, lecture in [("واجب حصه 2", 2), ("واجب حصه3", 3), ("واجب حصه 4", 4),
                             ("واجب حصه 5", 5), ("واجب حصة 6", 6), ("واجب 7", 7)]
    ]),
    ("review", "المراجعة النهائية", [
        {"caption": cap, "raw": "", "viewer": "", "cover": "", "docs": []}
        for cap in [
            "المراجعة النهائية 1 - قواعد 1",
            "المراجعة النهائية 1 - قواعد 2",
            "المراجعة النهائية 2 - قواعد 3",
            "المراجعة النهائية 3 - مواقف 1",
            "المراجعة النهائية 3 - مواقف 2",
            "المراجعة النهائية 4 - قطع",
            "المراجعة النهائية 5 - موضوعات",
            "المراجعة النهائية 5 - ايميل",
            "المراجعة النهائية 6 - الامتحانات",
        ]
    ]),
]

COVERS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "covers")

# Poster frame per caption, cut from the 1080p source. Independent of the video URL,
# so a poster can be in place before its video lands.
COVERS = {
    "ماسبق دراسته 1": "poster-3.jpg",
    "محاضرة 1": "poster-6.jpg",
    "المراجعة النهائية 1 - قواعد 2": "poster-42.jpg",
    "المراجعة النهائية 2 - قواعد 3": "poster-44.jpg",
    "المراجعة النهائية 3 - مواقف 1": "poster-46.jpg",
    "المراجعة النهائية 3 - مواقف 2": "poster-47.jpg",
    "المراجعة النهائية 4 - قطع": "poster-49.jpg",
    "المراجعة النهائية 5 - موضوعات": "poster-51.jpg",
    "المراجعة النهائية 5 - ايميل": "poster-52.jpg",
    "المراجعة النهائية 6 - الامتحانات": "poster-54.jpg",
}

for _key, _title, _items in SECTIONS:
    for _it in _items:
        _pid = PASTES.get(_it["caption"])
        if _pid:
            _it["raw"] = raw_url(_pid)
            _it["viewer"] = viewer_url(_pid)
        _cv = COVERS.get(_it["caption"])
        if _cv and os.path.exists(os.path.join(COVERS_DIR, _cv)):
            _it["cover"] = _cv


PLAY_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="play-icon">'
            '<path d="M9 7.5v9l7.5-4.5z" fill="currentColor"/></svg>')
SEARCH_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="search-icon">'
              '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/>'
              '<path d="m16 16 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>')


def size(bytes_):
    if bytes_ >= 1048576:
        return f"{bytes_ / 1048576:.1f} MB"
    return f"{round(bytes_ / 1024)} KB"


def esc(text):
    return html.escape(text, quote=True)


def doc_rows(docs):
    if not docs:
        return ""
    rows = []
    for title, filename, pages, bytes_ in docs:
        if filename:
            meta = f"{pages} صفحة · <bdi>{size(bytes_)}</bdi>"
            action = (f'<a class="doc-open" href="files/{esc(filename)}" target="_blank" '
                      f'rel="noopener" aria-label="افتح {esc(title)}">افتح</a>')
        else:
            meta = "مش موجود في القناة"
            action = '<span class="doc-soon">ناقص</span>'
        rows.append(
            '<li class="doc%s"><span class="doc-badge">PDF</span>'
            '<span class="doc-text"><span class="doc-title">%s</span>'
            '<span class="doc-meta">%s</span></span>%s</li>'
            % (" is-pending" if not filename else "", esc(title), meta, action)
        )
    return '<ul class="docs">%s</ul>' % "".join(rows)


def player(item):
    raw, viewer, caption = item["raw"], item["viewer"], item["caption"]
    if raw:
        return ('<div class="player" data-src="%s" data-viewer="%s">'
                '<button type="button" class="launch" aria-label="شغّل %s">'
                '<span class="launch-art">%s</span>'
                '<span class="launch-text"><span class="launch-title">%s</span>'
                '<span class="launch-meta">دوس تشغّل الفيديو</span></span></button></div>'
                % (esc(raw), esc(viewer), esc(caption), PLAY_SVG, esc(caption)))
    if viewer:
        return ('<a class="launch" href="%s" target="_blank" rel="noopener">'
                '<span class="launch-art">%s</span>'
                '<span class="launch-text"><span class="launch-title">%s</span>'
                '<span class="launch-meta">يفتح على PasteShare</span></span></a>'
                % (esc(viewer), PLAY_SVG, esc(caption)))
    return '<div class="player is-empty">%s<span>الفيديو هيتضاف هنا</span></div>' % PLAY_SVG


def card(item):
    docs = item.get("docs", [])
    if item.get("under"):
        sub = f"تحت محاضرة {item['under']}"
    else:
        sub = " · ".join(x for x in [f"{len(docs)} ملف" if docs else "", "فيديو"] if x)
    cover = item.get("cover")
    head_art = (f'<img class="cover" src="assets/covers/{esc(cover)}" alt="" width="112" height="63" loading="lazy" decoding="async">'
                if cover else f'<span class="cover is-empty">{PLAY_SVG}</span>')
    search = " ".join([item["caption"], f"محاضرة {item['under']}" if item.get("under") else ""]
                      + [d[0] for d in docs]).strip()
    return ('<article class="card" data-search="%s">'
            '<div class="card-head">%s<div class="card-titles">'
            '<h3 class="card-title">%s</h3><p class="card-sub">%s</p></div></div>'
            '%s%s</article>'
            % (esc(search), head_art, esc(item["caption"]), esc(sub), player(item), doc_rows(docs)))


def _asset_version(name):
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
    try:
        with open(path, "rb") as handle:
            return format(zlib.crc32(handle.read()) & 0xFFFFFFFF, "08x")[:8]
    except OSError:
        return "0"


def main():
    total_videos = sum(len(items) for _, _, items in SECTIONS)
    total_docs = sum(len(i.get("docs", [])) for _, _, items in SECTIONS for i in items)
    ready_docs = sum(1 for _, _, items in SECTIONS for i in items for d in i.get("docs", []) if d[1])
    pending = total_docs - ready_docs
    total_bytes = sum(d[3] for _, _, items in SECTIONS for i in items for d in i.get("docs", []) if d[1])
    ready_videos = sum(1 for _, _, items in SECTIONS for i in items if i["raw"] or i["viewer"])

    chips = ['<button type="button" class="chip is-on" data-section="all" aria-pressed="true">الكل<span class="chip-count">%d</span></button>' % total_videos]
    for key, label, items in SECTIONS:
        chips.append('<button type="button" class="chip" data-section="%s" aria-pressed="false">%s<span class="chip-count">%d</span></button>'
                     % (key, esc(label), len(items)))

    blocks = []
    for key, label, items in SECTIONS:
        blocks.append('<section class="section" data-section="%s">\n<h2 class="section-title">%s</h2>\n<div class="grid">\n%s\n</div>\n</section>'
                      % (key, esc(label), "\n".join(card(i) for i in items)))

    page = """<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>مكتبة الكورس</title>
<meta name="description" content="محاضرات الكورس وملازمها ونماذج الإجابة في مكان واحد.">
<link rel="stylesheet" href="styles.css?v={cssv}">
</head>
<body>
<header class="hero">
  <div class="hero-copy">
    <p class="eyebrow">مكتبة الكورس</p>
    <h1>كل محاضراتك<br><span>في مكان واحد</span></h1>
    <p class="lede">الفيديوهات والملازم ونماذج الإجابة، مرتبة زي ما نزلت في القناة، وكل حاجة تفتح من هنا.</p>
    <div class="stats">
      <span class="stat"><b>{videos}</b> فيديو</span>
      <span class="stat"><b>{docs}</b> ملف</span>
      {pending_pill}
    </div>
  </div>
  <div class="hero-art" aria-hidden="true">
    <span class="art-card art-1"><b>1</b><i></i><i></i></span>
    <span class="art-card art-2"><b>2</b><i></i><i></i></span>
    <span class="art-card art-3"><b>3</b><i></i><i></i></span>
  </div>
</header>

<div class="tools">
  <div class="search">
    {search_icon}
    <input id="q" class="search-input" type="search" placeholder="دوّر على محاضرة أو واجب أو ملف..." aria-label="دوّر على محاضرة أو واجب أو ملف">
  </div>
  <div class="chips" role="group" aria-label="الأقسام">{chips}</div>
  <p class="count" id="count" aria-live="polite">{videos} فيديو · {ready_videos} جاهز · {ready_docs} ملف متاح · {size}</p>
</div>

<main>
{blocks}
</main>

<footer class="closing">المحاضرات والفيديوهات منقولة من قناة الكورس بترتيبها، وملزمة محاضرة 6 مش موجودة فيها.</footer>
<script src="app.js?v={jsv}"></script>
</body>
</html>
""".format(
        videos=total_videos,
        docs=total_docs,
        ready_videos=ready_videos,
        ready_docs=ready_docs,
        size=size(total_bytes),
        pending_pill=('<span class="stat is-quiet"><b>%d</b> ناقص</span>' % pending) if pending else "",
        search_icon=SEARCH_SVG,
        cssv=_asset_version("styles.css"),
        jsv=_asset_version("app.js"),
        chips="".join(chips),
        blocks="\n".join(blocks),
    )

    with open(OUT, "w", encoding="utf-8") as handle:
        handle.write(page)
    print(json.dumps({"out": OUT, "bytes": len(page.encode("utf-8")),
                      "videos": total_videos, "docs": total_docs, "ready_videos": ready_videos},
                     ensure_ascii=False))


if __name__ == "__main__":
    main()
