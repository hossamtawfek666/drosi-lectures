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
        });
    });

    if (input) {
        input.addEventListener('input', apply);
        input.addEventListener('search', apply);
    }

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
        holder.innerHTML = '';
        holder.appendChild(video);
    });
})();
