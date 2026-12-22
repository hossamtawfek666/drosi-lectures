/* ==========================================================================
   Study features: resume, progress, speed, favourites, notes, dark mode.
   Plain JS, no libraries, nothing loaded from the network.
   ========================================================================== */
(function () {
    'use strict';

    var D = document;
    var KEY = 'drosi.v1';

    function readStore() {
        try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
    }

    var S = readStore();
    S.pos = S.pos || {};
    S.dur = S.dur || {};
    S.done = S.done || {};
    S.fav = S.fav || {};
    S.time = S.time || {};
    S.notes = S.notes || {};
    if (typeof S.speed !== 'number') S.speed = 1;
    if (!S.theme) S.theme = 'light';

    var saveTimer = 0;
    function save(now) {
        clearTimeout(saveTimer);
        var write = function () {
            try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
        };
        if (now) write(); else saveTimer = setTimeout(write, 250);
    }

    function el(tag, cls, text) {
        var node = D.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        return node;
    }

    function fmtTime(seconds) {
        seconds = Math.max(0, Math.round(seconds || 0));
        var h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
        if (h) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        return m + ':' + String(s).padStart(2, '0');
    }

    function today() {
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    var cards = Array.prototype.slice.call(D.querySelectorAll('.card'));
    cards.forEach(function (card) {
        card.__key = card.getAttribute('data-key') || '';
        var section = card.closest('.section');
        card.__section = section ? section.getAttribute('data-section') : '';
        card.__sectionTitle = section ? (section.querySelector('.section-title') || {}).textContent || '' : '';
        card.__hasVideo = !!card.querySelector('.player[data-src]');
    });

    function cardByKey(key) {
        for (var i = 0; i < cards.length; i++) if (cards[i].__key === key) return cards[i];
        return null;
    }

    function videosIn(sectionKey) {
        return cards.filter(function (c) {
            return c.__hasVideo && (!sectionKey || c.__section === sectionKey);
        });
    }

    function doneCount(list) {
        return list.filter(function (c) { return S.done[c.__key]; }).length;
    }

    /* ---------------------------------------------------------------- theme */

    function applyTheme() {
        D.documentElement.setAttribute('data-theme', S.theme);
        var meta = D.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', S.theme === 'dark' ? '#14180f' : '#2f4526');
        if (themeBtn) {
            themeBtn.setAttribute('aria-pressed', S.theme === 'dark' ? 'true' : 'false');
            themeBtn.querySelector('.qi-label').textContent = S.theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي';
        }
    }

    /* ------------------------------------------------------------- toolbar */

    var tools = D.querySelector('.tools');
    var themeBtn = null;
    var favBtn = null;
    var onlyFav = false;

    function buildToolbar() {
        if (!tools) return;
        var row = el('div', 'quick-row');

        favBtn = el('button', 'quick-btn');
        favBtn.type = 'button';
        favBtn.setAttribute('aria-pressed', 'false');
        favBtn.innerHTML = '<span class="qi-star" aria-hidden="true">★</span><span class="qi-label">المفضلة</span>';
        favBtn.addEventListener('click', function () {
            onlyFav = !onlyFav;
            favBtn.setAttribute('aria-pressed', onlyFav ? 'true' : 'false');
            favBtn.classList.toggle('is-on', onlyFav);
            D.body.classList.toggle('only-fav', onlyFav);
            markQuietSections();
            updateResume();
        });
        row.appendChild(favBtn);

        themeBtn = el('button', 'quick-btn');
        themeBtn.type = 'button';
        themeBtn.innerHTML = '<span class="qi-moon" aria-hidden="true"></span><span class="qi-label">الوضع الليلي</span>';
        themeBtn.addEventListener('click', function () {
            S.theme = S.theme === 'dark' ? 'light' : 'dark';
            save(true);
            applyTheme();
        });
        row.appendChild(themeBtn);

        var after = tools.querySelector('.count');
        if (after && after.parentNode) after.parentNode.insertBefore(row, after.nextSibling);
        else tools.appendChild(row);
        applyTheme();
    }

    function markQuietSections() {
        Array.prototype.forEach.call(D.querySelectorAll('.section'), function (section) {
            var any = Array.prototype.some.call(section.querySelectorAll('.card'), function (card) {
                return card.classList.contains('is-fav');
            });
            section.classList.toggle('is-quiet', !any);
        });
    }

    /* -------------------------------------------------------------- resume */

    var resumeBox = D.getElementById('resume');

    function lastWatched() {
        var key = S.last;
        var card = key ? cardByKey(key) : null;
        if (!card || !card.__hasVideo) return null;
        var at = S.pos[key] || 0;
        var dur = S.dur[key] || 0;
        if (at < 15) return null;
        if (dur && at > dur - 12) return null; // finished it; nothing to resume
        return { card: card, at: at, dur: dur };
    }

    function updateResume() {
        if (!resumeBox) return;
        var last = lastWatched();
        if (!last || onlyFav) {
            resumeBox.hidden = true;
            resumeBox.innerHTML = '';
            return;
        }
        var pct = last.dur ? Math.min(100, Math.round((last.at / last.dur) * 100)) : 0;
        resumeBox.hidden = false;
        resumeBox.innerHTML =
            '<div class="resume-inner">' +
            '<div class="resume-text">' +
            '<p class="resume-eyebrow">كمّل من حيث ما وقفت</p>' +
            '<p class="resume-title"></p>' +
            '<p class="resume-meta"><span class="resume-at"></span>' +
            (last.dur ? ' من ' + fmtTime(last.dur) : '') + '</p>' +
            '</div>' +
            '<button type="button" class="resume-go">كمّل</button>' +
            '</div>' +
            '<div class="resume-track" aria-hidden="true"><i style="width:' + pct + '%"></i></div>';
        resumeBox.querySelector('.resume-title').textContent = last.card.__key;
        resumeBox.querySelector('.resume-at').textContent = fmtTime(last.at);
        resumeBox.querySelector('.resume-go').addEventListener('click', function () {
            openCard(last.card, last.at, true);
        });
    }

    /* ------------------------------------------------------------ progress */

    function updateProgress() {
        var vids = videosIn('');
        var pct = vids.length ? Math.round((doneCount(vids) / vids.length) * 100) : 0;
        var stat = D.getElementById('overall-progress');
        if (stat) {
            stat.hidden = pct === 0;
            var b = stat.querySelector('b');
            if (b) b.textContent = pct + '%';
        }

        Array.prototype.forEach.call(D.querySelectorAll('.section'), function (section) {
            var key = section.getAttribute('data-section');
            var list = videosIn(key);
            if (!list.length) return;
            var done = doneCount(list);
            var pill = section.querySelector('.sec-progress');
            if (!pill) {
                pill = el('span', 'sec-progress');
                var head = section.querySelector('.section-head');
                var holder = head ? head.querySelector('.section-tools') : null;
                if (!holder && head) {
                    holder = el('div', 'section-tools');
                    head.appendChild(holder);
                }
                if (holder) holder.appendChild(pill);
            }
            pill.textContent = done + '/' + list.length;
            pill.classList.toggle('is-full', done === list.length);
        });

        cards.forEach(function (card) {
            card.classList.toggle('is-done', !!S.done[card.__key]);
            card.classList.toggle('is-fav', !!S.fav[card.__key]);
            var btn = card.querySelector('.done-toggle');
            if (btn) {
                btn.setAttribute('aria-pressed', S.done[card.__key] ? 'true' : 'false');
                btn.classList.toggle('is-on', !!S.done[card.__key]);
            }
            var star = card.querySelector('.fav-toggle');
            if (star) {
                star.setAttribute('aria-pressed', S.fav[card.__key] ? 'true' : 'false');
                star.classList.toggle('is-on', !!S.fav[card.__key]);
            }
        });
        markQuietSections();
    }

    /* ------------------------------------------------------------- study time */

    var timeStat = D.getElementById('study-time');

    function addStudy(seconds) {
        if (seconds <= 0 || seconds > 60) return;
        var day = today();
        S.time[day] = (S.time[day] || 0) + seconds;
        save();
        updateTimeStat();
    }

    function updateTimeStat() {
        if (!timeStat) return;
        var minutes = Math.round((S.time[today()] || 0) / 60);
        timeStat.hidden = minutes < 1;
        var b = timeStat.querySelector('b');
        if (b) b.textContent = minutes;
    }

    /* ----------------------------------------------------------- celebration */

    var toastTimer = 0;
    function celebrate(message) {
        var toast = D.getElementById('toast');
        if (!toast) {
            toast = el('div', 'toast');
            toast.id = 'toast';
            toast.setAttribute('role', 'status');
            D.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 4200);
    }

    /* --------------------------------------------------------------- player */

    function markDone(card, value) {
        if (value) S.done[card.__key] = 1; else delete S.done[card.__key];
        save(true);
        updateProgress();
        if (value) {
            var section = card.__section;
            var list = videosIn(section);
            if (list.length && doneCount(list) === list.length) {
                var name = card.__sectionTitle || 'القسم';
                celebrate('خلصت قسم ' + name + ' بالكامل');
            }
        }
    }

    function setSpeed(video, speed) {
        S.speed = speed;
        save();
        try { video.playbackRate = speed; } catch (e) {}
        var btn = video.__speedBtn;
        if (btn) btn.textContent = (speed === 1 ? '1' : String(speed)) + '×';
    }

    function nextCard(card, dir) {
        var list = videosIn(card.__section);
        var i = list.indexOf(card);
        var target = list[i + dir];
        if (!target) return null;
        return target;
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
            if (at != null) {
                try { video.currentTime = at; } catch (e) {}
            }
            if (play) {
                var attempt = video.play();
                if (attempt && attempt.catch) attempt.catch(function () {});
            }
        };
        if (video.readyState >= 1) start();
        else video.addEventListener('loadedmetadata', start, { once: true });
    }

    D.addEventListener('player:ready', function (event) {
        var video = event.detail.video;
        var card = event.detail.card;
        if (!video || !card) return;
        var holder = video.closest('.player');
        var bar = holder ? holder.querySelector('.player-bar') : null;
        if (!bar) return;
        var key = card.__key;

        var group = el('div', 'pgroup');

        var sub = el('div', 'player-bar is-sub');
        var subGroup = el('div', 'pgroup-sub');
        sub.appendChild(subGroup);
        var barWrap = bar.parentNode;
        if (barWrap) barWrap.appendChild(sub);

        var back = el('button', 'pbtn', '−10');
        back.type = 'button';
        back.setAttribute('aria-label', 'ارجع 10 ثواني');
        back.addEventListener('click', function () { video.currentTime = Math.max(0, video.currentTime - 10); });
        group.appendChild(back);

        var speed = el('button', 'pbtn pbtn-speed', (S.speed === 1 ? '1' : String(S.speed)) + '×');
        speed.type = 'button';
        speed.setAttribute('aria-label', 'سرعة التشغيل');
        speed.title = 'سرعة التشغيل';
        var speeds = [1, 1.25, 1.5, 2];
        speed.addEventListener('click', function () {
            var i = speeds.indexOf(S.speed);
            setSpeed(video, speeds[(i + 1) % speeds.length]);
        });
        video.__speedBtn = speed;
        group.appendChild(speed);

        var fwd = el('button', 'pbtn', '+10');
        fwd.type = 'button';
        fwd.setAttribute('aria-label', 'قدّم 10 ثواني');
        fwd.addEventListener('click', function () {
            video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
        });
        group.appendChild(fwd);

        var prev = nextCard(card, -1);
        var next = nextCard(card, 1);
        if (prev) {
            var pb = el('button', 'pbtn', 'السابق');
            pb.type = 'button';
            pb.addEventListener('click', function () { openCard(prev, 0, true); });
            subGroup.appendChild(pb);
        }
        if (next) {
            var nb = el('button', 'pbtn', 'التالي');
            nb.type = 'button';
            nb.addEventListener('click', function () { openCard(next, 0, true); });
            subGroup.appendChild(nb);
        }

        var pip = el('button', 'pbtn pbtn-icon', 'PiP');
        pip.type = 'button';
        pip.setAttribute('aria-label', 'شغّل في نافذة صغيرة');
        pip.addEventListener('click', function () {
            if (D.pictureInPictureElement) {
                D.exitPictureInPicture().catch(function () {});
            } else if (video.requestPictureInPicture) {
                video.requestPictureInPicture().catch(function () {});
            }
        });
        if (D.pictureInPictureEnabled) subGroup.appendChild(pip);

        var doneBtn = el('button', 'pbtn done-toggle', 'خلصتها');
        doneBtn.type = 'button';
        doneBtn.addEventListener('click', function () {
            markDone(card, !S.done[key]);
            if (S.done[key]) celebrate('اتسجلت ' + key + ' كواحدة خلصتها');
        });
        subGroup.appendChild(doneBtn);

        bar.insertBefore(group, bar.firstChild);

        // speed + resume position
        video.addEventListener('loadedmetadata', function () {
            try { video.playbackRate = S.speed; } catch (e) {}
            if (video.videoWidth) video.style.maxWidth = video.videoWidth + 'px';
            var at = S.pos[key] || 0;
            if (at > 15 && (!video.duration || at < video.duration - 12)) {
                try { video.currentTime = at; } catch (e) {}
                var hint = el('button', 'resume-hint');
                hint.type = 'button';
                hint.textContent = 'رجعتك لـ' + fmtTime(at) + ' · ابدأ من الأول';
                hint.addEventListener('click', function () {
                    video.currentTime = 0;
                    hint.remove();
                });
                var wrap = holder.querySelector('.player-bar.is-sub') || holder.querySelector('.player-bar');
                if (wrap) wrap.appendChild(hint);
            }
        }, { once: true });

        var lastTick = 0;
        video.addEventListener('timeupdate', function () {
            if (!video.duration) return;
            S.pos[key] = video.currentTime;
            S.dur[key] = video.duration;
            S.last = key;
            var now = Date.now();
            if (now - lastTick > 5000) {
                if (!video.paused) addStudy(5);
                lastTick = now;
                save();
                updateResume();
            }
            if (video.duration && video.currentTime / video.duration >= 0.95 && !S.done[key]) {
                markDone(card, true);
            }
        });

        video.addEventListener('play', function () {
            Array.prototype.forEach.call(D.querySelectorAll('video'), function (v) {
                if (v !== video && !v.paused) v.pause();
            });
            updateResume();
        });

        video.addEventListener('ended', function () {
            markDone(card, true);
            if (next) offerNext(card, next);
        });
    });

    function offerNext(card, next) {
        var holder = card.querySelector('.player');
        if (!holder || holder.querySelector('.next-offer')) return;
        var box = el('div', 'next-offer');
        box.innerHTML = '<span class="next-text">التالي: <b></b></span>' +
            '<button type="button" class="next-go">شغّلها الآن</button>' +
            '<button type="button" class="next-no">بلاش</button>';
        box.querySelector('b').textContent = next.__key;
        holder.appendChild(box);
        var left = 6;
        var label = box.querySelector('.next-go');
        var timer = setInterval(function () {
            left -= 1;
            label.textContent = 'شغّلها الآن (' + left + ')';
            if (left <= 0) {
                clearInterval(timer);
                openCard(next, 0, true);
            }
        }, 1000);
        box.querySelector('.next-go').addEventListener('click', function () {
            clearInterval(timer);
            box.remove();
            openCard(next, 0, true);
        });
        box.querySelector('.next-no').addEventListener('click', function () {
            clearInterval(timer);
            box.remove();
        });
    }

    /* --------------------------------------------------------- card buttons */

    cards.forEach(function (card) {
        var head = card.querySelector('.card-head');
        if (!head) return;
        var actions = el('div', 'card-actions');
        if (card.__hasVideo) {
            var star = el('button', 'icon-btn fav-toggle', '★ المفضلة');
            star.type = 'button';
            star.title = 'ضيفها للمفضلة';
            star.setAttribute('aria-label', 'ضيف ' + card.__key + ' للمفضلة');
            star.addEventListener('click', function (event) {
                event.stopPropagation();
                if (S.fav[card.__key]) delete S.fav[card.__key]; else S.fav[card.__key] = 1;
                save(true);
                updateProgress();
            });
            actions.appendChild(star);

            var check = el('button', 'icon-btn done-toggle', '✓ خلصتها');
            check.type = 'button';
            check.title = 'علّمها كواحدة خلصتها';
            check.setAttribute('aria-label', 'علّم ' + card.__key + ' كمكتملة');
            check.addEventListener('click', function (event) {
                event.stopPropagation();
                markDone(card, !S.done[card.__key]);
            });
            actions.appendChild(check);
        }
        if (actions.children.length) head.parentNode.insertBefore(actions, head.nextSibling);
    });

    /* ------------------------------------------------------------- init UI */

    buildToolbar();
    applyTheme();
    updateProgress();
    updateResume();
    updateTimeStat();

    D.addEventListener('visibilitychange', function () { if (D.hidden) save(true); });
    window.addEventListener('pagehide', function () { save(true); });
})();
