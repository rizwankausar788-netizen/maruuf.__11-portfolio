/* ============================================================
   CINEMATIC PORTFOLIO — Dynamic Visual Engine & Supabase CMS
   ============================================================ */
(function () {
  'use strict';

  /* ===== Default Content (mirrors supabase-setup.sql schema) ===== */
  const DEFAULT_CONTENT = {
    name: '[His Name]',
    title: 'Video Editor',
    tagline: 'Turning moments into cinema.',
    heroVideo: 'videos/hero.mp4',
    heroPoster: 'images/hero-poster.jpg',
    marqueeItems: [
      'Cinematic Montages',
      'Vertical Reels',
      'Lyric & Type Motion',
      'Film Color Grade',
      'Beat-Sync Rhythm'
    ],
    workTitle: 'Selected Work',
    workCaption: 'Recent edits — tap any video to play with sound.',
    works: [
      {
        title: 'Cinematic Montage',
        caption: 'A fast-cut montage — posters, workshop frames and a comic-book collage, cut to the beat.',
        video: 'videos/hero.mp4',
        poster: 'images/hero-poster.jpg',
        vertical: false
      },
      {
        title: "I'm a STAR — Lyric Reel",
        caption: 'Vertical lyric edit with animated text and a starry grade, made for reels.',
        video: 'videos/star-reel.mp4',
        poster: 'images/reel-poster.jpg',
        vertical: true
      }
    ],
    servicesTitle: 'Services',
    servicesCaption: 'Edits that feel like films — paced for rhythm, retention, and unmistakable atmosphere.',
    services: [
      {
        title: 'Cinematic Montages',
        desc: 'Story-driven edits with rhythm, emotion and a cohesive film look cut cleanly to the beat.',
        tag: '16:9 / 4K'
      },
      {
        title: 'Vertical Reels',
        desc: 'Scroll-stopping 9:16 edits crafted for Instagram Reels and YouTube Shorts with crisp pacing.',
        tag: '9:16 Social'
      },
      {
        title: 'Lyric & Text Animation',
        desc: 'Expressive kinetic typography that breathes and hits alongside every snare and vocal cue.',
        tag: 'Motion FX'
      },
      {
        title: 'Grade & Transitions',
        desc: 'Custom colour grading, match cuts and seamless transitions that unify every frame together.',
        tag: 'Color & Flow'
      }
    ],
    processSteps: [
      { title: 'Cut & Rhythm', desc: 'Select strongest frames and shape pacing around musical transients.' },
      { title: 'Motion & Type', desc: 'Layer kinetic lyrics, masked transitions, and subtle camera energy.' },
      { title: 'Color Grade', desc: 'Balance skin tones and dial in a signature filmic palette.' },
      { title: 'Sound & Master', desc: 'Polish risers, impacts, and export crisp masters for every screen.' }
    ],
    contactTitle: "Let's Create Something Cinematic",
    contactCaption: 'Have a song, occasion or idea in mind? Send it over.',
    whatsapp: '',
    whatsappLabel: 'Hire Me on WhatsApp',
    whatsappMessage: '',
    instagram: '',
    instagramLabel: 'Instagram',
    contactEmail: '',
    footerText: ''
  };

  const LUT_PRESETS = {
    kodak: { label: 'Kodak 2383', contrast: '+22%', warmth: '+18' },
    amber: { label: 'Golden Hour', contrast: '+26%', warmth: '+28' },
    teal:  { label: 'Teal & Brass', contrast: '+28%', warmth: '-12' },
    noir:  { label: 'Silver Noir', contrast: '+42%', warmth: 'MONO' }
  };

  const CFG = window.PORTFOLIO_CONFIG || {};
  const BUCKET = 'portfolio-videos';
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  let current = JSON.parse(JSON.stringify(DEFAULT_CONTENT));
  let db = null;
  let sessionUser = null;
  let activeFilter = 'all';
  let lightboxIndex = 0;
  let heroWasPausedBeforeLB = false;
  let toastTimer = null;

  /* ===== Utility Helpers ===== */
  function formatTimecode(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    const totalFrames = Math.floor(clamped * 24 * 120); // 02:00 reel @ 24fps
    const ff = String(totalFrames % 24).padStart(2, '0');
    const totalSec = Math.floor(totalFrames / 24);
    const ss = String(totalSec % 60).padStart(2, '0');
    const mm = String(Math.floor(totalSec / 60) % 60).padStart(2, '0');
    return '00:' + mm + ':' + ss + ':' + ff;
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-shown');
    }, 2800);
  }

  function configReady() {
    return (
      CFG.SUPABASE_URL && CFG.SUPABASE_URL.indexOf('PASTE_') !== 0 &&
      CFG.SUPABASE_PUBLISHABLE_KEY && CFG.SUPABASE_PUBLISHABLE_KEY.indexOf('PASTE_') !== 0 &&
      CFG.ADMIN_EMAIL && CFG.ADMIN_EMAIL.indexOf('PASTE_') !== 0
    );
  }

  function isAdmin(user) {
    return (
      !!user &&
      !!user.email &&
      user.email.toLowerCase() === String(CFG.ADMIN_EMAIL || '').trim().toLowerCase()
    );
  }

  /* ===== Preloader Curtain ===== */
  function runPreloader() {
    const preloader = document.getElementById('preloader');
    const fill = document.getElementById('preloaderFill');
    const tc = document.getElementById('preloaderTc');

    if (prefersReduced || !preloader) {
      if (preloader) preloader.classList.add('is-done');
      document.body.classList.add('is-ready');
      return;
    }

    const start = performance.now();
    const duration = 680;

    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      if (fill) fill.style.width = Math.round(eased * 100) + '%';
      if (tc) tc.textContent = formatTimecode(eased * 0.2);

      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(function () {
          preloader.classList.add('is-done');
          document.body.classList.add('is-ready');
        }, 120);
      }
    }
    requestAnimationFrame(tick);
  }

  /* ===== Custom Cinema Viewfinder Cursor ===== */
  function initCursor() {
    if (!finePointer || prefersReduced) return;
    const dot = document.getElementById('cursorDot');
    const ring = document.getElementById('cursorRing');
    const label = document.getElementById('cursorLabel');
    if (!dot || !ring) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let started = false;

    window.addEventListener('pointermove', function (e) {
      mouseX = e.clientX;
      mouseY = e.clientY;
      document.documentElement.style.setProperty('--mouse-x', mouseX + 'px');
      document.documentElement.style.setProperty('--mouse-y', mouseY + 'px');
      dot.style.transform = 'translate3d(' + mouseX + 'px,' + mouseY + 'px,0)';
      if (!started) {
        ringX = mouseX;
        ringY = mouseY;
        started = true;
        document.body.classList.add('has-custom-cursor');
      }
    }, { passive: true });

    document.addEventListener('pointerleave', function () {
      document.body.classList.remove('has-custom-cursor');
      started = false;
    });

    function animate() {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ring.style.transform = 'translate3d(' + ringX.toFixed(1) + 'px,' + ringY.toFixed(1) + 'px,0)';
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);

    document.addEventListener('pointerover', function (e) {
      const target = e.target.closest('[data-cursor], a, button, input[type="range"]');
      if (!target) return;
      const mode = target.getAttribute('data-cursor');
      if (mode === 'badge') {
        const txt = target.getAttribute('data-cursor-label') || 'VIEW';
        if (label) label.textContent = txt;
        document.body.classList.add('cursor-badge');
        document.body.classList.remove('cursor-hover');
      } else {
        document.body.classList.add('cursor-hover');
        document.body.classList.remove('cursor-badge');
      }
    });

    document.addEventListener('pointerout', function (e) {
      const target = e.target.closest('[data-cursor], a, button, input[type="range"]');
      if (!target) return;
      const related = e.relatedTarget;
      if (related && target.contains(related)) return;
      document.body.classList.remove('cursor-badge', 'cursor-hover');
    });
  }

  /* ===== Magnetic Buttons ===== */
  function initMagnetics() {
    if (!finePointer || prefersReduced) return;
    document.querySelectorAll('.magnetic').forEach(function (el) {
      if (el.dataset.magBound) return;
      el.dataset.magBound = '1';
      el.addEventListener('pointermove', function (e) {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * 0.18;
        const y = (e.clientY - (r.top + r.height / 2)) * 0.22;
        el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transform = 'translate3d(0,0,0)';
      });
    });
  }

  /* ===== Card 3D Tilt & Spotlight Sheen ===== */
  function attachCardMotion(card) {
    if (!finePointer || prefersReduced) return;
    card.addEventListener('pointermove', function (e) {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--spot-x', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--spot-y', (py * 100).toFixed(1) + '%');
      const rotX = (0.5 - py) * 5;
      const rotY = (px - 0.5) * 6;
      card.style.transform = 'perspective(1100px) rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg) translateY(-4px)';
    });
    card.addEventListener('pointerleave', function () {
      card.style.transform = '';
    });
  }

  /* ===== Safe Link Builders (supports both links & numbers/usernames) ===== */
  function buildWhatsAppUrl(raw, message) {
    const val = String(raw || '').trim();
    if (!val) return '';
    let url = '';
    if (/^https?:\/\//i.test(val)) {
      url = val;
    } else if (/^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(val)) {
      url = 'https://' + val;
    } else {
      const digits = val.replace(/[^0-9]/g, '');
      if (!digits) return '';
      url = 'https://wa.me/' + digits;
    }
    const msg = String(message || '').trim();
    if (msg && url.indexOf('text=') === -1 && url.indexOf('chat.whatsapp.com') === -1) {
      url += (url.indexOf('?') === -1 ? '?' : '&') + 'text=' + encodeURIComponent(msg);
    }
    return url;
  }

  function buildInstagramUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    if (/^(www\.)?instagram\.com\//i.test(val)) return 'https://' + val;
    const handle = val.replace(/^@+/, '').trim();
    return handle ? 'https://instagram.com/' + handle : '';
  }

  function renderMarquee(items) {
    const track = document.getElementById('marqueeTrack');
    if (!track) return;
    const list = Array.isArray(items) && items.length
      ? items.map(function (s) { return String(s || '').trim(); }).filter(Boolean)
      : DEFAULT_CONTENT.marqueeItems;
    if (!list.length) return;
    track.innerHTML = '';
    for (let copy = 0; copy < 2; copy++) {
      const grp = document.createElement('div');
      grp.className = 'marquee-group';
      list.forEach(function (phrase) {
        const span = document.createElement('span');
        span.className = 'marquee-item';
        const parts = phrase.split(/\s+/);
        if (parts.length > 1) {
          const last = parts.pop();
          span.appendChild(document.createTextNode(parts.join(' ') + ' '));
          const em = document.createElement('em');
          em.textContent = last;
          span.appendChild(em);
        } else {
          span.textContent = phrase;
        }
        const sep = document.createElement('span');
        sep.className = 'marquee-sep';
        span.appendChild(sep);
        grp.appendChild(span);
      });
      track.appendChild(grp);
    }
  }

  function renderServices(services) {
    const listEl = document.getElementById('servicesList');
    if (!listEl) return;
    const items = Array.isArray(services) && services.length ? services : DEFAULT_CONTENT.services;
    listEl.innerHTML = '';
    items.forEach(function (srv, idx) {
      const row = document.createElement('article');
      row.className = 'service-row' + (idx === 0 ? ' is-active' : '');
      row.tabIndex = 0;
      row.setAttribute('data-cursor', 'hover');

      const num = document.createElement('span');
      num.className = 'service-num';
      num.textContent = String(idx + 1).padStart(2, '0');

      const h3 = document.createElement('h3');
      h3.textContent = srv.title || '';

      const p = document.createElement('p');
      p.className = 'service-desc';
      p.textContent = srv.desc || '';

      const tag = document.createElement('span');
      tag.className = 'service-tag';
      tag.textContent = srv.tag || 'Custom';

      function activate() {
        listEl.querySelectorAll('.service-row').forEach(function (r) {
          r.classList.toggle('is-active', r === row);
        });
      }
      row.addEventListener('pointerenter', activate);
      row.addEventListener('click', activate);
      row.addEventListener('focus', activate);

      row.appendChild(num);
      row.appendChild(h3);
      row.appendChild(p);
      row.appendChild(tag);
      listEl.appendChild(row);
    });
  }

  function renderProcessSteps(steps) {
    const el = document.getElementById('processSteps');
    if (!el) return;
    const list = Array.isArray(steps) && steps.length ? steps : DEFAULT_CONTENT.processSteps;
    el.innerHTML = '';
    list.forEach(function (st, idx) {
      const box = document.createElement('div');
      box.className = 'process-step';
      const strong = document.createElement('strong');
      strong.textContent = 'Phase ' + String(idx + 1).padStart(2, '0');
      const h4 = document.createElement('h4');
      h4.textContent = st.title || '';
      const p = document.createElement('p');
      p.textContent = st.desc || '';
      box.appendChild(strong);
      box.appendChild(h4);
      box.appendChild(p);
      el.appendChild(box);
    });
  }

  /* ===== Render Portfolio Content ===== */
  function render(cfg) {
    const cleanName = (cfg.name || 'Portfolio').trim();
    const displayBrand = cleanName.replace(/^\[|\]$/g, '') || 'Portfolio';
    document.title = cleanName + ' — ' + (cfg.title || 'Video Editor');

    document.getElementById('editorName').textContent = cfg.name || '';
    document.getElementById('mainTitle').textContent = cfg.title || '';
    document.getElementById('tagline').textContent = cfg.tagline || '';
    document.getElementById('workTitle').textContent = cfg.workTitle || '';
    document.getElementById('workCaption').textContent = cfg.workCaption || '';
    document.getElementById('contactTitle').textContent = cfg.contactTitle || '';
    document.getElementById('contactCaption').textContent = cfg.contactCaption || '';

    const srvHeading = document.getElementById('servicesHeading');
    const srvCaption = document.getElementById('servicesCaption');
    if (srvHeading) srvHeading.textContent = cfg.servicesTitle || 'Services';
    if (srvCaption) srvCaption.textContent = cfg.servicesCaption || '';

    const navBrand = document.getElementById('navBrandText');
    if (navBrand) navBrand.textContent = cleanName === '[His Name]' ? 'Portfolio' : displayBrand;

    const preTitle = document.getElementById('preloaderTitle');
    if (preTitle) preTitle.textContent = cleanName === '[His Name]' ? 'Screening Room' : displayBrand;

    const footerCredit = document.getElementById('footerCredit');
    if (footerCredit) {
      const year = new Date().getFullYear();
      const tail = (cfg.footerText || '').trim() || 'Cut & Graded';
      footerCredit.textContent = '© ' + year + ' ' + (cleanName === '[His Name]' ? 'Cinematic Portfolio' : displayBrand) + ' — ' + tail;
    }

    // Hero background video
    const hero = document.getElementById('heroVideo');
    if (cfg.heroVideo && hero.getAttribute('src') !== cfg.heroVideo) {
      hero.src = cfg.heroVideo;
    }
    if (cfg.heroPoster) hero.poster = cfg.heroPoster;
    if (hero.play && !document.getElementById('top').classList.contains('is-paused')) {
      hero.play().catch(function () {});
    }

    // Update Color Lab video source if custom hero exists
    const gRaw = document.getElementById('gradeVideoRaw');
    const gMaster = document.getElementById('gradeVideoMaster');
    if (cfg.heroVideo && gRaw && gRaw.getAttribute('src') !== cfg.heroVideo) {
      gRaw.src = cfg.heroVideo;
      if (gMaster) gMaster.src = cfg.heroVideo;
    }

    // Render Dynamic Sections
    renderMarquee(cfg.marqueeItems);
    renderWorks(cfg.works || []);
    renderServices(cfg.services);
    renderProcessSteps(cfg.processSteps);

    // Contact links (accepts full URLs OR numbers/usernames)
    const wa = document.getElementById('whatsappBtn');
    const ig = document.getElementById('instagramBtn');
    const em = document.getElementById('emailBtn');
    const emptyNote = document.getElementById('contactEmptyNote');

    const waHref = buildWhatsAppUrl(cfg.whatsapp, cfg.whatsappMessage);
    if (waHref) {
      wa.href = waHref;
      wa.textContent = (cfg.whatsappLabel || '').trim() || 'Hire Me on WhatsApp';
      wa.style.display = '';
    } else {
      wa.style.display = 'none';
    }

    const igHref = buildInstagramUrl(cfg.instagram);
    if (igHref) {
      ig.href = igHref;
      ig.textContent = (cfg.instagramLabel || '').trim() || 'Instagram';
      ig.style.display = '';
    } else {
      ig.style.display = 'none';
    }

    const emailVal = String(cfg.contactEmail || '').trim();
    if (em) {
      if (emailVal && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        em.href = 'mailto:' + emailVal;
        em.textContent = emailVal;
        em.style.display = '';
      } else {
        em.style.display = 'none';
      }
    }

    if (emptyNote) {
      emptyNote.hidden = !!(waHref || igHref || emailVal);
    }

    initMagnetics();
  }

  function renderWorks(works) {
    const worksEl = document.getElementById('works');
    worksEl.innerHTML = '';
    worksEl.classList.toggle('has-many', works.length > 2);

    const verticalCount = works.filter(function (w) { return !!w.vertical; }).length;
    const landscapeCount = works.length - verticalCount;
    const cAll = document.getElementById('countAll');
    const cLand = document.getElementById('countLandscape');
    const cVert = document.getElementById('countVertical');
    if (cAll) cAll.textContent = works.length;
    if (cLand) cLand.textContent = landscapeCount;
    if (cVert) cVert.textContent = verticalCount;

    if (!works.length) {
      const empty = document.createElement('div');
      empty.className = 'works-empty';
      empty.textContent = 'No edits added yet. Open Admin Login to upload your first reel.';
      worksEl.appendChild(empty);
      updateFilterIndicator();
      return;
    }

    works.forEach(function (w, idx) {
      const card = document.createElement('article');
      card.className = 'work-card reveal is-visible' + (w.vertical ? ' is-vertical' : '');
      card.dataset.format = w.vertical ? 'vertical' : 'landscape';
      card.dataset.index = String(idx);

      const media = document.createElement('div');
      media.className = 'work-media';
      media.setAttribute('data-cursor', 'badge');
      media.setAttribute('data-cursor-label', 'Watch');
      media.setAttribute('role', 'button');
      media.setAttribute('tabindex', '0');
      media.setAttribute('aria-label', 'Play ' + (w.title || 'video') + ' in theater mode');

      const video = document.createElement('video');
      video.src = w.video;
      if (w.poster) video.poster = w.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'metadata';

      const overlay = document.createElement('div');
      overlay.className = 'work-overlay';
      const topBadges = document.createElement('div');
      topBadges.className = 'work-top-badges';
      const indexBadge = document.createElement('span');
      indexBadge.className = 'work-index';
      indexBadge.textContent = String(idx + 1).padStart(2, '0');
      const ratioBadge = document.createElement('span');
      ratioBadge.className = 'work-ratio';
      ratioBadge.textContent = w.vertical ? '9:16 REEL' : '16:9 FILM';
      topBadges.appendChild(indexBadge);
      topBadges.appendChild(ratioBadge);
      overlay.appendChild(topBadges);

      const playBadge = document.createElement('button');
      playBadge.type = 'button';
      playBadge.className = 'work-play-badge';
      playBadge.setAttribute('aria-label', 'Open ' + (w.title || 'video') + ' in screening room');
      playBadge.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11-6.86a1 1 0 0 0 0-1.7l-11-6.86A1 1 0 0 0 8 5.14z"/></svg>';

      const progressBar = document.createElement('div');
      progressBar.className = 'work-progress';
      const progressFill = document.createElement('div');
      progressFill.className = 'work-progress-fill';
      progressBar.appendChild(progressFill);

      video.addEventListener('timeupdate', function () {
        if (!video.duration) return;
        progressFill.style.width = ((video.currentTime / video.duration) * 100).toFixed(1) + '%';
      });

      // Smooth hover preview
      card.addEventListener('pointerenter', function () {
        if (!finePointer) return;
        media.classList.add('is-playing');
        video.play().catch(function () {});
      });
      card.addEventListener('pointerleave', function () {
        if (!finePointer) return;
        media.classList.remove('is-playing');
        video.pause();
      });

      function openThis() {
        openLightbox(idx);
      }

      media.addEventListener('click', openThis);
      media.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openThis();
        }
      });

      media.appendChild(video);
      media.appendChild(overlay);
      media.appendChild(playBadge);
      media.appendChild(progressBar);

      const body = document.createElement('div');
      body.className = 'work-body';
      const bodyTop = document.createElement('div');
      bodyTop.className = 'work-body-top';

      const h3 = document.createElement('h3');
      h3.textContent = w.title || '';

      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.className = 'work-expand-btn';
      expandBtn.setAttribute('aria-label', 'Expand ' + (w.title || 'video'));
      expandBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>';
      expandBtn.addEventListener('click', openThis);

      bodyTop.appendChild(h3);
      bodyTop.appendChild(expandBtn);

      const p = document.createElement('p');
      p.textContent = w.caption || '';

      const meta = document.createElement('div');
      meta.className = 'work-footer-meta';
      const formatLabel = document.createElement('span');
      formatLabel.textContent = w.vertical ? 'Vertical Format · Sound On' : 'Widescreen Master · Sound On';
      const watchBtn = document.createElement('button');
      watchBtn.type = 'button';
      watchBtn.className = 'work-watch-link';
      watchBtn.textContent = 'Screen Now ↗';
      watchBtn.addEventListener('click', openThis);
      meta.appendChild(formatLabel);
      meta.appendChild(watchBtn);

      body.appendChild(bodyTop);
      body.appendChild(p);
      body.appendChild(meta);

      card.appendChild(media);
      card.appendChild(body);
      attachCardMotion(card);
      worksEl.appendChild(card);
    });

    applyFilter(activeFilter);
  }

  /* ===== Work Format Filter Tabs with Sliding Pill ===== */
  function updateFilterIndicator() {
    const activeBtn = document.querySelector('#filterTabs .filter-btn.is-active');
    const indicator = document.getElementById('filterIndicator');
    if (!activeBtn || !indicator) return;
    indicator.style.width = activeBtn.offsetWidth + 'px';
    indicator.style.transform = 'translateX(' + (activeBtn.offsetLeft - 5) + 'px)';
  }

  function applyFilter(filter) {
    activeFilter = filter;
    document.querySelectorAll('#filterTabs .filter-btn').forEach(function (btn) {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    updateFilterIndicator();

    document.querySelectorAll('#works .work-card').forEach(function (card) {
      const show = filter === 'all' || card.dataset.format === filter;
      card.classList.toggle('is-filtered-out', !show);
    });
  }

  function initFilters() {
    document.querySelectorAll('#filterTabs .filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyFilter(btn.dataset.filter || 'all');
      });
    });
    window.addEventListener('resize', updateFilterIndicator);
    requestAnimationFrame(updateFilterIndicator);
  }

  /* ===== Screening Room Lightbox ===== */
  function openLightbox(index) {
    const works = current.works || [];
    if (!works.length) return;
    lightboxIndex = (index + works.length) % works.length;
    const item = works[lightboxIndex];

    const lb = document.getElementById('lightbox');
    const stage = document.getElementById('lightboxStage');
    const video = document.getElementById('lightboxVideo');
    const title = document.getElementById('lightboxTitle');
    const caption = document.getElementById('lightboxCaption');
    const meta = document.getElementById('lightboxMeta');

    const hero = document.getElementById('heroVideo');
    if (hero && !lb.classList.contains('is-open')) {
      heroWasPausedBeforeLB = hero.paused;
      hero.pause();
    }

    stage.classList.toggle('is-vertical', !!item.vertical);
    video.src = item.video;
    if (item.poster) video.poster = item.poster;
    else video.removeAttribute('poster');
    video.muted = false;
    title.textContent = item.title || 'Untitled Edit';
    caption.textContent = item.caption || '';
    meta.textContent = 'Screening ' + String(lightboxIndex + 1).padStart(2, '0') + ' / ' + String(works.length).padStart(2, '0') + (item.vertical ? ' · 9:16' : ' · 16:9');

    lb.hidden = false;
    document.body.classList.add('modal-open');
    requestAnimationFrame(function () {
      lb.classList.add('is-open');
      video.play().catch(function () {});
    });
  }

  function closeLightbox() {
    const lb = document.getElementById('lightbox');
    const video = document.getElementById('lightboxVideo');
    if (!lb || lb.hidden) return;
    lb.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    video.pause();

    setTimeout(function () {
      lb.hidden = true;
      video.removeAttribute('src');
      video.load();
    }, 340);

    const hero = document.getElementById('heroVideo');
    if (hero && !heroWasPausedBeforeLB) {
      hero.play().catch(function () {});
    }
  }

  function initLightbox() {
    document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
    document.getElementById('lightboxPrev').addEventListener('click', function () {
      openLightbox(lightboxIndex - 1);
    });
    document.getElementById('lightboxNext').addEventListener('click', function () {
      openLightbox(lightboxIndex + 1);
    });
    document.getElementById('lightbox').addEventListener('click', function (e) {
      if (e.target.id === 'lightbox') closeLightbox();
    });
    document.addEventListener('keydown', function (e) {
      const lb = document.getElementById('lightbox');
      if (!lb || lb.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightbox(lightboxIndex - 1);
      if (e.key === 'ArrowRight') openLightbox(lightboxIndex + 1);
    });

    document.getElementById('watchShowreelBtn').addEventListener('click', function () {
      openLightbox(0);
    });
  }

  /* ===== Hero Ambient Video Controls ===== */
  function initHeroControls() {
    const heroSection = document.getElementById('top');
    const heroVideo = document.getElementById('heroVideo');
    const playToggle = document.getElementById('heroPlayToggle');
    const playLabel = document.getElementById('heroPlayLabel');
    const muteToggle = document.getElementById('heroMuteToggle');
    const muteLabel = document.getElementById('heroMuteLabel');
    const eqBars = document.getElementById('heroEqBars');

    playToggle.addEventListener('click', function () {
      if (heroVideo.paused) {
        heroVideo.play().catch(function () {});
        heroSection.classList.remove('is-paused');
        playLabel.textContent = 'Pause BG';
        playToggle.setAttribute('aria-pressed', 'false');
      } else {
        heroVideo.pause();
        heroSection.classList.add('is-paused');
        playLabel.textContent = 'Play BG';
        playToggle.setAttribute('aria-pressed', 'true');
      }
    });

    muteToggle.addEventListener('click', function () {
      heroVideo.muted = !heroVideo.muted;
      const muted = heroVideo.muted;
      muteLabel.textContent = muted ? 'Sound Off' : 'Sound On';
      muteToggle.setAttribute('aria-pressed', String(muted));
      eqBars.classList.toggle('is-muted', muted);
      if (!muted && heroVideo.paused) {
        heroVideo.play().catch(function () {});
        heroSection.classList.remove('is-paused');
        playLabel.textContent = 'Pause BG';
      }
    });
  }

  /* ===== Interactive Color Grading & LUT Lab ===== */
  function initColorLab() {
    const stage = document.getElementById('gradeStage');
    const slider = document.getElementById('gradeSlider');
    const tagLeft = document.getElementById('gradeTagLeft');
    const contrastOut = document.getElementById('lutContrast');
    const warmthOut = document.getElementById('lutWarmth');
    const splitOut = document.getElementById('lutSplit');

    const vRaw = document.getElementById('gradeVideoRaw');
    const vMaster = document.getElementById('gradeVideoMaster');
    const iRaw = document.getElementById('gradeImgRaw');
    const iMaster = document.getElementById('gradeImgMaster');
    const srcVideoBtn = document.getElementById('srcVideoBtn');
    const srcReelBtn = document.getElementById('srcReelBtn');

    if (!stage || !slider) return;

    function setSplit(val) {
      stage.style.setProperty('--split', val + '%');
      if (splitOut) splitOut.textContent = Math.round(val) + '%';
    }

    slider.addEventListener('input', function () {
      setSplit(slider.value);
    });

    document.querySelectorAll('.lut-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const key = btn.dataset.lut;
        const preset = LUT_PRESETS[key];
        if (!preset) return;
        stage.setAttribute('data-lut', key);
        if (tagLeft) tagLeft.textContent = preset.label;
        if (contrastOut) contrastOut.textContent = preset.contrast;
        if (warmthOut) warmthOut.textContent = preset.warmth;

        document.querySelectorAll('.lut-btn').forEach(function (b) {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-checked', String(active));
        });
      });
    });

    function switchSource(mode) {
      const isVideo = mode === 'video';
      srcVideoBtn.classList.toggle('is-active', isVideo);
      srcReelBtn.classList.toggle('is-active', !isVideo);
      stage.classList.toggle('is-portrait', !isVideo);

      vRaw.hidden = !isVideo;
      vMaster.hidden = !isVideo;
      iRaw.hidden = isVideo;
      iMaster.hidden = isVideo;

      if (isVideo) {
        vRaw.play().catch(function () {});
        vMaster.play().catch(function () {});
      } else {
        vRaw.pause();
        vMaster.pause();
      }
    }

    srcVideoBtn.addEventListener('click', function () { switchSource('video'); });
    srcReelBtn.addEventListener('click', function () { switchSource('reel'); });

    // Keep live video comparison layers tightly synced
    if (vRaw && vMaster) {
      setInterval(function () {
        if (vRaw.hidden || vRaw.paused) return;
        if (Math.abs(vMaster.currentTime - vRaw.currentTime) > 0.08) {
          try { vMaster.currentTime = vRaw.currentTime; } catch (_err) {}
        }
      }, 350);
    }

    setSplit(slider.value);
  }

  /* ===== Scroll-Driven Choreography & Timeline Playhead ===== */
  function initScrollVisuals() {
    const topbar = document.getElementById('topbar');
    const liveTc = document.getElementById('liveTimecode');
    const heroMedia = document.getElementById('heroMedia');
    const heroText = document.getElementById('heroParallaxText');
    const heroSection = document.getElementById('top');
    const timelineBox = document.getElementById('timelineBox');
    const timelineTc = document.getElementById('timelineTc');

    let ticking = false;

    function updateOnScroll() {
      const y = window.scrollY || window.pageYOffset;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, y / maxScroll));

      document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));
      if (topbar) topbar.classList.toggle('is-scrolled', y > 40);
      if (liveTc) liveTc.textContent = formatTimecode(progress);

      if (!prefersReduced && heroSection) {
        const heroH = heroSection.offsetHeight || window.innerHeight;
        if (y < heroH * 1.2) {
          const hp = Math.min(1, y / heroH);
          if (heroMedia) {
            heroMedia.style.transform = 'translate3d(0,' + (hp * 68).toFixed(1) + 'px,0) scale(' + (1 + hp * 0.08).toFixed(3) + ')';
          }
          if (heroText) {
            heroText.style.transform = 'translate3d(0,' + (hp * 36).toFixed(1) + 'px,0)';
            heroText.style.opacity = String(Math.max(0, 1 - hp * 1.15).toFixed(2));
          }
          heroSection.style.setProperty('--letterbox-h', (hp * 42).toFixed(1) + 'px');
        }
      }

      if (timelineBox) {
        const rect = timelineBox.getBoundingClientRect();
        const vh = window.innerHeight;
        if (rect.top < vh && rect.bottom > 0) {
          const tp = Math.max(0.03, Math.min(0.97, (vh - rect.top) / (vh + rect.height)));
          timelineBox.style.setProperty('--tl-progress', tp.toFixed(3));
          if (timelineTc) {
            const sec = Math.floor(tp * 45);
            const frm = Math.floor((tp * 45 - sec) * 24);
            timelineTc.textContent = 'PLAYHEAD 00:00:' + String(sec).padStart(2, '0') + ':' + String(frm).padStart(2, '0');
          }
        }
      }

      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateOnScroll);
      }
    }, { passive: true });
    updateOnScroll();

    // Subtle pointer parallax on hero typography
    if (finePointer && !prefersReduced && heroText) {
      document.getElementById('top').addEventListener('pointermove', function (e) {
        if (window.scrollY > 120) return;
        const nx = (e.clientX / window.innerWidth - 0.5) * 14;
        const ny = (e.clientY / window.innerHeight - 0.5) * 10;
        heroText.style.transform = 'translate3d(' + nx.toFixed(1) + 'px,' + ny.toFixed(1) + 'px,0)';
      }, { passive: true });
    }

    // IntersectionObserver for scroll reveals
    const revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.reveal').forEach(function (el) {
      revealObs.observe(el);
    });

    // Active section nav spy
    const navLinks = document.querySelectorAll('[data-nav-link]');
    const sections = ['work', 'grade', 'services', 'contact'].map(function (id) {
      return document.getElementById(id);
    }).filter(Boolean);

    const spyObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach(function (a) {
          a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
        });
      });
    }, { rootMargin: '-40% 0px -45% 0px' });

    sections.forEach(function (sec) { spyObs.observe(sec); });
  }

  /* ===== Services Row Interaction, Mobile Nav & Contact Helpers ===== */
  function initUIExtras() {
    document.querySelectorAll('#servicesList .service-row').forEach(function (row) {
      function activate() {
        document.querySelectorAll('#servicesList .service-row').forEach(function (r) {
          r.classList.toggle('is-active', r === row);
        });
      }
      row.addEventListener('pointerenter', activate);
      row.addEventListener('click', activate);
      row.addEventListener('focus', activate);
    });

    // Mobile nav toggle
    const menuToggle = document.getElementById('menuToggle');
    const mobileNav = document.getElementById('mobileNav');
    function setMenu(open) {
      menuToggle.classList.toggle('is-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      mobileNav.classList.toggle('is-open', open);
      mobileNav.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('modal-open', open);
    }
    menuToggle.addEventListener('click', function () {
      setMenu(!mobileNav.classList.contains('is-open'));
    });
    document.querySelectorAll('[data-mobile-link]').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });

    // Back to top
    document.getElementById('backTopBtn').addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    });

    // Copy Project Brief template
    document.getElementById('copyBriefBtn').addEventListener('click', function () {
      const brief = [
        'Hi! I would love to book a video edit.',
        'Format: (16:9 Montage / 9:16 Reel / Lyric Edit)',
        'Song or Reference Link: ',
        'Deadline: ',
        'Notes / Vibe: '
      ].join('\n');

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(brief).then(function () {
          showToast('Project brief copied — paste it into DM or WhatsApp');
        }).catch(function () {
          showToast('Could not copy automatically');
        });
      } else {
        showToast('Clipboard unavailable — message directly on socials');
      }
    });
  }

  /* ===== Supabase Content & Realtime Sync ===== */
  function applyContent(content) {
    if (!content || typeof content !== 'object') return;
    current = Object.assign({}, DEFAULT_CONTENT, content, {
      marqueeItems: Array.isArray(content.marqueeItems) ? content.marqueeItems : DEFAULT_CONTENT.marqueeItems,
      works: Array.isArray(content.works) ? content.works : DEFAULT_CONTENT.works,
      services: Array.isArray(content.services) ? content.services : DEFAULT_CONTENT.services,
      processSteps: Array.isArray(content.processSteps) ? content.processSteps : DEFAULT_CONTENT.processSteps
    });
    render(current);
  }

  async function loadContent() {
    if (!db) return;
    const result = await db.from('portfolio_content')
      .select('content').eq('id', 1).maybeSingle();
    if (result.error) {
      console.warn('Portfolio content load nahi hua:', result.error.message);
      return;
    }
    if (result.data && result.data.content) applyContent(result.data.content);
  }

  function subscribeRealtime() {
    if (!db || !db.channel) return;
    db.channel('portfolio-live')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'portfolio_content', filter: 'id=eq.1' },
        function (payload) {
          if (payload.new && payload.new.content) applyContent(payload.new.content);
        })
      .subscribe();
  }

  /* ===== Admin Easy Edit Studio CMS Drawer ===== */
  const editor = document.getElementById('editor');
  const statusEl = document.getElementById('editorStatus');
  const fields = [
    'name', 'title', 'tagline',
    'heroVideo', 'heroPoster',
    'workTitle', 'workCaption',
    'servicesTitle', 'servicesCaption',
    'contactTitle', 'contactCaption',
    'whatsapp', 'whatsappLabel', 'whatsappMessage',
    'instagram', 'instagramLabel',
    'contactEmail', 'footerText'
  ];

  function setEditorStatus(msg, isError) {
    if (!statusEl) return;
    statusEl.classList.toggle('is-err', !!isError);
    statusEl.textContent = msg || '';
  }

  function switchEditorTab(tabName) {
    editor.querySelectorAll('.editor-tab').forEach(function (t) {
      const active = t.dataset.tab === tabName;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    editor.querySelectorAll('.editor-panel').forEach(function (p) {
      p.hidden = p.dataset.panel !== tabName;
    });
    const scrollBox = editor.querySelector('.editor-scroll');
    if (scrollBox) scrollBox.scrollTop = 0;
  }

  function syncHeroPreview() {
    const pv = document.getElementById('e_heroPreview');
    if (!pv) return;
    const vid = document.getElementById('e_heroVideo').value.trim();
    const poster = document.getElementById('e_heroPoster').value.trim();
    if (poster) pv.poster = poster;
    if (vid && pv.getAttribute('src') !== vid) pv.src = vid;
    pv.hidden = !vid && !poster;
  }

  function renumberWorkCards() {
    document.querySelectorAll('#worksEditor .work-edit').forEach(function (card, idx) {
      const b = card.querySelector('.row b');
      if (b) b.textContent = 'Video / Reel ' + (idx + 1);
    });
  }

  function fillEditor(cfg) {
    fields.forEach(function (f) {
      const el = document.getElementById('e_' + f);
      if (el) el.value = cfg[f] || '';
    });

    const marqueeEl = document.getElementById('e_marqueeText');
    if (marqueeEl) {
      marqueeEl.value = (Array.isArray(cfg.marqueeItems) ? cfg.marqueeItems : DEFAULT_CONTENT.marqueeItems).join(', ');
    }

    syncHeroPreview();

    const worksBox = document.getElementById('worksEditor');
    worksBox.innerHTML = '';
    (cfg.works || []).forEach(function (w, i) { worksBox.appendChild(workEditorCard(w, i)); });

    const servicesBox = document.getElementById('servicesEditor');
    servicesBox.innerHTML = '';
    (Array.isArray(cfg.services) && cfg.services.length ? cfg.services : DEFAULT_CONTENT.services)
      .forEach(function (s, i) { servicesBox.appendChild(serviceEditorCard(s, i)); });

    const processBox = document.getElementById('processEditor');
    processBox.innerHTML = '';
    (Array.isArray(cfg.processSteps) && cfg.processSteps.length ? cfg.processSteps : DEFAULT_CONTENT.processSteps)
      .forEach(function (st, i) { processBox.appendChild(processEditorCard(st, i)); });
  }

  function filenameToTitle(name) {
    return String(name || '')
      .replace(/\.[^/.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); }) || 'New Video';
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 0) return '0 B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function formatEta(seconds) {
    if (!isFinite(seconds) || seconds <= 0) return '';
    if (seconds < 60) return '~' + Math.max(1, Math.round(seconds)) + 's left';
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return '~' + m + 'm ' + s + 's left';
  }

  function inspectVideoFile(file) {
    return new Promise(function (resolve) {
      let settled = false;
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'metadata';

      function finish(result) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        vid.removeAttribute('src');
        vid.load();
        URL.revokeObjectURL(url);
        resolve(result);
      }

      const timer = setTimeout(function () {
        finish({ isVertical: null, thumbBlob: null });
      }, 4500);

      vid.addEventListener('error', function () {
        finish({ isVertical: null, thumbBlob: null });
      });

      vid.addEventListener('loadedmetadata', function () {
        const isVertical = vid.videoHeight > vid.videoWidth;
        const seekTo = vid.duration && isFinite(vid.duration)
          ? Math.min(0.6, Math.max(0.05, vid.duration * 0.15))
          : 0.1;

        vid.addEventListener('seeked', function () {
          try {
            const w = vid.videoWidth || 640;
            const h = vid.videoHeight || 360;
            const maxSide = 720;
            const scale = Math.min(1, maxSide / Math.max(w, h));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(w * scale);
            canvas.height = Math.round(h * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(function (blob) {
              finish({ isVertical: isVertical, thumbBlob: blob || null });
            }, 'image/jpeg', 0.82);
          } catch (_e) {
            finish({ isVertical: isVertical, thumbBlob: null });
          }
        }, { once: true });

        try {
          vid.currentTime = seekTo;
        } catch (_e) {
          finish({ isVertical: isVertical, thumbBlob: null });
        }
      }, { once: true });

      vid.src = url;
    });
  }

  function bindDropzone(zone, onFiles) {
    if (!zone || zone.dataset.dropBound) return;
    zone.dataset.dropBound = '1';
    const input = zone.querySelector('input[type="file"]');

    ['dragenter', 'dragover'].forEach(function (evName) {
      zone.addEventListener(evName, function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!zone.classList.contains('is-uploading')) zone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach(function (evName) {
      zone.addEventListener(evName, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('is-dragover');
      });
    });

    zone.addEventListener('drop', function (e) {
      if (zone.classList.contains('is-uploading')) return;
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) onFiles(files);
    });

    if (input) {
      input.addEventListener('change', function (e) {
        const files = e.target.files;
        if (files && files.length) {
          const list = Array.prototype.slice.call(files);
          e.target.value = '';
          onFiles(list);
        }
      });
    }
  }

  function workEditorCard(w, i) {
    const card = document.createElement('div');
    card.className = 'work-edit';
    card.innerHTML =
      '<div class="row">' +
        '<b>Video / Reel ' + (i + 1) + '</b>' +
        '<div class="work-row-btns">' +
          '<button type="button" class="icon-mini-btn moveUpBtn" title="Upar lao">↑</button>' +
          '<button type="button" class="icon-mini-btn moveDownBtn" title="Neeche bhejo">↓</button>' +
          '<button type="button" class="delWorkBtn">Delete</button>' +
        '</div>' +
      '</div>' +
      '<label>Title</label><input type="text" class="w_title" placeholder="Jaise: Cinematic Wedding Reel">' +
      '<label>Caption / Description</label><textarea class="w_caption" placeholder="Short description likho…"></textarea>' +
      '<label>🎥 Video File</label>' +
      '<div class="upload-zone upload-zone-compact w_videoDrop">' +
        '<input type="file" class="w_file upload-input-hidden" accept="video/*">' +
        '<div class="upload-zone-body">' +
          '<span class="upload-icon" aria-hidden="true">⬆️</span>' +
          '<strong>Naya video choose karo ya drop karo</strong>' +
          '<span class="upload-sub">MP4 / WebM / MOV &middot; Live % progress</span>' +
        '</div>' +
        '<div class="upload-progress-box" hidden></div>' +
      '</div>' +
      '<details class="manual-link-details">' +
        '<summary>Ya manual video link / path paste karo</summary>' +
        '<input type="text" class="w_video" placeholder="videos/new-edit.mp4">' +
      '</details>' +
      '<video class="work-video-preview" muted playsinline controls preload="metadata" hidden></video>' +
      '<label>🖼️ Cover Photo (Optional — auto-generate bhi hota hai)</label>' +
      '<div class="upload-zone upload-zone-compact w_posterDrop">' +
        '<input type="file" class="w_posterFile upload-input-hidden" accept="image/*">' +
        '<div class="upload-zone-body">' +
          '<span class="upload-icon" aria-hidden="true">🖼️</span>' +
          '<strong>Cover photo choose karo ya drop karo</strong>' +
          '<span class="upload-sub">JPG / PNG / WebP</span>' +
        '</div>' +
        '<div class="upload-progress-box" hidden></div>' +
      '</div>' +
      '<details class="manual-link-details">' +
        '<summary>Ya manual cover photo link / path paste karo</summary>' +
        '<input type="text" class="w_poster" placeholder="images/reel-poster.jpg">' +
      '</details>' +
      '<label class="checkbox-row"><input type="checkbox" class="w_vertical"> Vertical reel (9:16) hai</label>';

    card.querySelector('.w_title').value = w.title || '';
    card.querySelector('.w_caption').value = w.caption || '';
    card.querySelector('.w_video').value = w.video || '';
    card.querySelector('.w_poster').value = w.poster || '';
    card.querySelector('.w_vertical').checked = !!w.vertical;

    const vidPreview = card.querySelector('.work-video-preview');
    const thumb = document.createElement('img');
    thumb.alt = w.title || 'Preview';
    thumb.className = 'work-edit-preview';
    thumb.hidden = !w.poster;
    if (w.poster) thumb.src = w.poster;
    card.appendChild(thumb);

    function updateThumb() {
      const p = card.querySelector('.w_poster').value.trim();
      thumb.hidden = !p;
      if (p) thumb.src = p;
      if (p) vidPreview.poster = p;
    }

    function updateVidPreview(localUrl) {
      const src = localUrl || card.querySelector('.w_video').value.trim();
      if (src) {
        vidPreview.src = src;
        vidPreview.hidden = false;
      } else {
        vidPreview.hidden = true;
      }
    }

    if (w.video) updateVidPreview(w.video);

    card.querySelector('.w_poster').addEventListener('input', updateThumb);
    card.querySelector('.w_video').addEventListener('input', function () { updateVidPreview(''); });

    card.querySelector('.moveUpBtn').addEventListener('click', function () {
      const prev = card.previousElementSibling;
      if (prev) card.parentNode.insertBefore(card, prev);
      renumberWorkCards();
    });

    card.querySelector('.moveDownBtn').addEventListener('click', function () {
      const next = card.nextElementSibling;
      if (next) card.parentNode.insertBefore(next, card);
      renumberWorkCards();
    });

    card.querySelector('.delWorkBtn').addEventListener('click', function () {
      card.remove();
      renumberWorkCards();
      setEditorStatus('Video hata diya — sab ke liye hatane ke liye Save dabao.');
    });

    const videoDrop = card.querySelector('.w_videoDrop');
    const posterDrop = card.querySelector('.w_posterDrop');

    async function handleCardVideoFile(file) {
      if (!file) return;
      if (!/^video\//.test(file.type || '') && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name || '')) {
        setEditorStatus('⚠️ Sirf video file select karo (MP4, WebM, MOV).', true);
        return;
      }
      const localUrl = URL.createObjectURL(file);
      updateVidPreview(localUrl);
      const titleInput = card.querySelector('.w_title');
      if (!titleInput.value.trim() || titleInput.value.trim() === 'Naye Video Ka Title') {
        titleInput.value = filenameToTitle(file.name);
      }
      const metaPromise = inspectVideoFile(file);
      let appliedVideo = false;
      async function applyUploadedVideo(url) {
        if (!url || appliedVideo) return;
        appliedVideo = true;
        card.querySelector('.w_video').value = url;
        updateVidPreview(url);
        const meta = await metaPromise;
        if (meta && meta.isVertical !== null) {
          card.querySelector('.w_vertical').checked = meta.isVertical;
        }
        if (meta && meta.thumbBlob && !card.querySelector('.w_poster').value.trim()) {
          const thumbFile = new File([meta.thumbBlob], 'cover-' + Date.now() + '.jpg', { type: 'image/jpeg' });
          await uploadVideo(thumbFile, 'posters', posterDrop, {
            quiet: true,
            onSuccess: function (posterUrl) {
              card.querySelector('.w_poster').value = posterUrl;
              updateThumb();
            }
          });
        }
        setEditorStatus('✅ Video 100% upload ho gaya! Neeche Save dabao, sab ko turant dikhega.');
      }
      const url = await uploadVideo(file, 'works', videoDrop, { onSuccess: applyUploadedVideo });
      setTimeout(function () { URL.revokeObjectURL(localUrl); }, 2000);
      return !!url;
    }

    bindDropzone(videoDrop, function (files) {
      handleCardVideoFile(files[0]);
    });

    bindDropzone(posterDrop, async function (files) {
      const file = files[0];
      if (!file) return;
      await uploadVideo(file, 'posters', posterDrop, {
        onSuccess: function (url) {
          card.querySelector('.w_poster').value = url;
          updateThumb();
          setEditorStatus('✅ Cover photo 100% upload ho gaya! Ab Save dabao.');
        }
      });
    });

    card._uploadVideoFile = handleCardVideoFile;
    return card;
  }

  function serviceEditorCard(s, i) {
    const card = document.createElement('div');
    card.className = 'work-edit service-edit';
    card.innerHTML =
      '<div class="row"><b>Service ' + (i + 1) + '</b>' +
      '<button type="button" class="delWorkBtn">Delete</button></div>' +
      '<label>Service Name</label><input type="text" class="s_title">' +
      '<label>Description</label><textarea class="s_desc"></textarea>' +
      '<label>Short Tag (e.g. 9:16 Social)</label><input type="text" class="s_tag">';
    card.querySelector('.s_title').value = s.title || '';
    card.querySelector('.s_desc').value = s.desc || '';
    card.querySelector('.s_tag').value = s.tag || '';
    card.querySelector('.delWorkBtn').addEventListener('click', function () {
      card.remove();
      document.querySelectorAll('#servicesEditor .service-edit').forEach(function (c, idx) {
        const b = c.querySelector('.row b');
        if (b) b.textContent = 'Service ' + (idx + 1);
      });
      setEditorStatus('Service hata di — Save dabana mat bhoolna.');
    });
    return card;
  }

  function processEditorCard(st, i) {
    const card = document.createElement('div');
    card.className = 'work-edit process-edit';
    card.innerHTML =
      '<div class="row"><b>Phase ' + String(i + 1).padStart(2, '0') + '</b></div>' +
      '<label>Step Title</label><input type="text" class="p_title">' +
      '<label>Short Line</label><textarea class="p_desc"></textarea>';
    card.querySelector('.p_title').value = st.title || '';
    card.querySelector('.p_desc').value = st.desc || '';
    return card;
  }

  function collect() {
    const cfg = JSON.parse(JSON.stringify(current));
    fields.forEach(function (f) {
      const el = document.getElementById('e_' + f);
      if (el) cfg[f] = el.value.trim();
    });

    const marqueeEl = document.getElementById('e_marqueeText');
    if (marqueeEl) {
      cfg.marqueeItems = marqueeEl.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      if (!cfg.marqueeItems.length) cfg.marqueeItems = DEFAULT_CONTENT.marqueeItems;
    }

    cfg.works = Array.prototype.map.call(
      document.querySelectorAll('#worksEditor .work-edit'),
      function (card) {
        return {
          title: card.querySelector('.w_title').value.trim(),
          caption: card.querySelector('.w_caption').value.trim(),
          video: card.querySelector('.w_video').value.trim(),
          poster: card.querySelector('.w_poster').value.trim(),
          vertical: card.querySelector('.w_vertical').checked
        };
      }
    ).filter(function (w) { return w.video; });

    cfg.services = Array.prototype.map.call(
      document.querySelectorAll('#servicesEditor .service-edit'),
      function (card) {
        return {
          title: card.querySelector('.s_title').value.trim(),
          desc: card.querySelector('.s_desc').value.trim(),
          tag: card.querySelector('.s_tag').value.trim()
        };
      }
    ).filter(function (s) { return s.title; });

    cfg.processSteps = Array.prototype.map.call(
      document.querySelectorAll('#processEditor .process-edit'),
      function (card) {
        return {
          title: card.querySelector('.p_title').value.trim(),
          desc: card.querySelector('.p_desc').value.trim()
        };
      }
    ).filter(function (st) { return st.title; });

    return cfg;
  }

  let activeUploads = 0;
  let currentCancelFn = null;

  function syncGlobalUploadBar(state) {
    const bar = document.getElementById('globalUploadBar');
    const lbl = document.getElementById('gubLabel');
    const pct = document.getElementById('gubPct');
    const fill = document.getElementById('gubFill');
    const meta = document.getElementById('gubMeta');
    const cancelBtn = document.getElementById('gubCancelBtn');
    if (!bar) return;

    if (!state) {
      bar.hidden = true;
      bar.classList.remove('is-done', 'is-error');
      return;
    }
    bar.hidden = false;
    bar.classList.toggle('is-done', state.phase === 'done');
    bar.classList.toggle('is-error', state.phase === 'error');
    if (lbl) lbl.textContent = state.label || 'Uploading…';
    if (pct) pct.textContent = state.pctText || (Math.round(state.pct || 0) + '%');
    if (fill) fill.style.width = Math.max(0, Math.min(100, state.pct || 0)) + '%';
    if (meta) meta.textContent = state.meta || '';
    if (cancelBtn) cancelBtn.hidden = state.phase !== 'uploading';
  }

  function renderZoneProgress(zoneEl, opts) {
    if (!zoneEl) return null;
    const box = zoneEl.querySelector('.upload-progress-box');
    if (!box) return null;

    zoneEl.classList.remove('is-uploading', 'is-done', 'is-error');
    if (opts.phase === 'uploading') zoneEl.classList.add('is-uploading');
    if (opts.phase === 'done') zoneEl.classList.add('is-done');
    if (opts.phase === 'error') zoneEl.classList.add('is-error');

    box.hidden = false;
    box.innerHTML =
      '<div class="up-row">' +
        '<span class="up-name"></span>' +
        '<span class="up-pct"></span>' +
      '</div>' +
      '<div class="up-track"><div class="up-fill"></div></div>' +
      '<div class="up-meta-row">' +
        '<span class="up-meta-text"></span>' +
        '<span class="up-action-slot"></span>' +
      '</div>';

    box.querySelector('.up-name').textContent = opts.name || '';
    box.querySelector('.up-pct').textContent = opts.pctText || '0%';
    box.querySelector('.up-fill').style.width = Math.max(0, Math.min(100, opts.pct || 0)) + '%';
    box.querySelector('.up-meta-text').textContent = opts.meta || '';

    const slot = box.querySelector('.up-action-slot');
    if (opts.phase === 'uploading' && opts.onCancel) {
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'up-cancel-btn';
      cBtn.textContent = '✕ Cancel';
      cBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        opts.onCancel();
      });
      slot.appendChild(cBtn);
    } else if (opts.phase === 'error' && opts.onRetry) {
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.className = 'up-retry-btn';
      rBtn.textContent = '↻ Retry';
      rBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        opts.onRetry();
      });
      slot.appendChild(rBtn);
    }
    return box;
  }

  function syncSaveBtnDuringUpload() {
    const saveBtn = document.getElementById('saveBtn');
    if (!saveBtn) return;
    saveBtn.disabled = activeUploads > 0;
    if (activeUploads > 0) {
      saveBtn.textContent = '⏳ Upload chal raha hai… (' + activeUploads + ')';
    } else {
      saveBtn.textContent = '💾 Save karo — sab ko turant dikhega';
    }
  }

  window.addEventListener('beforeunload', function (e) {
    if (activeUploads > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  async function uploadVideo(file, folder, zoneEl, options) {
    const opts = options || {};
    if (!db || !isAdmin(sessionUser)) {
      setEditorStatus('⚠️ Pehle admin login karo, phir file upload hogi.', true);
      return '';
    }
    if (file.size > 50 * 1024 * 1024) {
      const msg = '⚠️ Ye file ' + formatBytes(file.size) + ' ki hai (limit 50 MB). Compress karke dubara try karo.';
      setEditorStatus(msg, true);
      renderZoneProgress(zoneEl, {
        phase: 'error',
        name: file.name,
        pct: 100,
        pctText: 'TOO BIG',
        meta: formatBytes(file.size) + ' > 50 MB limit'
      });
      return '';
    }

    const sessionRes = await db.auth.getSession();
    const token = sessionRes && sessionRes.data && sessionRes.data.session
      ? sessionRes.data.session.access_token
      : '';
    if (!token) {
      setEditorStatus('⚠️ Login session expire ho gaya. Dubara admin login karo.', true);
      return '';
    }

    const isImage = /^image\//.test(file.type || '');
    const safeName = (file.name || 'upload').toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
    const path = folder + '/' + Date.now() + '-' + safeName;
    const encodedPath = path.split('/').map(encodeURIComponent).join('/');
    const baseUrl = String(CFG.SUPABASE_URL || '').replace(/\/+$/, '');
    const endpoint = baseUrl + '/storage/v1/object/' + BUCKET + '/' + encodedPath;

    activeUploads += 1;
    syncSaveBtnDuringUpload();

    return new Promise(function (resolve) {
      const xhr = new XMLHttpRequest();
      const startedAt = performance.now();
      let lastSpeed = 0;

      function cancelUpload() {
        xhr.abort();
      }
      if (!opts.quiet) currentCancelFn = cancelUpload;

      function retryUpload() {
        uploadVideo(file, folder, zoneEl, opts).then(resolve);
      }

      const initialMeta = '0 / ' + formatBytes(file.size);
      renderZoneProgress(zoneEl, {
        phase: 'uploading',
        name: file.name,
        pct: 2,
        pctText: '0%',
        meta: initialMeta,
        onCancel: cancelUpload
      });
      if (!opts.quiet) {
        setEditorStatus(isImage ? '⏳ Photo upload ho raha hai… 0%' : '⏳ Video upload ho raha hai… 0%');
        syncGlobalUploadBar({
          phase: 'uploading',
          label: file.name,
          pct: 2,
          pctText: '0%',
          meta: initialMeta
        });
      }

      xhr.open('POST', endpoint, true);
      xhr.setRequestHeader('apikey', CFG.SUPABASE_PUBLISHABLE_KEY);
      xhr.setRequestHeader('Authorization', 'Bearer ' + token);
      xhr.setRequestHeader('Content-Type', file.type || (isImage ? 'image/jpeg' : 'video/mp4'));
      xhr.setRequestHeader('cache-control', '3600');
      xhr.setRequestHeader('x-upsert', 'false');

      xhr.upload.addEventListener('progress', function (ev) {
        if (!ev.lengthComputable) return;
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        const elapsed = Math.max(0.25, (performance.now() - startedAt) / 1000);
        const instantSpeed = ev.loaded / elapsed;
        lastSpeed = lastSpeed ? lastSpeed * 0.65 + instantSpeed * 0.35 : instantSpeed;
        const remainingBytes = Math.max(0, ev.total - ev.loaded);
        const eta = lastSpeed > 0 ? formatEta(remainingBytes / lastSpeed) : '';
        const speedTxt = formatBytes(lastSpeed) + '/s';
        const metaTxt = formatBytes(ev.loaded) + ' / ' + formatBytes(ev.total) +
          ' · ' + speedTxt + (eta ? ' · ' + eta : '');

        if (zoneEl) {
          const pctEl = zoneEl.querySelector('.up-pct');
          const fillEl = zoneEl.querySelector('.up-fill');
          const metaEl = zoneEl.querySelector('.up-meta-text');
          if (pctEl) pctEl.textContent = pct + '%';
          if (fillEl) fillEl.style.width = pct + '%';
          if (metaEl) metaEl.textContent = metaTxt;
        }
        if (!opts.quiet) {
          syncGlobalUploadBar({
            phase: 'uploading',
            label: file.name,
            pct: pct,
            pctText: pct + '%',
            meta: metaTxt
          });
          setEditorStatus((isImage ? '⏳ Photo' : '⏳ Video') + ' uploading… ' + pct + '%');
        }
      });

      function finishCleanup() {
        activeUploads = Math.max(0, activeUploads - 1);
        if (!opts.quiet && activeUploads === 0) currentCancelFn = null;
        syncSaveBtnDuringUpload();
      }

      xhr.addEventListener('load', function () {
        finishCleanup();
        if (xhr.status >= 200 && xhr.status < 300) {
          const pub = db.storage.from(BUCKET).getPublicUrl(path);
          const publicUrl = (pub.data && pub.data.publicUrl) ||
            (baseUrl + '/storage/v1/object/public/' + BUCKET + '/' + encodedPath);
          renderZoneProgress(zoneEl, {
            phase: 'done',
            name: file.name,
            pct: 100,
            pctText: '100% ✓',
            meta: formatBytes(file.size) + ' uploaded · Neeche Save dabao'
          });
          if (!opts.quiet) {
            syncGlobalUploadBar({
              phase: 'done',
              label: 'Uploaded: ' + file.name,
              pct: 100,
              pctText: '100%',
              meta: formatBytes(file.size) + ' complete'
            });
            setTimeout(function () {
              if (activeUploads === 0) syncGlobalUploadBar(null);
            }, 3500);
          }
          if (typeof opts.onSuccess === 'function') opts.onSuccess(publicUrl);
          resolve(publicUrl);
        } else {
          let errMsg = 'HTTP ' + xhr.status;
          try {
            const parsed = JSON.parse(xhr.responseText || '{}');
            if (parsed.message || parsed.error) errMsg = parsed.message || parsed.error;
          } catch (_e) {}
          if (xhr.status === 413) errMsg = 'File 50 MB se badi hai — compress karo.';
          if (xhr.status === 401 || xhr.status === 403) errMsg += ' (SQL RLS / session check karo)';
          renderZoneProgress(zoneEl, {
            phase: 'error',
            name: file.name,
            pct: 100,
            pctText: 'FAIL',
            meta: errMsg,
            onRetry: retryUpload
          });
          if (!opts.quiet) {
            setEditorStatus('❌ Upload fail: ' + errMsg, true);
            syncGlobalUploadBar({
              phase: 'error',
              label: 'Upload failed: ' + file.name,
              pct: 100,
              pctText: 'FAIL',
              meta: errMsg
            });
          }
          resolve('');
        }
      });

      xhr.addEventListener('error', function () {
        finishCleanup();
        const errMsg = 'Network error — internet check karke Retry dabao.';
        renderZoneProgress(zoneEl, {
          phase: 'error',
          name: file.name,
          pct: 100,
          pctText: 'ERROR',
          meta: errMsg,
          onRetry: retryUpload
        });
        if (!opts.quiet) {
          setEditorStatus('❌ ' + errMsg, true);
          syncGlobalUploadBar({
            phase: 'error',
            label: 'Network error',
            pct: 100,
            pctText: 'ERROR',
            meta: errMsg
          });
        }
        resolve('');
      });

      xhr.addEventListener('abort', function () {
        finishCleanup();
        renderZoneProgress(zoneEl, {
          phase: 'error',
          name: file.name,
          pct: 0,
          pctText: 'CANCELLED',
          meta: 'Upload cancel kar diya',
          onRetry: retryUpload
        });
        if (!opts.quiet) {
          setEditorStatus('Upload cancel kar diya.', true);
          syncGlobalUploadBar(null);
        }
        resolve('');
      });

      xhr.send(file);
    });
  }

  function refreshEditBtn() {
    const btn = document.getElementById('editBtn');
    const authed = isAdmin(sessionUser);
    btn.hidden = !authed;
    btn.textContent = authed ? '✏️ Edit' : '🔐 Admin Login';
  }

  function openEditor() {
    fillEditor(current);
    statusEl.textContent = '';
    editor.hidden = false;
  }

  const ADMIN_CREATED_FLAG = 'portfolio_admin_created_v1';

  function setLoginMsg(msg, isOk) {
    const err = document.getElementById('loginError');
    if (!err) return;
    err.classList.toggle('is-ok', !!isOk);
    err.textContent = msg || '';
  }

  function syncCreateAccountBtn() {
    const btn = document.getElementById('createAccountBtn');
    if (!btn) return;
    let created = false;
    try { created = localStorage.getItem(ADMIN_CREATED_FLAG) === '1'; } catch (_e) {}
    btn.hidden = created;
  }

  function markAdminCreated() {
    try { localStorage.setItem(ADMIN_CREATED_FLAG, '1'); } catch (_e) {}
    syncCreateAccountBtn();
  }

  function openAdminAccess() {
    if (isAdmin(sessionUser)) { openEditor(); return; }
    syncCreateAccountBtn();
    setLoginMsg(
      configReady() ? '' :
        '⚠️ Backend setup abhi baki hai.\nREADME ke steps se Supabase setup karke config.js me URL, publishable key aur admin email bharo, phir login chalega.',
      false
    );
    const emailInput = document.getElementById('loginEmail');
    if (emailInput && !emailInput.value.trim() && configReady()) {
      emailInput.value = String(CFG.ADMIN_EMAIL || '').trim();
    }
    document.getElementById('loginPass').value = '';
    document.getElementById('loginOverlay').hidden = false;
    document.getElementById(emailInput && emailInput.value ? 'loginPass' : 'loginEmail').focus();
  }

  function initHiddenAdminTriggers() {
    function checkUrlTrigger() {
      const hash = (window.location.hash || '').toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (hash === '#admin' || params.has('admin')) {
        openAdminAccess();
      }
    }

    // 1. Direct URL trigger: #admin or ?admin=1
    checkUrlTrigger();
    window.addEventListener('hashchange', checkUrlTrigger);

    // 2. Desktop shortcut: Ctrl+Shift+A or Cmd+Shift+A
    document.addEventListener('keydown', function (e) {
      const key = (e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'a') {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        openAdminAccess();
      } else if (key === 'escape') {
        const loginOv = document.getElementById('loginOverlay');
        if (loginOv && !loginOv.hidden) loginOv.hidden = true;
      }
    });

    // 3. Mobile / Desktop gesture: 5 quick taps on footer credit
    const credit = document.getElementById('footerCredit');
    if (credit) {
      let taps = 0;
      let tapTimer = null;
      credit.addEventListener('click', function () {
        taps += 1;
        clearTimeout(tapTimer);
        if (taps >= 5) {
          taps = 0;
          openAdminAccess();
          return;
        }
        tapTimer = setTimeout(function () { taps = 0; }, 2200);
      });
    }
  }

  document.getElementById('editBtn').addEventListener('click', openAdminAccess);

  document.getElementById('loginCancelBtn').addEventListener('click', function () {
    document.getElementById('loginOverlay').hidden = true;
  });

  document.getElementById('loginOverlay').addEventListener('click', function (e) {
    if (e.target.id === 'loginOverlay') document.getElementById('loginOverlay').hidden = true;
  });

  document.getElementById('closeEditor').addEventListener('click', function () {
    editor.hidden = true;
  });

  async function tryLogin() {
    if (!configReady() || !db) {
      setLoginMsg('⚠️ Backend setup abhi baki hai. README ke steps se Supabase setup karke config.js bharo.', false);
      return;
    }
    const email = document.getElementById('loginEmail').value.trim();
    const pass = document.getElementById('loginPass').value;
    if (!email || !pass) { setLoginMsg('Email aur password dono daalo.', false); return; }
    setLoginMsg('⏳ Login ho raha hai…', true);
    const result = await db.auth.signInWithPassword({ email: email, password: pass });
    if (result.error) {
      setLoginMsg('❌ Login fail: ' + result.error.message, false);
      return;
    }
    sessionUser = result.data.user;
    if (!isAdmin(sessionUser)) {
      await db.auth.signOut();
      sessionUser = null;
      setLoginMsg('❌ Ye admin email nahi hai. Sirf owner ka email edit kar sakta hai.', false);
      refreshEditBtn();
      return;
    }
    markAdminCreated();
    document.getElementById('loginOverlay').hidden = true;
    refreshEditBtn();
    openEditor();
  }

  async function tryCreateAdminAccount() {
    if (!configReady() || !db) {
      setLoginMsg('⚠️ Backend setup abhi baki hai. Pehle config.js setup karo.', false);
      return;
    }
    let alreadyDone = false;
    try { alreadyDone = localStorage.getItem(ADMIN_CREATED_FLAG) === '1'; } catch (_e) {}
    if (alreadyDone) {
      syncCreateAccountBtn();
      setLoginMsg('ℹ️ One-time admin account pehle hi ban chuka hai. Seedha Login karo ya Reset email use karo.', false);
      return;
    }
    const email = document.getElementById('loginEmail').value.trim();
    const pass = document.getElementById('loginPass').value;
    const ownerEmail = String(CFG.ADMIN_EMAIL || '').trim().toLowerCase();
    if (!email || email.toLowerCase() !== ownerEmail) {
      setLoginMsg('❌ Sirf owner email (' + ownerEmail + ') se hi one-time admin account ban sakta hai.', false);
      return;
    }
    if (!pass || pass.length < 8) {
      setLoginMsg('⚠️ Naya password kam se kam 8 characters ka daalo, phir dubara button dabao.', false);
      document.getElementById('loginPass').focus();
      return;
    }
    const btn = document.getElementById('createAccountBtn');
    if (btn) btn.disabled = true;
    setLoginMsg('⏳ One-time admin account ban raha hai…', true);
    const result = await db.auth.signUp({ email: ownerEmail, password: pass });
    if (btn) btn.disabled = false;

    if (result.error) {
      const msg = String(result.error.message || '');
      if (/already registered|already exists/i.test(msg)) {
        markAdminCreated();
        setLoginMsg('ℹ️ Admin account pehle se ban chuka hai (sirf 1 baar banta hai). Password bhool gaye ho toh "Reset email bhejo" dabao.', false);
      } else if (/signups not allowed|disabled/i.test(msg)) {
        setLoginMsg('⚠️ Supabase me Signup OFF hai.\nDashboard → Authentication → Providers → Email me "Allow new users to sign up" ON karo, ya Authentication → Users → Add user se banao.', false);
      } else {
        setLoginMsg('❌ Account create fail: ' + msg, false);
      }
      return;
    }

    const user = result.data && result.data.user;
    const session = result.data && result.data.session;

    // Supabase returns empty identities when email already exists and enumeration protection is ON
    if (user && Array.isArray(user.identities) && user.identities.length === 0) {
      markAdminCreated();
      setLoginMsg('ℹ️ Admin account pehle se ban chuka hai (sirf 1 baar banta hai). Password bhool gaye ho toh "Reset email bhejo" dabao.', false);
      return;
    }

    markAdminCreated();
    if (session && isAdmin(user)) {
      sessionUser = user;
      document.getElementById('loginOverlay').hidden = true;
      refreshEditBtn();
      openEditor();
      showToast('One-time admin account ban gaya!');
      return;
    }
    setLoginMsg('✅ Admin account ban gaya! Apne Gmail inbox me confirmation link par 1 baar click karo, phir isi password se Login karo.', true);
  }

  async function tryResetPassword() {
    if (!configReady() || !db) {
      setLoginMsg('⚠️ Backend setup abhi baki hai. Pehle config.js setup karo.', false);
      return;
    }
    const ownerEmail = String(CFG.ADMIN_EMAIL || '').trim().toLowerCase();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    if (!email || email !== ownerEmail) {
      setLoginMsg('❌ Reset email sirf owner email (' + ownerEmail + ') par bheja ja sakta hai.', false);
      return;
    }
    const btn = document.getElementById('resetPassBtn');
    if (btn) btn.disabled = true;
    setLoginMsg('⏳ Reset link bheja ja raha hai…', true);
    const redirectTo = window.location.origin + window.location.pathname;
    const result = await db.auth.resetPasswordForEmail(ownerEmail, { redirectTo: redirectTo });
    if (btn) btn.disabled = false;
    if (result.error) {
      setLoginMsg('❌ Reset email fail: ' + result.error.message, false);
      return;
    }
    setLoginMsg('📧 Password reset link ' + ownerEmail + ' par bhej diya! Gmail me link khol kar naya password set karo.', true);
  }

  document.getElementById('loginBtn').addEventListener('click', tryLogin);
  document.getElementById('createAccountBtn').addEventListener('click', tryCreateAdminAccount);
  document.getElementById('resetPassBtn').addEventListener('click', tryResetPassword);
  document.getElementById('loginPass').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') tryLogin();
  });

  document.getElementById('logoutBtn').addEventListener('click', async function () {
    if (db) await db.auth.signOut();
    sessionUser = null;
    editor.hidden = true;
    refreshEditBtn();
  });

  editor.querySelectorAll('.editor-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      switchEditorTab(tab.dataset.tab || 'hero');
    });
  });

  document.getElementById('e_heroVideo').addEventListener('input', syncHeroPreview);
  document.getElementById('e_heroPoster').addEventListener('input', syncHeroPreview);

  document.getElementById('addWorkBtn').addEventListener('click', function () {
    const box = document.getElementById('worksEditor');
    const card = workEditorCard(
      { title: 'Naye Video Ka Title', caption: 'Is video ke baare me ek line.', video: '', poster: '', vertical: true },
      box.children.length
    );
    box.appendChild(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setEditorStatus('Naya video / reel add ho gaya — file upload karo, title/caption likho, phir Save dabao.');
  });

  document.getElementById('addServiceBtn').addEventListener('click', function () {
    const box = document.getElementById('servicesEditor');
    const card = serviceEditorCard(
      { title: 'Nayi Service', desc: 'Short description likho.', tag: 'Custom' },
      box.children.length
    );
    box.appendChild(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setEditorStatus('Nayi service add ho gayi — Save dabana mat bhoolna.');
  });

  const heroDrop = document.getElementById('e_heroDrop');
  const heroPosterDrop = document.getElementById('e_heroPosterDrop');
  const quickUploadDrop = document.getElementById('quickUploadDrop');

  document.getElementById('gubCancelBtn').addEventListener('click', function () {
    if (typeof currentCancelFn === 'function') currentCancelFn();
  });

  bindDropzone(heroDrop, async function (files) {
    const file = files[0];
    if (!file) return;
    if (!/^video\//.test(file.type || '') && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name || '')) {
      setEditorStatus('⚠️ Sirf video file choose karo (MP4, WebM, MOV).', true);
      return;
    }
    const localUrl = URL.createObjectURL(file);
    const pv = document.getElementById('e_heroPreview');
    if (pv) {
      pv.src = localUrl;
      pv.hidden = false;
    }
    await uploadVideo(file, 'background', heroDrop, {
      onSuccess: function (url) {
        document.getElementById('e_heroVideo').value = url;
        syncHeroPreview();
        setEditorStatus('✅ Background video 100% upload ho gaya! Ab Save dabao, sab ko turant dikhega.');
      }
    });
    setTimeout(function () { URL.revokeObjectURL(localUrl); }, 2000);
  });

  bindDropzone(heroPosterDrop, async function (files) {
    const file = files[0];
    if (!file) return;
    await uploadVideo(file, 'posters', heroPosterDrop, {
      onSuccess: function (url) {
        document.getElementById('e_heroPoster').value = url;
        syncHeroPreview();
        setEditorStatus('✅ Background cover photo 100% upload ho gaya! Ab Save dabao.');
      }
    });
  });

  bindDropzone(quickUploadDrop, async function (files) {
    const list = Array.prototype.slice.call(files).filter(function (f) {
      return /^video\//.test(f.type || '') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name || '');
    });
    if (!list.length) {
      setEditorStatus('⚠️ Sirf video files choose karo (MP4, WebM, MOV).', true);
      return;
    }
    const box = document.getElementById('worksEditor');
    let okCount = 0;
    for (let idx = 0; idx < list.length; idx++) {
      const file = list[idx];
      const card = workEditorCard(
        {
          title: filenameToTitle(file.name),
          caption: '',
          video: '',
          poster: '',
          vertical: false
        },
        0
      );
      if (box.firstChild) box.insertBefore(card, box.firstChild);
      else box.appendChild(card);
      renumberWorkCards();
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      if (list.length > 1) {
        renderZoneProgress(quickUploadDrop, {
          phase: 'uploading',
          name: 'Queue (' + (idx + 1) + '/' + list.length + '): ' + file.name,
          pct: Math.round((idx / list.length) * 100),
          pctText: (idx + 1) + '/' + list.length,
          meta: 'Neeche card me live % chal raha hai…'
        });
      }
      if (typeof card._uploadVideoFile === 'function') {
        const ok = await card._uploadVideoFile(file);
        if (ok) okCount += 1;
      }
    }
    if (okCount === list.length) {
      renderZoneProgress(quickUploadDrop, {
        phase: 'done',
        name: list.length > 1 ? list.length + ' videos upload complete!' : list[0].name,
        pct: 100,
        pctText: '100% ✓',
        meta: 'Neeche card ready hai — Save dabao!'
      });
    } else if (okCount > 0) {
      renderZoneProgress(quickUploadDrop, {
        phase: 'error',
        name: okCount + ' / ' + list.length + ' videos uploaded',
        pct: Math.round((okCount / list.length) * 100),
        pctText: Math.round((okCount / list.length) * 100) + '%',
        meta: 'Kuch uploads fail/cancel hue — neeche Retry dabao'
      });
    } else {
      renderZoneProgress(quickUploadDrop, {
        phase: 'error',
        name: list[0].name,
        pct: 0,
        pctText: 'RETRY',
        meta: 'Upload complete nahi hua — neeche card me Retry dabao'
      });
    }
  });

  document.getElementById('exportBackupBtn').addEventListener('click', function () {
    const cfg = collect();
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'portfolio-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    setEditorStatus('📦 Backup JSON download ho gaya!');
  });

  document.getElementById('importBackupFile').addEventListener('change', function (ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        fillEditor(Object.assign({}, DEFAULT_CONTENT, parsed));
        switchEditorTab('hero');
        setEditorStatus('⬆️ Backup load ho gaya! Live karne ke liye neeche Save dabao.');
      } catch (_err) {
        setEditorStatus('❌ Ye valid JSON backup file nahi hai.', true);
      }
      ev.target.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('saveBtn').addEventListener('click', async function () {
    if (!db || !isAdmin(sessionUser)) {
      setEditorStatus('⚠️ Pehle admin login karo.', true);
      return;
    }
    const btn = document.getElementById('saveBtn');
    btn.disabled = true;
    setEditorStatus('⏳ Save ho raha hai…');
    const cfg = collect();
    const result = await db.from('portfolio_content').upsert({
      id: 1,
      content: cfg,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
    btn.disabled = false;
    if (result.error) {
      setEditorStatus(
        '❌ Save fail: ' + result.error.message +
        '\nCheck karo: SQL setup me admin email sahi dala tha?',
        true
      );
      return;
    }
    applyContent(cfg);
    setEditorStatus('✅ Save ho gaya! Ab ye change sab visitors ko turant dikhega.');
    showToast('Changes saved live');
  });

  document.getElementById('resetBtn').addEventListener('click', function () {
    fillEditor(JSON.parse(JSON.stringify(DEFAULT_CONTENT)));
    switchEditorTab('hero');
    setEditorStatus('↩️ Original text aa gaya. Sab ke liye lagu karne ke liye Save dabao.');
  });

  document.getElementById('changePasswordBtn').addEventListener('click', async function () {
    const pass = document.getElementById('newPassword').value;
    if (!db || !isAdmin(sessionUser)) { setEditorStatus('⚠️ Pehle admin login karo.', true); return; }
    if (pass.length < 8) { setEditorStatus('⚠️ Naya password kam se kam 8 characters ka rakho.', true); return; }
    const result = await db.auth.updateUser({ password: pass });
    if (result.error) {
      setEditorStatus('❌ Password change fail: ' + result.error.message, true);
      return;
    }
    document.getElementById('newPassword').value = '';
    setEditorStatus('🔑 Password badal gaya. Agli baar naye password se login karna.');
  });

  /* ===== Boot Sequence ===== */
  render(current);
  initFilters();
  initHeroControls();
  initColorLab();
  initLightbox();
  initScrollVisuals();
  initUIExtras();
  initHiddenAdminTriggers();
  initCursor();
  runPreloader();

  if (configReady() && window.supabase && window.supabase.createClient) {
    db = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_PUBLISHABLE_KEY);
    loadContent();
    subscribeRealtime();
    db.auth.getSession().then(function (result) {
      sessionUser = result.data && result.data.session ? result.data.session.user : null;
      if (sessionUser && !isAdmin(sessionUser)) {
        db.auth.signOut();
        sessionUser = null;
      }
      refreshEditBtn();
    });
    db.auth.onAuthStateChange(function (event, session) {
      sessionUser = session ? session.user : null;
      refreshEditBtn();
      if (event === 'PASSWORD_RECOVERY' && isAdmin(sessionUser)) {
        markAdminCreated();
        document.getElementById('loginOverlay').hidden = true;
        openEditor();
        statusEl.textContent = '🔑 Reset link verified! Neeche "Password badlo" me naya password save karo.';
        const np = document.getElementById('newPassword');
        if (np) {
          np.scrollIntoView({ behavior: 'smooth', block: 'center' });
          np.focus();
        }
      }
    });
  }
  syncCreateAccountBtn();
  refreshEditBtn();
})();
