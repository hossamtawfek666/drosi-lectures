#!/usr/bin/env python3
"""Builds index.html for the course site. Edit the data below, run this, push."""
import html
import zlib
import json
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "index.html")

# PasteShare paste id per caption. Adding a video is one line here, then rebuild.
PASTES = {
    "ماسبق دراسته 1": "clZJyvnbwwmZ",
    "ماسبق دراسته 2": "C86p3QyV8Qev",
    "محاضرة 1": "JDxwqpurCCsU",
    "المراجعة النهائية 5 - موضوعات": "A7ASJfhVe9Po",
    "المراجعة النهائية 5 - ايميل": "Klu79t30Ludi",
    "المراجعة النهائية 6 - الامتحانات": "b9FzcuTAsykp",
    "حصه 7": "8BD82JAPa8Gz",
    "حصه 2": "XoQAEojgXy3V",
    "حصه 3": "d7YLD3F9OuxG",
    "حصه 4": "9xAZyyqH5N8b",
    "حصه 5": "D76xRKza5jWT",
    "حصة 6": "CPtxNYeQXXTl",
    "واجب حصه 2": "znTe7eeTwqIZ",
    "واجب حصه3": "6tKbhVzRyGdx",
    "واجب حصه 4": "zUf3pI25EyLB",
    "واجب حصة 6": "ggv9R36p7JSC",
    "واجب حصه 5": "W0ktQ1yNVVpw",
    "واجب 7": "gNFwrjisMuWq",
    "المراجعة النهائية 1 - قواعد 1": "moJmb0AF5zY2",
    "المراجعة النهائية 1 - قواعد 2": "qSCNjEbV0sEm",
    "المراجعة النهائية 2 - قواعد 3": "M7PYP3h1pm3B",
    "المراجعة النهائية 3 - مواقف 1": "QjfxhN48y9KG",
    "المراجعة النهائية 4 - قطع": "T9DOqVojTIcN",
    "المراجعة النهائية 3 - مواقف 2": "D3CTwSTK2GRu",
}


def raw_url(pid):
    return "https://techtools.cz/paste-api/pastes/%s/raw?i=0" % pid


def viewer_url(pid):
    return "https://techtools.cz/tools/paste-share/view.html?p=%s" % pid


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
LECTURE_COVERS = ["lecture-1-cover", "lecture-2-cover", "lecture-3-cover",
                  "lecture-4-cover", "lecture-5-cover", "", "lecture-7-cover"]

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

COVERS_DIR = os.path.join(ROOT, "assets", "covers")

# Poster frame per caption, cut from the 1080p source. Independent of the video URL,
# so a poster can be in place before its video lands.
COVERS = {
    "ماسبق دراسته 1": "poster-3",
    "ماسبق دراسته 2": "poster-4",
    "محاضرة 1": "poster-6",
    "حصه 7": "poster-35",
    "حصه 2": "poster-10",
    "حصه 3": "poster-15",
    "حصه 4": "poster-20",
    "حصه 5": "poster-25",
    "حصة 6": "poster-30",
    "واجب حصه 2": "poster-11",
    "واجب حصه3": "poster-16",
    "واجب حصه 4": "poster-21",
    "واجب حصة 6": "poster-31",
    "واجب حصه 5": "poster-26",
    "واجب 7": "poster-36",
    "المراجعة النهائية 1 - قواعد 1": "poster-41",
    "المراجعة النهائية 1 - قواعد 2": "poster-42",
    "المراجعة النهائية 2 - قواعد 3": "poster-44",
    "المراجعة النهائية 3 - مواقف 1": "poster-46",
    "المراجعة النهائية 3 - مواقف 2": "poster-47",
    "المراجعة النهائية 4 - قطع": "poster-49",
    "المراجعة النهائية 5 - موضوعات": "poster-51",
    "المراجعة النهائية 5 - ايميل": "poster-52",
    "المراجعة النهائية 6 - الامتحانات": "poster-54",
}


def cover_file(stem):
    """Smallest usable file for a cover: WebP if it was generated, else the JPEG."""
    if os.path.exists(os.path.join(COVERS_DIR, stem + ".webp")):
        return stem + ".webp"
    if os.path.exists(os.path.join(COVERS_DIR, stem + ".jpg")):
        return stem + ".jpg"
    return ""


for _key, _title, _items in SECTIONS:
    for _it in _items:
        _pid = PASTES.get(_it["caption"])
        if _pid:
            _it["raw"] = raw_url(_pid)
            _it["viewer"] = viewer_url(_pid)
        _stem = COVERS.get(_it["caption"])
        if _stem:
            _it["cover"] = cover_file(_stem)
        elif _it.get("cover"):
            _it["cover"] = cover_file(_it["cover"])


PLAY_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="play-icon">'
            '<path d="M9 7.5v9l7.5-4.5z" fill="currentColor"/></svg>')
SEARCH_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="search-icon">'
              '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/>'
              '<path d="m16 16 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>')
DL_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="dl-icon">'
          '<path d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14" fill="none" stroke="currentColor" '
          'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>')
SHARE_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="share-icon">'
             '<circle cx="17.5" cy="6" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/>'
             '<circle cx="6.5" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/>'
             '<circle cx="17.5" cy="18" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/>'
             '<path d="m9 10.8 6-3.2m-6 5.6 6 3.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>')


def size(bytes_):
    if bytes_ >= 1048576:
        return f"{bytes_ / 1048576:.1f} MB"
    return f"{round(bytes_ / 1024)} KB"


def esc(text):
    return html.escape(text, quote=True)


PAGES_DIR = os.path.join(ROOT, "assets", "pages")


def has_pages(filename):
    stem = os.path.splitext(filename)[0]
    return os.path.isdir(os.path.join(PAGES_DIR, stem))


def doc_rows(docs):
    if not docs:
        return ""
    rows = []
    for title, filename, pages, bytes_ in docs:
        if filename:
            meta = f"{pages} صفحة · <bdi>{size(bytes_)}</bdi>"
            stem = os.path.splitext(filename)[0]
            reader = (f' data-doc="{esc(stem)}" data-pages="{pages}" data-title="{esc(title)}"'
                      if has_pages(filename) else "")
            link = (f'<a class="doc-link" href="files/{esc(filename)}" target="_blank" '
                    f'rel="noopener"{reader}><span class="doc-badge">PDF</span>'
                    f'<span class="doc-text"><span class="doc-title">{esc(title)}</span>'
                    f'<span class="doc-meta">{meta}</span></span>'
                    f'<span class="doc-open">افتح</span></a>'
                    f'<a class="doc-dl" href="files/{esc(filename)}" download '
                    f'aria-label="حمّل {esc(title)}">{DL_SVG}</a>')
            rows.append('<li class="doc">%s</li>' % link)
        else:
            rows.append(
                '<li class="doc is-pending"><span class="doc-link">'
                '<span class="doc-badge">PDF</span>'
                '<span class="doc-text"><span class="doc-title">%s</span>'
                '<span class="doc-meta">مش موجود في القناة</span></span>'
                '<span class="doc-soon">ناقص</span></span></li>' % esc(title)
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


def card(item, index):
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
    return ('<article class="card" id="c-%d" data-key="%s" data-search="%s">'
            '<div class="card-head">%s<div class="card-titles">'
            '<h3 class="card-title">%s</h3><p class="card-sub">%s</p></div></div>'
            '%s%s</article>'
            % (index, esc(item["caption"]), esc(search), head_art, esc(item["caption"]),
               esc(sub), player(item), doc_rows(docs)))


def _read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as handle:
        return handle.read()


FONT_SRC = os.path.join(ROOT, "assets", "fonts", "src")
FONT_OUT = os.path.join(ROOT, "assets", "fonts")


def subset_fonts(page_text):
    """Cut each webfont down to the characters this page actually uses.

    The full Arabic fonts are ~100 KB together; the glyphs on this page are a
    fraction of that. Originals live in assets/fonts/src/ so a rebuild can always
    start from the whole font again.
    """
    if not os.path.isdir(FONT_SRC):
        return
    chars = set(page_text)
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u066a\u00d7\u00f7\u00b1\u2192\u2190\u2022\u2026\u2013\u2014\u200f\u200e")
    text = "".join(sorted(chars))
    tmp_text = os.path.join(ROOT, ".font-chars.txt")
    with open(tmp_text, "w", encoding="utf-8") as handle:
        handle.write(text)
    try:
        for name in ("alexandria-700", "cairo-400", "cairo-700"):
            src = os.path.join(FONT_SRC, name + ".woff2")
            if not os.path.exists(src):
                continue
            dst = os.path.join(FONT_OUT, name + ".woff2")
            subprocess.run(["python3", "-m", "fontTools.subset", src,
                            "--text-file=" + tmp_text, "--flavor=woff2",
                            "--layout-features=*", "--desubroutinize",
                            "--no-hinting", "--output-file=" + dst + ".new"],
                           check=True, capture_output=True)
            os.replace(dst + ".new", dst)
    finally:
        if os.path.exists(tmp_text):
            os.remove(tmp_text)



def squeeze_css(text):
    """Drop comments and redundant whitespace; the page inlines this CSS."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    text = re.sub(r"\s*\n\s*", "\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\s*([{};:,>])\s*", r"\1", text)
    text = text.replace(";}", "}")
    return text.strip()


def squeeze_js(text):
    """Strip whole-line comments and indentation. Conservative on purpose."""
    out = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("//"):
            continue
        out.append(stripped)
    return "\n".join(out)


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
    index = 0
    for key, label, items in SECTIONS:
        cards = []
        for item in items:
            index += 1
            cards.append(card(item, index))
        blocks.append(
            '<section class="section" id="s-%s" data-section="%s">\n'
            '<div class="section-head"><h2 class="section-title">%s</h2></div>\n'
            '<div class="grid">\n%s\n</div>\n</section>'
            % (key, key, esc(label), "\n".join(cards)))

    css = squeeze_css("\n".join(_read(n) for n in ("styles.css", "features.css", "features2.css", "features3.css", "features4.css")))
    js = squeeze_js("\n".join(_read(n) for n in ("app.js", "features.js", "features2.js", "features3.js", "features4.js")))
    page = """<!doctype html>
<html lang="ar" dir="rtl" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>مكتبة الكورس</title>
<meta name="description" content="محاضرات الكورس وملازمها ونماذج الإجابة في مكان واحد.">
<meta name="theme-color" content="#2f4526">
<link rel="preconnect" href="https://techtools.cz" crossorigin>
<link rel="icon" href="icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="icon-192.png">
<link rel="manifest" href="manifest.webmanifest">
<style>{css}</style>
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
      <span class="stat" id="overall-progress" hidden><b>0%</b> خلّصت</span>
      <span class="stat is-quiet" id="study-time" hidden><b>0</b> دقيقة</span>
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
    <input id="q" class="search-input" type="search" placeholder="دوّر على محاضرة أو ملف..." aria-label="دوّر على محاضرة أو واجب أو ملف" autocomplete="off">
    <kbd class="search-kbd" aria-hidden="true">/</kbd>
  </div>
  <div class="chips" role="group" aria-label="الأقسام">{chips}</div>
  <p class="count" id="count" aria-live="polite">{videos} فيديو · {ready_videos} جاهز · {ready_docs} ملف متاح · {size}</p>
</div>

<section class="resume" id="resume" hidden aria-live="polite"></section>

<main>
{blocks}
</main>

<footer class="closing">المحاضرات والفيديوهات منقولة من قناة الكورس بترتيبها، وملزمة محاضرة 6 مش موجودة فيها.</footer>
<script>{js}</script>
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
        chips="".join(chips),
        blocks="\n".join(blocks),
        css=css,
        js=js,
    )

    subset_fonts(page)

    with open(OUT, "w", encoding="utf-8") as handle:
        handle.write(page)
    print(json.dumps({"out": OUT, "bytes": len(page.encode("utf-8")),
                      "videos": total_videos, "docs": total_docs, "ready_videos": ready_videos},
                     ensure_ascii=False))


if __name__ == "__main__":
    main()
