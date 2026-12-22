/* ==========================================================================
   Third layer: study timer (pomodoro), play a whole section, week chart.
   ========================================================================== */
(function () {
    'use strict';

    var D = document;
    var KEY = 'drosi.v1';

    function readStore() {
        try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    var S = readStore();
    S.time = S.time || {};
    function save(now) {
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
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
        toast.__t = setTimeout(function () { box.classList.remove('is-on'); }, 3400);
    }

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    function dayKey(offset) {
        var d = new Date();
        d.setDate(d.getDate() - (offset || 0));
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    /* ------------------------------------------------------------ pomodoro */

    var timer = { left: 25 * 60, run: false, id: 0 };
    var timerBox = null;
    var timerLabel = null;

    function renderTimer() {
        if (!timerLabel) return;
        timerLabel.textContent = pad(Math.floor(timer.left / 60)) + ':' + pad(timer.left % 60);
        if (timerBox) timerBox.classList.toggle('is-run', timer.run);
    }

    function tick() {
        timer.left -= 1;
        if (timer.left <= 0) {
            stopTimer();
            timer.left = 25 * 60;
            var today = dayKey(0);
            S.time[today] = (S.time[today] || 0) + 25 * 60;
            save(true);
            toast('خلصت 25 دقيقة مذاكرة · خد بريك 5 دقايق');
        }
        renderTimer();
    }

    function startTimer() {
        if (timer.run) return;
        timer.run = true;
        timer.id = setInterval(tick, 1000);
        renderTimer();
    }

    function stopTimer() {
        timer.run = false;
        clearInterval(timer.id);
        renderTimer();
    }

    function buildTimer() {
        timerBox = el('div', 'pomo');
        timerBox.innerHTML =
            '<div class="pomo-row">' +
            '<span class="pomo-label">مؤقت مذاكرة</span>' +
            '<b class="pomo-time">25:00</b>' +
            '</div>' +
            '<div class="pomo-row">' +
            '<button type="button" class="pomo-btn" data-act="start">ابدأ</button>' +
            '<button type="button" class="pomo-btn" data-act="stop">وقف</button>' +
            '<button type="button" class="pomo-btn" data-act="reset">من الأول</button>' +
            '</div>';
        D.body.appendChild(timerBox);
        timerLabel = timerBox.querySelector('.pomo-time');
        timerBox.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-act]');
            if (!btn) return;
            var act = btn.getAttribute('data-act');
            if (act === 'start') startTimer();
            else if (act === 'stop') stopTimer();
            else { stopTimer(); timer.left = 25 * 60; renderTimer(); }
        });
        renderTimer();
    }

    /* ------------------------------------------------------- section queue */

    var queueSection = null;

    function videosIn(sectionKey) {
        var section = D.getElementById('s-' + sectionKey);
        if (!section) return [];
        return Array.prototype.slice.call(section.querySelectorAll('.card'))
            .filter(function (card) { return !!card.querySelector('.player[data-src]'); });
    }

    function openCard(card, at, play) {
        var holder = card.querySelector('.player');
        if (!holder) return;
        var launch = holder.querySelector('.launch');
        if (launch) launch.click();
        var video = holder.querySelector('video');
        if (!video) return;
        card.scrollIntoView({ block: 'center', behavior: 'smooth' });
        var start = function () {
            if (at != null) { try { video.currentTime = at; } catch (e) {} }
            if (play) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
        };
        if (video.readyState >= 1) start();
        else video.addEventListener('loadedmetadata', start, { once: true });
    }

    D.addEventListener('player:ready', function (event) {
        var video = event.detail.video;
        var card = event.detail.card;
        if (!video || !card) return;

        // The timer follows the video: it counts only while something is playing.
        video.addEventListener('play', function () {
            if (!timerBox) buildTimer();
            timerBox.classList.add('is-on');
            startTimer();
        });
        video.addEventListener('pause', function () { stopTimer(); });
        video.addEventListener('ended', function () { stopTimer(); });
        video.addEventListener('ended', function () {
            var section = card.closest('.section');
            if (!section || queueSection !== section.getAttribute('data-section')) return;
            var list = videosIn(queueSection);
            var next = list[list.indexOf(card) + 1];
            if (next) openCard(next, 0, true);
            else { queueSection = null; toast('خلصت القسم كله'); }
        });
    });

    Array.prototype.forEach.call(D.querySelectorAll('.section'), function (section) {
        var head = section.querySelector('.section-head');
        if (!head) return;
        var key = section.getAttribute('data-section');
        if (!videosIn(key).length) return;
        var tools = head.querySelector('.section-tools');
        if (!tools) { tools = el('div', 'section-tools'); head.appendChild(tools); }
        var btn = el('button', 'share-btn play-all', 'شغّل القسم');
        btn.type = 'button';
        btn.addEventListener('click', function () {
            var list = videosIn(key);
            if (!list.length) return;
            queueSection = key;
            toast('هيشتغل ' + list.length + ' فيديو ورا بعض');
            openCard(list[0], 0, true);
        });
        tools.insertBefore(btn, tools.firstChild);
    });

    /* --------------------------------------------------------- week chart */

    function weekChart() {
        var wrap = el('div', 'week-chart');
        var days = ['السبت', 'الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة'];
        var values = [];
        for (var i = 6; i >= 0; i--) values.push(Math.round((S.time[dayKey(i)] || 0) / 60));
        var max = Math.max.apply(null, values.concat([10]));
        var names = [];
        for (var j = 6; j >= 0; j--) {
            var d = new Date();
            d.setDate(d.getDate() - j);
            names.push(days[d.getDay()]);
        }
        values.forEach(function (v, i) {
            var col = el('div', 'week-col');
            var bar = el('div', 'week-bar');
            bar.style.height = Math.max(4, Math.round((v / max) * 76)) + 'px';
            if (v === 0) bar.classList.add('is-empty');
            var num = el('span', 'week-num', v ? String(v) : '');
            var name = el('span', 'week-day', names[i]);
            col.appendChild(num);
            col.appendChild(bar);
            col.appendChild(name);
            wrap.appendChild(col);
        });
        return wrap;
    }

    D.addEventListener('click', function (event) {
        var btn = event.target.closest ? event.target.closest('.quick-btn') : null;
        if (!btn || btn.textContent.indexOf('إحصائياتي') === -1) return;
        setTimeout(function () {
            var body = D.querySelector('.modal-body');
            if (!body || body.querySelector('.week-chart')) return;
            body.insertBefore(weekChart(), body.firstChild);
        }, 30);
    });

    /* ------------------------------------------------------------ buttons */

    var row = D.querySelector('.quick-row');
    if (row) {
        var btn = el('button', 'quick-btn pomo-open');
        btn.type = 'button';
        btn.innerHTML = '<span aria-hidden="true">⏱</span><span class="qi-label">مؤقت مذاكرة</span>';
        btn.addEventListener('click', function () {
            if (!timerBox) buildTimer();
            timerBox.classList.toggle('is-on');
        });
        row.appendChild(btn);
    }
})();
