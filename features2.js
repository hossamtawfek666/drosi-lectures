/* ==========================================================================
   Second layer: notes, share, focus mode, stats, accents, قبل الامتحان.
   ========================================================================== */
(function () {
    'use strict';

    var D = document;
    var KEY = 'drosi.v1';

    function readStore() {
        try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
    }

    var S = readStore();
    S.pos = S.pos || {}; S.dur = S.dur || {}; S.done = S.done || {};
    S.fav = S.fav || {}; S.time = S.time || {}; S.notes = S.notes || {};
    if (!S.accent) S.accent = 'green';

    var saveTimer = 0;
    function save(now) {
        clearTimeout(saveTimer);
        var write = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
        if (now) write(); else saveTimer = setTimeout(write, 250);
    }

    function el(tag, cls, text) {
        var node = D.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        return node;
    }

    function toast(message) {
        var box = D.getElementById('toast');
        if (!box) { box = el('div', 'toast'); box.id = 'toast'; D.body.appendChild(box); }
        box.textContent = message;
        box.classList.add('is-on');
        clearTimeout(toast.__t);
        toast.__t = setTimeout(function () { box.classList.remove('is-on'); }, 3200);
    }

    var cards = Array.prototype.slice.call(D.querySelectorAll('.card'));
    var quickRow = D.querySelector('.quick-row');

    /* ---------------------------------------------------------------- modal */

    var modal = null;

    function closeModal() {
        if (!modal) return;
        modal.remove();
        modal = null;
        D.body.classList.remove('is-modal');
    }

    function openModal(title, buildBody) {
        closeModal();
        modal = el('div', 'modal');
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        var sheet = el('div', 'modal-sheet');
        var head = el('div', 'modal-head');
        var h = el('h2', 'modal-title', title);
        var close = el('button', 'modal-close', 'إغلاق');
        close.type = 'button';
        close.addEventListener('click', closeModal);
        head.appendChild(h);
        head.appendChild(close);
        var body = el('div', 'modal-body');
        buildBody(body);
        sheet.appendChild(head);
        sheet.appendChild(body);
        modal.appendChild(sheet);
        D.body.appendChild(modal);
        D.body.classList.add('is-modal');
        close.focus();
        modal.addEventListener('click', function (event) {
            if (event.target === modal) closeModal();
        });
        D.addEventListener('keydown', function esc(event) {
            if (event.key === 'Escape') { closeModal(); D.removeEventListener('keydown', esc); }
        });
    }

    /* ---------------------------------------------------------------- notes */

    cards.forEach(function (card) {
        var key = card.getAttribute('data-key');
        var actions = card.querySelector('.card-actions');
        if (!actions) return;
        var noteBtn = el('button', 'icon-btn note-toggle', '✎ ملاحظاتي');
        noteBtn.type = 'button';
        noteBtn.title = 'ملاحظاتي على المحاضرة';
        noteBtn.setAttribute('aria-label', 'ملاحظاتي على ' + key);
        if (S.notes[key]) noteBtn.classList.add('has-note');

        var box = el('div', 'note-box');
        box.hidden = true;
        var area = el('textarea', 'note-area');
        area.placeholder = 'اكتب ملاحظاتك هنا… بتتحفظ على جهازك بس.';
        area.value = S.notes[key] || '';
        area.rows = 3;
        area.addEventListener('input', function () {
            if (area.value.trim()) S.notes[key] = area.value; else delete S.notes[key];
            noteBtn.classList.toggle('has-note', !!area.value.trim());
            save();
        });
        box.appendChild(area);
        card.appendChild(box);

        noteBtn.addEventListener('click', function () {
            box.hidden = !box.hidden;
            noteBtn.classList.toggle('is-on', !box.hidden);
            if (!box.hidden) area.focus();
        });
        actions.appendChild(noteBtn);

        var shareBtn = el('button', 'icon-btn share-card', '↗ شارك');
        shareBtn.type = 'button';
        shareBtn.title = 'شارك المحاضرة';
        shareBtn.addEventListener('click', function () {
            doShare(key + ' · مكتبة الكورس', card.id);
        });
        actions.appendChild(shareBtn);
    });

    /* ---------------------------------------------------------------- share */

    function shareUrl(anchor) {
        var base = location.origin + location.pathname;
        return anchor ? base + '#' + anchor : base;
    }

    function doShare(title, anchor) {
        var url = shareUrl(anchor);
        if (navigator.share) {
            navigator.share({ title: title, url: url }).catch(function () {});
            return;
        }
        var done = function () { toast('اتنقل اللينك'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done, function () { window.prompt('اللينك', url); });
        } else {
            window.prompt('اللينك', url);
        }
    }

    Array.prototype.forEach.call(D.querySelectorAll('.section'), function (section) {
        var head = section.querySelector('.section-head');
        if (!head) return;
        var tools = head.querySelector('.section-tools');
        if (!tools) { tools = el('div', 'section-tools'); head.appendChild(tools); }
        var title = (head.querySelector('.section-title') || {}).textContent || 'القسم';
        var btn = el('button', 'share-btn');
        btn.type = 'button';
        btn.innerHTML = '<span aria-hidden="true">↗</span> شارك';
        btn.addEventListener('click', function () {
            doShare(title + ' · مكتبة الكورس', section.id);
        });
        tools.appendChild(btn);
    });

    /* ----------------------------------------------------------- focus mode */

    var focusCard = null;

    function enterFocus(card) {
        focusCard = card;
        var section = card.closest('.section');
        if (section) section.classList.add('is-focus-section');
        card.classList.add('is-focus-card');
        D.body.classList.add('is-focus');
        var exit = el('button', 'focus-exit', 'خروج من وضع التركيز');
        exit.type = 'button';
        exit.addEventListener('click', exitFocus);
        D.body.appendChild(exit);
        window.scrollTo({ top: 0 });
    }

    function exitFocus() {
        D.body.classList.remove('is-focus');
        Array.prototype.forEach.call(D.querySelectorAll('.is-focus-section'), function (s) { s.classList.remove('is-focus-section'); });
        Array.prototype.forEach.call(D.querySelectorAll('.is-focus-card'), function (c) { c.classList.remove('is-focus-card'); });
        var exit = D.querySelector('.focus-exit');
        if (exit) exit.remove();
        focusCard = null;
    }

    D.addEventListener('player:ready', function (event) {
        var video = event.detail.video;
        var card = event.detail.card;
        if (!video || !card) return;
        var holder = video.closest('.player');
        var bar = holder && holder.querySelector('.player-bar');
        if (!bar) return;
        var group = bar.querySelector('.pgroup');
        if (!group) return;
        var focusBtn = el('button', 'pbtn', 'تركيز');
        focusBtn.type = 'button';
        focusBtn.addEventListener('click', function () {
            if (D.body.classList.contains('is-focus')) exitFocus(); else enterFocus(card);
        });
        group.appendChild(focusBtn);
    });

    /* ---------------------------------------------------------------- stats */

    function dayKey(offset) {
        var d = new Date();
        d.setDate(d.getDate() - (offset || 0));
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function minutesOn(offset) {
        return Math.round((S.time[dayKey(offset)] || 0) / 60);
    }

    function weekMinutes() {
        var total = 0;
        for (var i = 0; i < 7; i++) total += minutesOn(i);
        return total;
    }

    function streak() {
        var count = 0;
        for (var i = 0; i < 400; i++) {
            if ((S.time[dayKey(i)] || 0) > 60) count += 1;
            else if (i > 0) break;
            else if (i === 0) continue;
        }
        return count;
    }

    function statsBody(body) {
        var vids = cards.filter(function (c) { return c.querySelector('.player[data-src]'); });
        var done = vids.filter(function (c) { return S.done[c.getAttribute('data-key')]; }).length;
        var rows = [
            ['النهارده', minutesOn(0) + ' دقيقة'],
            ['الأسبوع ده', weekMinutes() + ' دقيقة'],
            ['أيام ورا بعض', streak() + ' يوم'],
            ['خلصت', done + ' من ' + vids.length + ' فيديو'],
            ['المفضلة', Object.keys(S.fav).length + ' محاضرة'],
            ['ملاحظات', Object.keys(S.notes).length + ' محاضرة']
        ];
        var grid = el('div', 'stat-grid');
        rows.forEach(function (row) {
            var cell = el('div', 'stat-cell');
            cell.appendChild(el('span', 'stat-cell-label', row[0]));
            cell.appendChild(el('b', 'stat-cell-value', row[1]));
            grid.appendChild(cell);
        });
        body.appendChild(grid);
    }

    /* -------------------------------------------------------- قبل الامتحان */

    function examBody(body) {
        var wrap = el('div', 'exam');
        var note = el('p', 'exam-note', 'كل الملازم ونماذج الإجابة وفيديوهات المراجعة في مكان واحد، دوسة واحدة لكل حاجة.');
        wrap.appendChild(note);

        var docs = Array.prototype.slice.call(D.querySelectorAll('.doc-link[href]'));
        var list = el('div', 'exam-list');
        docs.forEach(function (link) {
            var title = (link.querySelector('.doc-title') || {}).textContent || '';
            var row = el('a', 'exam-row');
            row.href = link.getAttribute('href');
            row.target = '_blank';
            row.rel = 'noopener';
            row.appendChild(el('span', 'exam-badge', 'PDF'));
            row.appendChild(el('span', 'exam-title', title));
            row.appendChild(el('span', 'exam-go', 'افتح'));
            list.appendChild(row);
        });
        wrap.appendChild(el('h3', 'exam-h3', 'الأوراق والملازم'));
        wrap.appendChild(list);

        var reviewCards = Array.prototype.slice.call(D.querySelectorAll('#s-review .card'));
        if (reviewCards.length) {
            wrap.appendChild(el('h3', 'exam-h3', 'فيديوهات المراجعة'));
            var rlist = el('div', 'exam-list');
            reviewCards.forEach(function (card) {
                var btn = el('button', 'exam-row');
                btn.type = 'button';
                btn.appendChild(el('span', 'exam-badge is-video', 'فيديو'));
                btn.appendChild(el('span', 'exam-title', card.getAttribute('data-key')));
                btn.appendChild(el('span', 'exam-go', 'شغّل'));
                btn.addEventListener('click', function () {
                    closeModal();
                    card.scrollIntoView({ block: 'center', behavior: 'smooth' });
                    var launch = card.querySelector('.launch');
                    if (launch) launch.click();
                });
                rlist.appendChild(btn);
            });
            wrap.appendChild(rlist);
        }
        body.appendChild(wrap);
    }

    /* -------------------------------------------------------------- accents */

    var accents = ['green', 'blue', 'plum'];
    var accentNames = { green: 'اللون', blue: 'اللون', plum: 'اللون' };

    function applyAccent() {
        D.documentElement.setAttribute('data-accent', S.accent);
        var btn = D.querySelector('.accent-btn .qi-label');
        if (btn) btn.textContent = 'اللون: ' + ({ green: 'أخضر', blue: 'أزرق', plum: 'بنفسجي' })[S.accent];
    }

    /* ----------------------------------------------------------- achievement */

    function achievementBody(body) {
        var canvas = D.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1080;
        canvas.className = 'achievement-canvas';
        body.appendChild(canvas);
        var vids = cards.filter(function (c) { return c.querySelector('.player[data-src]'); });
        var done = vids.filter(function (c) { return S.done[c.getAttribute('data-key')]; }).length;
        var pct = vids.length ? Math.round((done / vids.length) * 100) : 0;
        var ctx = canvas.getContext('2d');
        var grad = ctx.createLinearGradient(0, 0, 1080, 1080);
        grad.addColorStop(0, '#22371f');
        grad.addColorStop(1, '#3d5a2d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1080);
        ctx.fillStyle = 'rgba(211, 232, 122, 0.14)';
        ctx.beginPath();
        ctx.arc(900, 200, 320, 0, Math.PI * 2);
        ctx.fill();
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#d3e87a';
        ctx.font = 'bold 44px sans-serif';
        ctx.fillText('مكتبة الكورس', 540, 250);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 190px sans-serif';
        ctx.fillText(pct + '%', 540, 520);
        ctx.font = 'bold 52px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText('خلصت ' + done + ' من ' + vids.length + ' محاضرة', 540, 620);
        ctx.font = '40px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillText(weekMinutes() + ' دقيقة مذاكرة الأسبوع ده', 540, 700);
        ctx.fillStyle = 'rgba(211,232,122,0.9)';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('كمّل، إنت قربت', 540, 900);

        var row = el('div', 'ach-actions');
        var dl = el('button', 'next-go', 'نزّل الصورة');
        dl.type = 'button';
        dl.addEventListener('click', function () {
            var link = D.createElement('a');
            link.download = 'achievement.png';
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
        row.appendChild(dl);
        if (navigator.canShare) {
            var share = el('button', 'next-no', 'شارك');
            share.type = 'button';
            share.addEventListener('click', function () {
                canvas.toBlob(function (blob) {
                    if (!blob) return;
                    var file = new File([blob], 'achievement.png', { type: 'image/png' });
                    if (navigator.canShare({ files: [file] })) {
                        navigator.share({ files: [file], title: 'تقدمي في الكورس' }).catch(function () {});
                    } else {
                        toast('المشاركة مش متاحة هنا، نزّل الصورة');
                    }
                }, 'image/png');
            });
            row.appendChild(share);
        }
        body.appendChild(row);
    }

    /* --------------------------------------------------------------- buttons */

    function buildButtons() {
        if (!quickRow) return;

        var statsBtn = el('button', 'quick-btn');
        statsBtn.type = 'button';
        statsBtn.innerHTML = '<span aria-hidden="true">◷</span><span class="qi-label">إحصائياتي</span>';
        statsBtn.addEventListener('click', function () { openModal('إحصائياتي', statsBody); });
        quickRow.appendChild(statsBtn);

        var examBtn = el('button', 'quick-btn');
        examBtn.type = 'button';
        examBtn.innerHTML = '<span aria-hidden="true">✎</span><span class="qi-label">قبل الامتحان</span>';
        examBtn.addEventListener('click', function () { openModal('قبل الامتحان', examBody); });
        quickRow.appendChild(examBtn);

        var achBtn = el('button', 'quick-btn');
        achBtn.type = 'button';
        achBtn.innerHTML = '<span aria-hidden="true">★</span><span class="qi-label">كارت إنجازي</span>';
        achBtn.addEventListener('click', function () { openModal('كارت الإنجاز', achievementBody); });
        quickRow.appendChild(achBtn);

        var accentBtn = el('button', 'quick-btn accent-btn');
        accentBtn.type = 'button';
        accentBtn.innerHTML = '<span class="qi-dot" aria-hidden="true"></span><span class="qi-label">اللون</span>';
        accentBtn.addEventListener('click', function () {
            var i = accents.indexOf(S.accent);
            S.accent = accents[(i + 1) % accents.length];
            save(true);
            applyAccent();
        });
        quickRow.appendChild(accentBtn);
    }

    buildButtons();
    applyAccent();

    if (location.hash === '#exam') {
        setTimeout(function () { openModal('قبل الامتحان', examBody); }, 60);
    }
})();
