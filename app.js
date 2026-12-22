(function () {
    'use strict';

    var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('.section'));
    var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
    var input = document.getElementById('q');
    var count = document.getElementById('count');
    var total = cards.length;
    var activeSection = 'all';
    var restText = count ? count.textContent : '';

    function normalize(value) {
        return (value || '')
            .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ى/g, 'ي')
            .replace(/ؤ/g, 'و')
            .replace(/ئ/g, 'ي')
            .replace(/ة/g, 'ه')
            .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
            .toLowerCase()
            .trim();
    }

    function apply() {
        var tokens = normalize(input.value).split(/\s+/).filter(Boolean);
        var shown = 0;

        cards.forEach(function (card) {
            var text = normalize(card.getAttribute('data-search'));
            var matches = tokens.every(function (token) { return text.indexOf(token) !== -1; });
            var section = card.closest('.section');
            var inSection = activeSection === 'all' || (section && section.getAttribute('data-section') === activeSection);
            var visible = matches && inSection;
            card.hidden = !visible;
            if (visible) shown += 1;
        });

        sections.forEach(function (section) {
            var any = Array.prototype.some.call(section.querySelectorAll('.card'), function (card) { return !card.hidden; });
            section.hidden = !any;
        });

        if (tokens.length || activeSection !== 'all') {
            count.textContent = 'بيبان ' + shown + ' عنصر من ' + total;
        } else {
            count.textContent = restText;
        }
    }

    chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
            activeSection = chip.getAttribute('data-section');
            chips.forEach(function (other) {
                var on = other === chip;
                other.classList.toggle('is-on', on);
                other.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            apply();
            // Jump straight to the section he picked instead of leaving him to scroll.
            var target = chip.getAttribute('data-section');
            if (target && target !== 'all') {
                var section = document.getElementById('s-' + target);
                if (section && !section.hidden) {
                    var box = section.getBoundingClientRect();
                    var offset = window.scrollY + box.top - 118;
                    window.scrollTo({ top: offset < 0 ? 0 : offset, behavior: 'smooth' });
                }
            } else if (target === 'all') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });

    if (input) {
        input.addEventListener('input', apply);
        input.addEventListener('search', apply);
    }

    // "/" or Ctrl/Cmd+K jumps to search from anywhere on the page.
    document.addEventListener('keydown', function (event) {
        if (!input) return;
        var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
        if ((event.key === '/' && !typing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
            event.preventDefault();
            input.focus();
            input.select();
        } else if (event.key === 'Escape' && document.activeElement === input) {
            input.value = '';
            apply();
            input.blur();
        }
    });

    // A player is created only when the viewer taps play, so no video loads with the page.
    document.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('.player .launch') : null;
        if (!button) return;
        var holder = button.closest('.player');
        if (!holder) return;
        var src = holder.getAttribute('data-src');
        if (!src) return;
        event.preventDefault();
        var video = document.createElement('video');
        video.className = 'player-video';
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.src = src;
        // Never let the page stretch the video past its own pixel size: that is what
        // makes a 300p lecture look soft on a wide screen.
        video.addEventListener('loadedmetadata', function () {
            if (video.videoWidth) video.style.maxWidth = video.videoWidth + 'px';
        });
        holder.innerHTML = '';
        holder.appendChild(video);

        var bar = document.createElement('div');
        bar.className = 'player-bar';
        var zoomBtn = document.createElement('button');
        zoomBtn.type = 'button';
        zoomBtn.className = 'zoom-open';
        zoomBtn.textContent = 'تكبير';
        zoomBtn.setAttribute('aria-label', 'كبّر الفيديو');
        bar.appendChild(zoomBtn);
        holder.appendChild(bar);

        video.addEventListener('dblclick', function () { openZoom(video, holder); });

        // The study-feature layer (features.js) adds its own controls on this event.
        holder.dispatchEvent(new CustomEvent('player:ready', {
            bubbles: true,
            detail: { video: video, card: holder.closest('.card') }
        }));
    });

    // Enlarge one video over the page, with its own zoom controls and fullscreen.
    var zoom = null, zoomVideo = null, zoomHome = null, zoomLevel = 1, lastFocus = null;

    function buildZoom() {
        zoom = document.createElement('div');
        zoom.className = 'zoom';
        zoom.setAttribute('role', 'dialog');
        zoom.setAttribute('aria-modal', 'true');
        zoom.setAttribute('aria-label', 'الفيديو مكبّر');
        zoom.hidden = true;
        zoom.innerHTML = '<div class="zoom-bar">' +
            '<button type="button" data-act="in" aria-label="كبّر أكثر">+</button>' +
            '<span class="zoom-level" aria-live="polite">1.0×</span>' +
            '<button type="button" data-act="out" aria-label="صغّر">−</button>' +
            '<button type="button" data-act="reset">الحجم الأصلي</button>' +
            '<button type="button" data-act="fs">ملء الشاشة</button>' +
            '<button type="button" data-act="close" class="zoom-close">إغلاق</button>' +
            '</div><div class="zoom-stage"></div>';
        document.body.appendChild(zoom);

        var stage = zoom.querySelector('.zoom-stage');
        stage.addEventListener('touchstart', onTouchStart, { passive: false });
        stage.addEventListener('touchmove', onTouchMove, { passive: false });
        stage.addEventListener('touchend', onTouchEnd);
        stage.addEventListener('touchcancel', onTouchEnd);

        zoom.addEventListener('click', function (event) {
            var act = event.target.closest ? event.target.closest('[data-act]') : null;
            if (!act) return;
            var kind = act.getAttribute('data-act');
            if (kind === 'in') setZoom(zoomLevel + 0.5);
            else if (kind === 'out') setZoom(zoomLevel - 0.5);
            else if (kind === 'reset') setZoom(1);
            else if (kind === 'close') closeZoom();
            else if (kind === 'fs') goFullscreen();
        });
        document.addEventListener('keydown', function (event) {
            if (zoom.hidden) return;
            if (event.key === 'Escape') closeZoom();
        });
    }

    function setZoom(level, smooth) {
        var step = smooth ? 20 : 2;
        zoomLevel = Math.min(4, Math.max(1, Math.round(level * step) / step));
        if (zoomVideo) zoomVideo.style.width = (zoomLevel * 100) + '%';
        var label = zoom.querySelector('.zoom-level');
        if (label) label.textContent = zoomLevel.toFixed(1) + '×';
    }

    var pinch = { active: false, dist: 0, level: 1, cx: 0, cy: 0, ratio: 0, drag: null };

    function touchDistance(touches) {
        var dx = touches[0].clientX - touches[1].clientX;
        var dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy) || 1;
    }

    function touchCentre(touches) {
        return {
            x: (touches[0].clientX + touches[1].clientX) / 2,
            y: (touches[0].clientY + touches[1].clientY) / 2
        };
    }

    function onTouchStart(event) {
        var stage = event.currentTarget;
        if (event.touches.length === 2) {
            var box = stage.getBoundingClientRect();
            var centre = touchCentre(event.touches);
            pinch.active = true;
            pinch.dist = touchDistance(event.touches);
            pinch.level = zoomLevel;
            pinch.cx = centre.x - box.left;
            pinch.cy = centre.y - box.top;
            pinch.ratio = stage.scrollWidth ? (stage.scrollLeft + pinch.cx) / stage.scrollWidth : 0;
            pinch.drag = null;
            event.preventDefault();
        } else if (event.touches.length === 1) {
            pinch.active = false;
            pinch.drag = {
                x: event.touches[0].clientX, y: event.touches[0].clientY,
                left: stage.scrollLeft, top: stage.scrollTop
            };
        }
    }

    function onTouchMove(event) {
        var stage = event.currentTarget;
        if (event.touches.length === 2 && pinch.active) {
            event.preventDefault();
            setZoom(pinch.level * (touchDistance(event.touches) / pinch.dist), true);
            var ratio = pinch.ratio, cx = pinch.cx;
            requestAnimationFrame(function () {
                if (!zoom || zoom.hidden) return;
                stage.scrollLeft = ratio * stage.scrollWidth - cx;
            });
        } else if (event.touches.length === 1 && pinch.drag) {
            event.preventDefault();
            stage.scrollLeft = pinch.drag.left - (event.touches[0].clientX - pinch.drag.x);
            stage.scrollTop = pinch.drag.top - (event.touches[0].clientY - pinch.drag.y);
        }
    }

    function onTouchEnd(event) {
        var stage = event.currentTarget;
        if (event.touches.length < 2) pinch.active = false;
        if (!event.touches.length) {
            pinch.drag = null;
        } else if (event.touches.length === 1) {
            pinch.drag = {
                x: event.touches[0].clientX, y: event.touches[0].clientY,
                left: stage.scrollLeft, top: stage.scrollTop
            };
        }
    }

    function goFullscreen() {
        var target = zoom;
        if (!target) return;
        if (target.requestFullscreen) {
            target.requestFullscreen().catch(function () {});
        } else if (zoomVideo && zoomVideo.webkitEnterFullscreen) {
            zoomVideo.webkitEnterFullscreen();
        } else if (target.webkitRequestFullscreen) {
            target.webkitRequestFullscreen();
        }
    }

    function openZoom(video, holder) {
        if (!zoom) buildZoom();
        zoomVideo = video;
        zoomHome = holder;
        lastFocus = document.activeElement;
        var stage = zoom.querySelector('.zoom-stage');
        var resumeAt = video.currentTime;
        var wasPlaying = !video.paused && !video.ended;
        stage.appendChild(video);
        video.style.maxWidth = 'none';
        video.style.width = '100%';
        if (resumeAt > 0) {
            try { video.currentTime = resumeAt; } catch (error) {}
        }
        if (wasPlaying) {
            var attempt = video.play();
            if (attempt && attempt.catch) attempt.catch(function () {});
        }
        setZoom(1);
        zoom.hidden = false;
        document.body.classList.add('is-zoomed');
        var close = zoom.querySelector('.zoom-close');
        if (close) close.focus();
    }

    function closeZoom() {
        if (!zoom || zoom.hidden) return;
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(function () {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        }
        if (zoomVideo && zoomHome) {
            zoomVideo.style.width = '';
            zoomVideo.style.maxWidth = zoomVideo.videoWidth ? zoomVideo.videoWidth + 'px' : '';
            zoomHome.insertBefore(zoomVideo, zoomHome.firstChild);
        }
        zoom.hidden = true;
        document.body.classList.remove('is-zoomed');
        if (lastFocus && lastFocus.focus) lastFocus.focus();
        zoomVideo = null;
        zoomHome = null;
    }

    document.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('.player .zoom-open') : null;
        if (!button) return;
        var holder = button.closest('.player');
        var video = holder ? holder.querySelector('video') : null;
        if (!video) return;
        event.preventDefault();
        openZoom(video, holder);
    });
})();
