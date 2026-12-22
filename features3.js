/* ==========================================================================
   Reader: a lecture's PDF beside its video, with pinch/drag zoom on the page.
   Page images are only requested when the reader opens, so the index stays light.
   ========================================================================== */
(function () {
    'use strict';

    var D = document;
    var reader = null;
    var video = null;
    var videoHome = null;
    var wasPlaying = false;

    function el(tag, cls, text) {
        var node = D.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        return node;
    }

    function pagesFor(stem) {
        return 'assets/pages/' + stem + '/p-';
    }

    function pad(n) {
        return (n < 10 ? '0' : '') + n;
    }

    /* ------------------------------------------------------------- building */

    function build() {
        reader = el('div', 'reader');
        reader.setAttribute('role', 'dialog');
        reader.setAttribute('aria-modal', 'true');
        reader.setAttribute('aria-label', 'المحاضرة والملزمة');
        reader.hidden = true;
        reader.innerHTML =
            '<div class="reader-head">' +
            '<div class="reader-titles"><p class="reader-eyebrow">المحاضرة والملزمة</p>' +
            '<h2 class="reader-title"></h2></div>' +
            '<div class="reader-actions">' +
            '<button type="button" class="rbtn" data-act="zin" aria-label="كبّر الصفحة">+</button>' +
            '<button type="button" class="rbtn" data-act="zout" aria-label="صغّر الصفحة">−</button>' +
            '<button type="button" class="rbtn" data-act="zreset">الحجم الأصلي</button>' +
            '<button type="button" class="rbtn reader-close" data-act="close">اقفل</button>' +
            '</div></div>' +
            '<div class="reader-docs"></div>' +
            '<div class="reader-split">' +
            '<div class="reader-video"></div>' +
            '<div class="reader-doc">' +
            '<div class="doc-stage"><img class="doc-page" alt=""></div>' +
            '<div class="doc-bar">' +
            '<button type="button" class="rbtn" data-act="prev">السابق</button>' +
            '<span class="doc-count" aria-live="polite">1 / 1</span>' +
            '<button type="button" class="rbtn" data-act="next">التالي</button>' +
            '</div></div></div>';
        D.body.appendChild(reader);

        reader.addEventListener('click', function (event) {
            var btn = event.target.closest ? event.target.closest('[data-act]') : null;
            if (!btn) return;
            var act = btn.getAttribute('data-act');
            if (act === 'close') close();
            else if (act === 'next') goPage(1);
            else if (act === 'prev') goPage(-1);
            else if (act === 'zin') zoomBy(0.5);
            else if (act === 'zout') zoomBy(-0.5);
            else if (act === 'zreset') setZoom(1);
        });

        var stage = reader.querySelector('.doc-stage');
        stage.addEventListener('touchstart', onStart, { passive: false });
        stage.addEventListener('touchmove', onMove, { passive: false });
        stage.addEventListener('touchend', onEnd);
        stage.addEventListener('touchcancel', onEnd);

        D.addEventListener('keydown', function (event) {
            if (!reader || reader.hidden) return;
            if (event.key === 'Escape') close();
            else if (event.key === 'ArrowLeft') goPage(1);
            else if (event.key === 'ArrowRight') goPage(-1);
        });
    }

    /* --------------------------------------------------------------- zooming */

    var z = 1;
    var stageEl = null;
    var pinch = { on: false, dist: 0, level: 1, cx: 0, cy: 0, ratio: 0, drag: null };

    function stageNode() {
        if (!stageEl) stageEl = reader.querySelector('.doc-stage');
        return stageEl;
    }

    function setZoom(level, smooth) {
        var step = smooth ? 20 : 2;
        z = Math.min(5, Math.max(1, Math.round(level * step) / step));
        var img = reader.querySelector('.doc-page');
        if (img) img.style.width = (z * 100) + '%';
    }

    function zoomBy(delta) { setZoom(z + delta); }

    function dist(touches) {
        var dx = touches[0].clientX - touches[1].clientX;
        var dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy) || 1;
    }

    function onStart(event) {
        var stage = event.currentTarget;
        if (event.touches.length === 2) {
            var box = stage.getBoundingClientRect();
            var cx = (event.touches[0].clientX + event.touches[1].clientX) / 2 - box.left;
            pinch.on = true;
            pinch.dist = dist(event.touches);
            pinch.level = z;
            pinch.cx = cx;
            pinch.ratio = stage.scrollWidth ? (stage.scrollLeft + cx) / stage.scrollWidth : 0;
            pinch.drag = null;
            event.preventDefault();
        } else if (event.touches.length === 1) {
            pinch.on = false;
            pinch.drag = {
                x: event.touches[0].clientX, y: event.touches[0].clientY,
                left: stage.scrollLeft, top: stage.scrollTop
            };
        }
    }

    function onMove(event) {
        var stage = event.currentTarget;
        if (event.touches.length === 2 && pinch.on) {
            event.preventDefault();
            setZoom(pinch.level * (dist(event.touches) / pinch.dist), true);
            var ratio = pinch.ratio, cx = pinch.cx;
            requestAnimationFrame(function () {
                if (!reader || reader.hidden) return;
                stage.scrollLeft = ratio * stage.scrollWidth - cx;
            });
        } else if (event.touches.length === 1 && pinch.drag) {
            event.preventDefault();
            stage.scrollLeft = pinch.drag.left - (event.touches[0].clientX - pinch.drag.x);
            stage.scrollTop = pinch.drag.top - (event.touches[0].clientY - pinch.drag.y);
        }
    }

    function onEnd(event) {
        var stage = event.currentTarget;
        if (event.touches.length < 2) pinch.on = false;
        if (!event.touches.length) pinch.drag = null;
        else if (event.touches.length === 1) {
            pinch.drag = {
                x: event.touches[0].clientX, y: event.touches[0].clientY,
                left: stage.scrollLeft, top: stage.scrollTop
            };
        }
    }

    /* ---------------------------------------------------------------- pages */

    var current = { stem: '', page: 1, total: 1 };

    function showPage() {
        var img = reader.querySelector('.doc-page');
        var count = reader.querySelector('.doc-count');
        img.src = pagesFor(current.stem) + pad(current.page) + '.webp';
        img.alt = 'صفحة ' + current.page;
        count.textContent = current.page + ' / ' + current.total;
        setZoom(1);
        var stage = stageNode();
        if (stage) { stage.scrollTop = 0; stage.scrollLeft = 0; }
    }

    function goPage(delta) {
        var next = current.page + delta;
        if (next < 1 || next > current.total) return;
        current.page = next;
        showPage();
    }

    function openDoc(stem, total, title, card) {
        if (!reader) build();
        current = { stem: stem, page: 1, total: total || 1 };
        reader.querySelector('.reader-title').textContent = title || stem;

        // doc switcher for the other files on this card
        var switcher = reader.querySelector('.reader-docs');
        switcher.innerHTML = '';
        var links = card ? Array.prototype.slice.call(card.querySelectorAll('.doc-link[data-doc]')) : [];
        if (links.length > 1) {
            links.forEach(function (link) {
                var b = el('button', 'rchip', link.getAttribute('data-title'));
                b.type = 'button';
                if (link.getAttribute('data-doc') === stem) b.classList.add('is-on');
                b.addEventListener('click', function () {
                    openDoc(link.getAttribute('data-doc'), Number(link.getAttribute('data-pages')), link.getAttribute('data-title'), card);
                });
                switcher.appendChild(b);
            });
        }

        var vbox = reader.querySelector('.reader-video');
        var existing = card ? card.querySelector('video') : null;
        vbox.innerHTML = '';
        if (existing) {
            video = existing;
            videoHome = existing.parentNode;
            wasPlaying = !existing.paused;
            vbox.appendChild(existing);
            existing.style.maxWidth = '100%';
        } else {
            video = null;
            vbox.appendChild(el('div', 'reader-no-video', 'شغّل الفيديو الأول لو عايز تسمعه جنب الملزمة'));
        }

        reader.hidden = false;
        D.body.classList.add('is-reading');
        showPage();
        var close = reader.querySelector('.reader-close');
        if (close) close.focus();
    }

    function close() {
        if (!reader || reader.hidden) return;
        if (video && videoHome) {
            video.style.maxWidth = video.videoWidth ? video.videoWidth + 'px' : '';
            videoHome.insertBefore(video, videoHome.firstChild);
        }
        reader.hidden = true;
        D.body.classList.remove('is-reading');
        video = null;
        videoHome = null;
        stageEl = null;
        z = 1;
    }

    /* ---------------------------------------------------------------- wiring */

    D.addEventListener('click', function (event) {
        var link = event.target.closest ? event.target.closest('.doc-link[data-doc]') : null;
        if (!link) return;
        event.preventDefault();
        var card = link.closest('.card');
        openDoc(link.getAttribute('data-doc'), Number(link.getAttribute('data-pages')),
                link.getAttribute('data-title'), card);
    });

    /* ------------------------------------------------------- offline shell */

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('sw.js').catch(function () {});
        });
    }

    D.addEventListener('player:ready', function (event) {
        var vid = event.detail.video;
        var card = event.detail.card;
        if (!vid || !card) return;
        var first = card.querySelector('.doc-link[data-doc]');
        if (!first) return;
        var holder = vid.closest('.player');
        var bar = holder && holder.querySelector('.player-bar');
        var group = bar && bar.querySelector('.pgroup');
        if (!group) return;
        var btn = el('button', 'pbtn', 'الملزمة');
        btn.type = 'button';
        btn.title = 'افتح الملزمة جنب الفيديو';
        btn.addEventListener('click', function () {
            openDoc(first.getAttribute('data-doc'), Number(first.getAttribute('data-pages')),
                    first.getAttribute('data-title'), card);
        });
        group.appendChild(btn);
    });
})();
