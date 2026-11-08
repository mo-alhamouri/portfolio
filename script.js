// Smooth scroll for navigation links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Header background on scroll
const header = document.querySelector('.header');

window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
        header.style.background = 'rgba(10, 10, 10, 0.95)';
        header.style.borderColor = 'rgba(255, 255, 255, 0.1)';
    } else {
        header.style.background = 'rgba(10, 10, 10, 0.8)';
        header.style.borderColor = 'rgba(255, 255, 255, 0.05)';
    }
});

// Reveal on scroll: content is visible by default; the animation is an enhancement on top.
// Only sections that start below the fold are prepared for the animation, and any
// situation where the animation might not run (no IntersectionObserver, reduced motion,
// automated browsers, printing, jumping to an anchor) leaves everything visible.
(function () {
    const sections = [...document.querySelectorAll('.section')];
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window) || reduce || navigator.webdriver) return;

    const show = el => el.classList.remove('pre-reveal');
    const showAll = () => sections.forEach(show);
    const pending = sections.filter(el => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    // A page opened at an anchor (e.g. #work) shows everything straight away
    if (location.hash) return;
    pending.forEach(el => el.classList.add('pre-reveal'));

    const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    pending.forEach(el => io.observe(el));

    // Safety nets: reveal everything when jumping to a section, printing, or if the
    // page has been scrolled but the observer hasn't fired (e.g. throttled background tab)
    addEventListener('hashchange', showAll);
    document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) showAll(); });
    addEventListener('beforeprint', showAll);
    addEventListener('scroll', () => {
        pending.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) show(el); });
    }, { passive: true });
})();

// Hero v2: highlight pills orbit the portrait and the glow follows the cursor.
// Transform-only animation, so nothing here moves the layout.
(function () {
    const port = document.querySelector('.hv-port');
    if (!port) return;
    const hero = document.querySelector('.hero-v2'), aura = document.querySelector('.hv-aura');
    const pills = [...port.querySelectorAll('.hv-pill')];
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let a = 0, ax = null, ay = null, tx = null, ty = null, visible = true;
    const place = () => {
        const w = port.clientWidth, narrow = innerWidth < 600, R = w * (narrow ? .44 : .56), RY = w * (narrow ? .55 : .52);
        pills.forEach((p, k) => {
            const ang = a + k * Math.PI * 2 / pills.length;
            p.style.transform = `translate(-50%, -50%) translate(${(Math.cos(ang) * R).toFixed(1)}px, ${(Math.sin(ang) * RY).toFixed(1)}px)`;
        });
    };
    place();
    if (reduce) return;
    hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top;
        if (ax === null) { ax = tx; ay = ty; }
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(hero);
    (function frame() {
        if (visible) {
            a += .0025; place();
            if (tx !== null) { ax += (tx - ax) * .06; ay += (ty - ay) * .06; aura.style.transform = `translate(${ax - aura.offsetWidth / 2}px, ${ay - aura.offsetHeight / 2}px)`; }
        }
        requestAnimationFrame(frame);
    })();
})();

// Industry filter: highlights matching clients, dims the rest (grid stays stable)
(function () {
    const grid = document.getElementById('clientGrid');
    if (!grid) return;
    const chips = document.querySelectorAll('.clients .industry-chip');
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            const f = chip.dataset.filter;
            chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
            grid.classList.toggle('is-filtered', f !== 'all');
            grid.querySelectorAll('.client-card').forEach(card => {
                card.classList.toggle('is-match', card.dataset.industry === f);
            });
        });
    });
})();

// Project filter: hides non-matching cards; featured cards join the main grid when filtering
(function () {
    const chips = document.querySelectorAll('#work .industry-chip');
    const cards = document.querySelectorAll('#featuredGrid .pcard, #projectGrid .pcard');
    const featuredGrid = document.getElementById('featuredGrid');
    if (!featuredGrid) return;
    const empty = document.getElementById('emptyNote');
    chips.forEach(chip => chip.addEventListener('click', () => {
        const f = chip.dataset.filter;
        chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
        let shown = 0;
        cards.forEach(card => {
            const match = f === 'all' || card.dataset.cat.split(' ').includes(f);
            card.hidden = !match;
            if (match) shown++;
        });
        featuredGrid.hidden = ![...featuredGrid.children].some(c => !c.hidden);
        empty.hidden = shown > 0;
    }));
})();

// Show all testimonials
(function () {
    const btn = document.getElementById('showMore');
    if (!btn) return;
    btn.addEventListener('click', () => {
        document.querySelectorAll('#quoteGrid .quote.is-hidden').forEach(q => q.classList.remove('is-hidden'));
        btn.setAttribute('aria-expanded', 'true');
        btn.parentElement.hidden = true;
    });
})();

// Contact form: human check (time on page, real interaction, honeypot), then send to Formspree without leaving the page
(function () {
    const form = document.getElementById('contactForm');
    if (!form) return;
    const status = document.getElementById('formStatus');
    const btn = document.getElementById('submitBtn');
    const box = document.getElementById('hcBox');
    const wrap = document.getElementById('humanCheck');
    const hp = form.querySelector('.hp-field');
    const loadedAt = Date.now();
    let interacted = false, verified = false;
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => form.addEventListener(ev, () => { interacted = true; }, { passive: true }));
    function setStatus(msg, type) {
        status.textContent = msg;
        status.className = 'form-status' + (type ? ' is-' + type : '');
    }
    function setState(state) {
        wrap.classList.remove('is-checking', 'is-verified', 'is-error');
        if (state) wrap.classList.add('is-' + state);
        verified = state === 'verified';
        box.setAttribute('aria-checked', verified ? 'true' : 'false');
        box.querySelector('.hc-text').textContent = state === 'checking' ? 'Verifying…' : verified ? 'Verified' : "I'm human";
    }
    box.addEventListener('click', () => {
        if (verified || wrap.classList.contains('is-checking')) return;
        interacted = true;
        setState('checking');
        const wait = Math.max(900, 2500 - (Date.now() - loadedAt));
        setTimeout(() => {
            if (hp && hp.value) { setState('error'); return; }
            setState('verified');
            if (status.classList.contains('is-error')) setStatus('');
        }, wait);
    });
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!verified || !interacted || (hp && hp.value)) {
            setStatus("Please tick “I'm human” before sending.", 'error');
            wrap.classList.add('is-error'); box.focus();
            return;
        }
        btn.disabled = true; btn.textContent = 'Sending…';
        setStatus('');
        try {
            const data = new FormData(form);
            const res = await fetch(form.action, { method: 'POST', body: data, headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                form.reset(); setState(null);
                setStatus("Thanks! Your message has been sent. I'll get back to you soon.", 'success');
            } else {
                const body = await res.json().catch(() => ({}));
                const msg = body.errors ? body.errors.map(x => x.message).join(', ') : 'Something went wrong.';
                setStatus(msg + ' Please try again, or reach me on LinkedIn.', 'error');
            }
        } catch (err) {
            setStatus('Network error. Please try again, or reach me on LinkedIn.', 'error');
        } finally {
            btn.disabled = false; btn.textContent = 'Send Message';
        }
    });
})();

console.log('Portfolio loaded — Mo Alhamouri | Bold & Experimental');
