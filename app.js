/* ==========================================================================
   ANTARIKSH DARSHAN - B2B LANDING PAGE
   Dynamic CMS Renderer, Interactive Sliders, Multilingual & Elementor Bridge
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const cms = window.AntarikshCMS;
    const defaultContent = cms ? cms.getDefaultSiteContent() : null;
    let activeContent = cms
        ? cms.mergeWithDefaults(window.SITE_CONTENT || defaultContent, defaultContent)
        : null;

    const urlParams = new URLSearchParams(window.location.search);
    const isEditorMode = urlParams.has('editor');
    let lastRenderedJsonBySection = {};
    let editorSelection = { section: null, itemIndex: null };

    // ==========================================
    // 1. STATE & SLIDER CONTROLLERS
    // ==========================================
    const header = document.getElementById('header');
    const hamburgerBtn = document.getElementById('hamburger-btn');
    const langSelect = document.getElementById('lang-select');

    const heroState = {
        currentSlide: 0,
        timer: null,
        duration: 6000,
        autoplay: true
    };

    const testimonialState = {
        current: 0,
        interval: null,
        duration: 8000
    };

    const caseState = {
        activeIndex: 0
    };

    function getSavedLang() {
        try {
            return localStorage.getItem('preferredLanguage') || 'en';
        } catch (err) {
            return 'en';
        }
    }

    function saveLang(lang) {
        try {
            localStorage.setItem('preferredLanguage', lang);
        } catch (err) {
            console.warn('Storage preference save blocked:', err);
        }
    }

    let currentLang = getSavedLang();

    // ==========================================
    // 2. HEADER SCROLL, MOBILE NAV & SMOOTH SCROLL
    // ==========================================
    function updateActiveNavLink() {
        const navLinks = document.querySelectorAll('.header__link');
        let currentSectionId = 'hero';
        const sections = document.querySelectorAll('main section');
        const scrollPosition = window.scrollY + 120;

        sections.forEach(section => {
            if (scrollPosition >= section.offsetTop && scrollPosition < (section.offsetTop + section.offsetHeight)) {
                currentSectionId = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            if (link.classList.contains('btn')) return;
            const href = link.getAttribute('href');
            if (href === `#${currentSectionId}`) {
                link.classList.add('header__link--active');
            } else {
                link.classList.remove('header__link--active');
            }
        });
    }

    window.addEventListener('scroll', () => {
        if (header) {
            if (window.scrollY > 50) {
                header.classList.add('header--scrolled');
            } else {
                header.classList.remove('header--scrolled');
            }
        }
        updateActiveNavLink();
    });

    function closeMobileNav() {
        const navMenu = document.getElementById('nav-menu');
        if (!navMenu || !hamburgerBtn) return;
        navMenu.classList.remove('header__nav--open');
        hamburgerBtn.classList.remove('active');
        hamburgerBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        const spans = hamburgerBtn.querySelectorAll('span');
        spans.forEach(span => { span.style.transform = 'none'; });
        if (spans[1]) spans[1].style.opacity = '1';
    }

    if (hamburgerBtn) {
        hamburgerBtn.addEventListener('click', () => {
            const navMenu = document.getElementById('nav-menu');
            if (!navMenu) return;
            const isOpen = navMenu.classList.toggle('header__nav--open');
            hamburgerBtn.classList.toggle('active');
            hamburgerBtn.setAttribute('aria-expanded', isOpen);
            document.body.style.overflow = isOpen ? 'hidden' : '';

            const spans = hamburgerBtn.querySelectorAll('span');
            if (hamburgerBtn.classList.contains('active')) {
                if (spans[0]) spans[0].style.transform = 'translateY(8px) rotate(45deg)';
                if (spans[1]) spans[1].style.opacity = '0';
                if (spans[2]) spans[2].style.transform = 'translateY(-8px) rotate(-45deg)';
            } else {
                spans.forEach(span => { span.style.transform = 'none'; });
                if (spans[1]) spans[1].style.opacity = '1';
            }
        });
    }

    function bindNavLinkEvents() {
        const navLinks = document.querySelectorAll('.header__link');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                if (isEditorMode) {
                    e.preventDefault();
                }
                closeMobileNav();
            });
        });
    }

    function smoothScrollTo(element, offset = 100, fallbackHash = null) {
        if (!element) {
            if (fallbackHash) window.location.hash = fallbackHash;
            return;
        }
        try {
            const rect = element.getBoundingClientRect();
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            window.scrollTo({
                top: rect.top + scrollTop - offset,
                behavior: 'smooth'
            });
        } catch (err) {
            if (fallbackHash) window.location.hash = fallbackHash;
        }
    }

    // ==========================================
    // 3. HERO SLIDER CONTROLLER
    // ==========================================
    function translateSliderTrack() {
        const sliderTrack = document.getElementById('slider-track-element');
        const sliderCards = document.querySelectorAll('.slider-card');
        if (!sliderTrack || !sliderCards.length) return;

        const firstCard = sliderCards[0];
        const cardWidth = firstCard.getBoundingClientRect().width || 200;
        const computedStyle = window.getComputedStyle(sliderTrack);
        const gap = parseFloat(computedStyle.gap) || 24;

        const offset = heroState.currentSlide > 0
            ? -(heroState.currentSlide * (cardWidth + gap))
            : 0;

        sliderTrack.style.transform = `translate3d(${offset}px, 0, 0)`;
    }

    function stopHeroCycle() {
        if (heroState.timer) {
            clearTimeout(heroState.timer);
            heroState.timer = null;
        }
        const progressBar = document.getElementById('hero-progress-element');
        if (progressBar) {
            progressBar.style.transition = 'none';
            progressBar.style.transform = 'scaleX(0)';
        }
    }

    function startHeroCycle() {
        stopHeroCycle();
        const slidesCount = document.querySelectorAll('.slider-card').length;
        if (!slidesCount || !heroState.autoplay || isEditorMode) return;

        const progressBar = document.getElementById('hero-progress-element');
        if (progressBar) {
            progressBar.style.transition = 'none';
            progressBar.style.transform = 'scaleX(0)';
            progressBar.offsetHeight;
            progressBar.style.transition = `transform ${heroState.duration}ms linear`;
            progressBar.style.transform = 'scaleX(1)';
        }

        heroState.timer = setTimeout(() => {
            const total = document.querySelectorAll('.slider-card').length;
            if (!total) return;
            const nextIndex = (heroState.currentSlide + 1) % total;
            transitionToSlide(nextIndex);
        }, heroState.duration);
    }

    function transitionToSlide(index, forceUpdate = false) {
        const sliderCards = document.querySelectorAll('.slider-card');
        if (!sliderCards.length) return;
        const safeIndex = Math.max(0, Math.min(index, sliderCards.length - 1));
        if (!forceUpdate && safeIndex === heroState.currentSlide) return;

        stopHeroCycle();
        heroState.currentSlide = safeIndex;

        const bgSlides = document.querySelectorAll('.hero__bg-slide');
        const heroTitles = document.querySelectorAll('.hero__title');
        const heroDescriptions = document.querySelectorAll('.hero__description');
        const expLabel = document.querySelector('.hero__experience-label');
        const heroCounter = document.getElementById('hero-counter-element');

        bgSlides.forEach((slide, i) => slide.classList.toggle('active', i === safeIndex));
        heroTitles.forEach((title, i) => title.classList.toggle('active', i === safeIndex));
        heroDescriptions.forEach((desc, i) => desc.classList.toggle('active', i === safeIndex));
        sliderCards.forEach((card, i) => card.classList.toggle('active', i === safeIndex));

        const numStr = String(safeIndex + 1).padStart(2, '0');
        const prefix = expLabel ? (expLabel.getAttribute('data-prefix') || 'Experience') : 'Experience';
        if (expLabel) expLabel.textContent = `${prefix} ${numStr}`;
        if (heroCounter) heroCounter.textContent = numStr;

        translateSliderTrack();
        startHeroCycle();
    }

    function bindHeroControls() {
        const sliderCards = document.querySelectorAll('.slider-card');
        const prevArrow = document.getElementById('prev-arrow');
        const nextArrow = document.getElementById('next-arrow');
        const discoverBtn = document.getElementById('discover-experience-btn');
        const requestProposalBtn = document.getElementById('request-proposal-btn');
        const sliderTrack = document.getElementById('slider-track-element');

        sliderCards.forEach((card, index) => {
            card.addEventListener('click', () => {
                transitionToSlide(index);
                if (isEditorMode) {
                    notifyParentSelection('hero', index);
                }
            });
        });

        if (prevArrow) {
            prevArrow.onclick = () => {
                const count = document.querySelectorAll('.slider-card').length;
                if (!count) return;
                const prevIndex = heroState.currentSlide - 1 < 0 ? count - 1 : heroState.currentSlide - 1;
                transitionToSlide(prevIndex);
            };
        }

        if (nextArrow) {
            nextArrow.onclick = () => {
                const count = document.querySelectorAll('.slider-card').length;
                if (!count) return;
                const nextIndex = (heroState.currentSlide + 1) % count;
                transitionToSlide(nextIndex);
            };
        }

        if (discoverBtn) {
            discoverBtn.onclick = (e) => {
                e.preventDefault();
                if (isEditorMode) {
                    notifyParentSelection('hero');
                    return;
                }
                const targetId = `exp-detail-${heroState.currentSlide}`;
                const targetElement = document.getElementById(targetId) || document.getElementById('experiences');
                smoothScrollTo(targetElement, 100, `#${targetId}`);
            };
        }

        if (requestProposalBtn) {
            requestProposalBtn.onclick = (e) => {
                if (isEditorMode) {
                    e.preventDefault();
                    notifyParentSelection('hero');
                    return;
                }
                const href = requestProposalBtn.getAttribute('href') || '#connect';
                if (href.startsWith('#')) {
                    e.preventDefault();
                    const targetEl = document.getElementById(href.slice(1));
                    smoothScrollTo(targetEl, 100, href);
                }
            };
        }

        if (sliderTrack) {
            let touchStartX = 0;
            let touchStartY = 0;
            sliderTrack.ontouchstart = (e) => {
                touchStartX = e.changedTouches[0].screenX;
                touchStartY = e.changedTouches[0].screenY;
            };
            sliderTrack.ontouchend = (e) => {
                const diffX = touchStartX - e.changedTouches[0].screenX;
                const diffY = touchStartY - e.changedTouches[0].screenY;
                const count = document.querySelectorAll('.slider-card').length;
                if (!count || Math.abs(diffX) <= Math.abs(diffY)) return;
                if (diffX > 50) {
                    transitionToSlide((heroState.currentSlide + 1) % count);
                } else if (-diffX > 50) {
                    transitionToSlide(heroState.currentSlide - 1 < 0 ? count - 1 : heroState.currentSlide - 1);
                }
            };
        }

        transitionToSlide(heroState.currentSlide, true);
    }

    window.addEventListener('resize', translateSliderTrack);

    // ==========================================
    // 4. TESTIMONIALS & CASE STUDY SWITCHERS
    // ==========================================
    function stopTestimonialCycle() {
        if (testimonialState.interval) {
            clearInterval(testimonialState.interval);
            testimonialState.interval = null;
        }
    }

    function showTestimonial(index) {
        const testSlides = document.querySelectorAll('.test-slide');
        const testDots = document.querySelectorAll('.test-dot');
        if (!testSlides.length) return;
        const safeIndex = Math.max(0, Math.min(index, testSlides.length - 1));

        testSlides.forEach((s, i) => s.classList.toggle('active', i === safeIndex));
        testDots.forEach((d, i) => d.classList.toggle('active', i === safeIndex));
        testimonialState.current = safeIndex;
    }

    function startTestimonialCycle() {
        stopTestimonialCycle();
        const testSlides = document.querySelectorAll('.test-slide');
        if (testSlides.length <= 1 || isEditorMode) return;
        testimonialState.interval = setInterval(() => {
            const slides = document.querySelectorAll('.test-slide');
            if (!slides.length) return;
            showTestimonial((testimonialState.current + 1) % slides.length);
        }, testimonialState.duration);
    }

    function bindTestimonialControls() {
        const testDots = document.querySelectorAll('.test-dot');
        testDots.forEach((dot, index) => {
            dot.addEventListener('click', () => {
                stopTestimonialCycle();
                showTestimonial(index);
                startTestimonialCycle();
                if (isEditorMode) notifyParentSelection('testimonials', index);
            });
        });
        showTestimonial(testimonialState.current);
        startTestimonialCycle();
    }

    function activateCaseTab(caseIndex) {
        const caseTabs = document.querySelectorAll('.case-tab');
        const caseSlides = document.querySelectorAll('.case-slide');
        if (!caseTabs.length || !caseSlides.length) return;
        const safeIndex = Math.max(0, Math.min(caseIndex, caseTabs.length - 1));
        caseState.activeIndex = safeIndex;

        caseTabs.forEach((t, i) => t.classList.toggle('active', i === safeIndex));
        caseSlides.forEach((slide, i) => {
            const isActive = i === safeIndex;
            slide.classList.toggle('active', isActive);
            if (!isActive) {
                const video = slide.querySelector('video');
                if (video) video.pause();
            }
        });
    }

    function rebindCaseSwitcher() {
        const caseTabs = document.querySelectorAll('.case-tab');
        caseTabs.forEach((tab, idx) => {
            tab.addEventListener('click', () => {
                const caseIndex = parseInt(tab.getAttribute('data-case'), 10);
                const target = Number.isNaN(caseIndex) ? idx : caseIndex;
                activateCaseTab(target);
                if (isEditorMode) notifyParentSelection('caseStudy', target);
            });
        });
        activateCaseTab(caseState.activeIndex);
    }

    // ==========================================
    // 5. PARTNER WITH US FORM SUBMISSION
    // ==========================================
    const rfpForm = document.getElementById('rfp-partnership-form');
    const successBox = document.getElementById('rfp-form-success');
    const formCard = document.getElementById('rfp-form-card');

    if (window.location.search.includes('submitted=true') && rfpForm && successBox) {
        rfpForm.style.display = 'none';
        successBox.style.display = 'block';
        successBox.style.opacity = '1';
        setTimeout(() => {
            if (formCard) {
                window.scrollTo({ top: formCard.offsetTop - 100, behavior: 'smooth' });
            }
        }, 400);
    }

    function showFormSuccess() {
        if (!rfpForm || !successBox) return;
        rfpForm.style.display = 'none';
        successBox.style.display = 'block';
        successBox.style.opacity = '1';
    }

    if (rfpForm) {
        rfpForm.addEventListener('submit', async (e) => {
            if (isEditorMode) {
                e.preventDefault();
                notifyParentSelection('partnerForm');
                return;
            }

            const partnerCfg = activeContent && activeContent.sections ? activeContent.sections.partnerForm : null;
            const formCfg = partnerCfg ? partnerCfg.formSettings : {};
            const dict = (typeof translations !== 'undefined' && translations[currentLang]) ? translations[currentLang].contact : null;

            const emailInput = rfpForm.querySelector('input[type="email"]');
            const telInput = rfpForm.querySelector('input[type="tel"]');

            if (emailInput && emailInput.value.trim()) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(emailInput.value.trim())) {
                    e.preventDefault();
                    alert(dict ? dict.validation_email : 'Please enter a valid email address.');
                    return;
                }
            }

            if (telInput && telInput.value.trim() && telInput.value.trim().length < 10) {
                e.preventDefault();
                alert(dict ? dict.validation_phone : 'Please enter a valid contact number.');
                return;
            }

            const redirectUrlInput = document.getElementById('form-redirect-url');
            if (redirectUrlInput) {
                redirectUrlInput.value = window.location.origin + window.location.pathname + '?submitted=true';
            }

            const submitBtn = rfpForm.querySelector('.form-submit-btn');
            const submitMode = (formCfg && formCfg.submitMode) || 'dual';

            const payload = {};
            const formData = new FormData(rfpForm);
            formData.forEach((value, key) => {
                if (!key.startsWith('_')) {
                    payload[key] = String(value);
                }
            });
            payload.language = currentLang;
            payload.submittedAt = new Date().toISOString();

            async function postSubmissionToBackend(dataPayload) {
                if (!window.location.protocol.startsWith('http')) return false;
                const endpoints = ['/api/submissions', 'api.php?route=submissions'];
                for (const ep of endpoints) {
                    try {
                        const res = await fetch(ep, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(dataPayload)
                        });
                        const ct = String(res.headers.get('content-type') || '');
                        if (res.ok && ct.includes('application/json')) {
                            const json = await res.json();
                            if (json && json.ok) return true;
                        }
                    } catch (_) {}
                }
                return false;
            }

            if (submitMode === 'formsubmit') {
                // Fire and forget local/PHP backup
                postSubmissionToBackend(payload);
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = (formCfg && formCfg.sendingText) || (dict ? dict.sending_inquiry : 'Sending Inquiry...');
                }
                return; // allow native POST
            }

            e.preventDefault();
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = (formCfg && formCfg.sendingText) || (dict ? dict.sending_inquiry : 'Sending Inquiry...');
            }

            let localSaved = await postSubmissionToBackend(payload);
            let remoteSent = false;

            // 2. Save to Firebase Firestore if configured
            if (typeof firebase !== 'undefined' && window.isFirebaseConfigured) {
                try {
                    if (!firebase.apps.length) firebase.initializeApp(window.firebaseConfig);
                    await firebase.firestore().collection('submissions').add(payload);
                    localSaved = true;
                } catch (_) {}
            }

            // 3. Forward to FormSubmit if dual mode
            if (submitMode === 'dual' && formCfg && formCfg.actionUrl) {
                const ajaxUrl = formCfg.actionUrl.replace('https://formsubmit.co/', 'https://formsubmit.co/ajax/');
                try {
                    const res = await fetch(ajaxUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        body: JSON.stringify({
                            ...payload,
                            _subject: formCfg.subject || 'New Astro Tourism Partnership Inquiry',
                            _template: 'table'
                        })
                    });
                    if (res.ok) remoteSent = true;
                } catch (_) {}
            }

            if (localSaved || remoteSent || submitMode === 'local') {
                showFormSuccess();
            } else {
                // Fallback to native form submission if AJAX failed
                rfpForm.submit();
            }
        });
    }

    // ==========================================
    // 6. DYNAMIC CMS RENDERER (ALL SECTIONS)
    // ==========================================
    function L(content, lang, enVal, defaultEnVal, customPath, i18nKey) {
        if (!cms) return enVal;
        const customTrans = (content.translations && content.translations[lang])
            ? cms.getByPath(content.translations[lang], customPath)
            : undefined;
        const dict = (typeof translations !== 'undefined' && translations[lang]) ? translations[lang] : null;
        return cms.pickLocalized(enVal, defaultEnVal, customTrans, i18nKey, dict, lang);
    }

    function applyGlobalStyles(content) {
        const colors = (content.global && content.global.colors) || {};
        const rootStyle = document.documentElement.style;
        const varMap = {
            primaryGold: '--clr-heritage-gold',
            primaryGoldLight: '--clr-heritage-gold-light',
            spaceBlack: '--clr-space-black',
            spaceDark: '--clr-space-dark',
            spaceNavy: '--clr-space-navy',
            heritageCream: '--clr-heritage-cream',
            heritageCreamDark: '--clr-heritage-cream-dark',
            textLight: '--clr-text-light',
            textMuted: '--clr-text-muted'
        };

        Object.entries(varMap).forEach(([key, cssVar]) => {
            if (colors[key]) {
                rootStyle.setProperty(cssVar, colors[key]);
            }
        });

        let styleTag = document.getElementById('cms-dynamic-styles');
        if (!styleTag) {
            styleTag = document.createElement('style');
            styleTag.id = 'cms-dynamic-styles';
            document.head.appendChild(styleTag);
        }

        const cssChunks = [];
        const allSectionContainers = {
            header: content.header,
            ...content.sections
        };

        Object.entries(allSectionContainers).forEach(([secId, secData]) => {
            if (!secData || !secData.style) return;
            const st = secData.style;
            const rules = [];
            if (st.bgColor) rules.push(`background: ${st.bgColor} !important; background-color: ${st.bgColor} !important;`);
            if (st.textColor) rules.push(`color: ${st.textColor} !important;`);
            if (st.paddingTop) rules.push(`padding-top: ${st.paddingTop} !important;`);
            if (st.paddingBottom) rules.push(`padding-bottom: ${st.paddingBottom} !important;`);
            if (rules.length) {
                cssChunks.push(`[data-cms-section="${secId}"] { ${rules.join(' ')} }`);
            }
            if (st.textColor) {
                cssChunks.push(`[data-cms-section="${secId}"] .section-title, [data-cms-section="${secId}"] .exp-card__desc, [data-cms-section="${secId}"] .pitch-point__desc, [data-cms-section="${secId}"] .contact-info__text { color: ${st.textColor}; }`);
            }
            if (st.accentColor) {
                cssChunks.push(`[data-cms-section="${secId}"] .section-subtitle, [data-cms-section="${secId}"] .text-gold, [data-cms-section="${secId}"] .exp-card__icon, [data-cms-section="${secId}"] .pitch-point__num, [data-cms-section="${secId}"] .requirement-item__icon { color: ${st.accentColor} !important; }`);
            }
            if (st.cardBg && secId === 'experiences') {
                cssChunks.push(`[data-cms-section="experiences"] .exp-card { background-color: ${st.cardBg} !important; }`);
            }
            if (st.customCss) {
                cssChunks.push(st.customCss);
            }

            // Custom classes
            const secEl = document.querySelector(`[data-cms-section="${secId}"]`);
            if (secEl) {
                const prevCustom = secEl.getAttribute('data-cms-custom-class');
                if (prevCustom) {
                    prevCustom.split(/\s+/).filter(Boolean).forEach(cls => secEl.classList.remove(cls));
                }
                if (st.customClass) {
                    st.customClass.split(/\s+/).filter(Boolean).forEach(cls => secEl.classList.add(cls));
                    secEl.setAttribute('data-cms-custom-class', st.customClass);
                } else {
                    secEl.removeAttribute('data-cms-custom-class');
                }
            }
        });

        if (content.global && content.global.customCss) {
            cssChunks.push(content.global.customCss);
        }

        styleTag.textContent = cssChunks.join('\n');
    }

    function applySectionOrderAndVisibility(content) {
        const root = document.getElementById('cms-sections-root');
        if (root && content.global && Array.isArray(content.global.sectionOrder)) {
            const desiredOrder = content.global.sectionOrder;
            const currentOrder = Array.from(root.children).map(el => el.getAttribute('data-cms-section'));
            const needsReorder = desiredOrder.some((id, idx) => currentOrder[idx] !== id);
            if (needsReorder) {
                desiredOrder.forEach(secId => {
                    const secEl = root.querySelector(`[data-cms-section="${secId}"]`);
                    if (secEl) root.appendChild(secEl);
                });
            }
        }

        const allSections = {
            header: content.header,
            ...content.sections
        };

        Object.entries(allSections).forEach(([secId, secData]) => {
            const el = document.querySelector(`[data-cms-section="${secId}"]`);
            if (!el || !secData) return;
            const isVisible = secData.visible !== false;
            if (isVisible) {
                el.classList.remove('cms-section-hidden', 'cms-editor-ghost-hidden');
            } else {
                if (isEditorMode) {
                    el.classList.remove('cms-section-hidden');
                    el.classList.add('cms-editor-ghost-hidden');
                } else {
                    el.classList.add('cms-section-hidden');
                    el.classList.remove('cms-editor-ghost-hidden');
                }
            }
        });
    }

    function renderHeader(content, lang) {
        const hdr = content.header;
        const defHdr = defaultContent.header;
        const headerEl = document.querySelector('[data-cms-section="header"]');
        if (!headerEl || !hdr) return;

        const spaceLogoLink = headerEl.querySelector('.header__logos a');
        const spaceLogoImg = headerEl.querySelector('.logo-space-india');
        const astroLogoImg = headerEl.querySelector('.logo-astro-tourism');
        if (spaceLogoLink && hdr.spaceLogoLink) spaceLogoLink.setAttribute('href', hdr.spaceLogoLink);
        if (spaceLogoImg && hdr.spaceLogo && spaceLogoImg.getAttribute('src') !== hdr.spaceLogo) spaceLogoImg.setAttribute('src', hdr.spaceLogo);
        if (astroLogoImg && hdr.astroLogo && astroLogoImg.getAttribute('src') !== hdr.astroLogo) astroLogoImg.setAttribute('src', hdr.astroLogo);

        const langWrap = headerEl.querySelector('.lang-selector');
        if (langWrap) {
            langWrap.style.display = hdr.showLanguageSwitcher === false ? 'none' : 'inline-flex';
        }

        const navMenu = document.getElementById('nav-menu');
        if (navMenu && Array.isArray(hdr.navLinks)) {
            navMenu.innerHTML = hdr.navLinks.map((link, idx) => {
                const defLink = defHdr.navLinks[idx] || {};
                const label = L(content, lang, link.label, defLink.label, `header.navLinks.${idx}.label`, link.i18nKey);
                const cls = link.isCta
                    ? 'btn btn--outline-gold btn--sm header__link'
                    : `header__link${idx === 0 ? ' header__link--active' : ''}`;
                return `<a href="${cms.escapeHtml(link.href || '#')}" class="${cls}">${cms.sanitizeHtml(label)}</a>`;
            }).join('');
            bindNavLinkEvents();
            updateActiveNavLink();
        }
    }

    function renderBanner(content, lang) {
        const sec = content.sections.banner;
        const def = defaultContent.sections.banner;
        const el = document.querySelector('[data-cms-section="banner"]');
        if (!el || !sec) return;

        const img = el.querySelector('.event-banner-img');
        const titleEl = el.querySelector('.event-banner-title');
        if (img) {
            if (sec.image && img.getAttribute('src') !== sec.image) img.setAttribute('src', sec.image);
            img.setAttribute('alt', L(content, lang, sec.imageAlt, def.imageAlt, 'sections.banner.imageAlt', 'event_banner.alt'));
        }
        if (titleEl) {
            titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, sec.title, def.title, 'sections.banner.title', 'event_banner.title'));
        }
    }

    function renderHero(content, lang, options = {}) {
        const hero = content.sections.hero;
        const defHero = defaultContent.sections.hero;
        const heroEl = document.getElementById('hero');
        if (!heroEl || !hero) return;

        heroState.autoplay = hero.autoplay !== false;
        heroState.duration = Math.max(1500, cms.parseNumber(hero.slideDurationMs) || 6000);

        const slides = Array.isArray(hero.slides) ? hero.slides : [];
        if (typeof options.activeItemIndex === 'number' && options.activeSection === 'hero') {
            heroState.currentSlide = Math.max(0, Math.min(options.activeItemIndex, Math.max(0, slides.length - 1)));
        } else if (heroState.currentSlide >= slides.length) {
            heroState.currentSlide = 0;
        }

        const bgContainer = heroEl.querySelector('.hero__bg-container');
        const titleContainer = heroEl.querySelector('.hero__title-container');
        const descContainer = heroEl.querySelector('.hero__description-container');
        const trackEl = document.getElementById('slider-track-element');
        const expLabel = heroEl.querySelector('.hero__experience-label');
        const discoverBtn = document.getElementById('discover-experience-btn');
        const requestBtn = document.getElementById('request-proposal-btn');

        const prefix = L(content, lang, hero.experiencePrefix, defHero.experiencePrefix, 'sections.hero.experiencePrefix', 'hero.experience_label');
        if (expLabel) {
            expLabel.setAttribute('data-prefix', prefix);
            expLabel.textContent = `${prefix} ${String(heroState.currentSlide + 1).padStart(2, '0')}`;
        }

        if (bgContainer) {
            bgContainer.innerHTML = slides.map((s, idx) =>
                `<div class="hero__bg-slide${idx === heroState.currentSlide ? ' active' : ''}" style="background-image: url('${cms.escapeHtml(s.bgImage)}');"></div>`
            ).join('');
        }

        if (titleContainer) {
            titleContainer.innerHTML = slides.map((s, idx) => {
                const defSlide = defHero.slides[idx] || {};
                const titleHtml = L(content, lang, s.title, defSlide.title, `sections.hero.slides.${idx}.title`, `hero.title_${idx}`);
                return `<h1 class="hero__title${idx === heroState.currentSlide ? ' active' : ''}" data-index="${idx}">${cms.sanitizeHtml(titleHtml)}</h1>`;
            }).join('');
        }

        if (descContainer) {
            descContainer.innerHTML = slides.map((s, idx) => {
                const defSlide = defHero.slides[idx] || {};
                const subHtml = L(content, lang, s.subtitle, defSlide.subtitle, `sections.hero.slides.${idx}.subtitle`, `hero.subtitle_${idx}`);
                const descHtml = L(content, lang, s.description, defSlide.description, `sections.hero.slides.${idx}.description`, `hero.description_${idx}`);
                return `
                    <p class="hero__description${idx === heroState.currentSlide ? ' active' : ''}" data-index="${idx}">
                        <span class="hero__subtitle">${cms.sanitizeHtml(subHtml)}</span>
                        <span class="hero__desc-text">${cms.sanitizeHtml(descHtml)}</span>
                    </p>
                `;
            }).join('');
        }

        if (trackEl) {
            trackEl.innerHTML = slides.map((s, idx) => {
                const defSlide = defHero.slides[idx] || {};
                const cardTitle = L(content, lang, s.cardTitle, defSlide.cardTitle, `sections.hero.slides.${idx}.cardTitle`, `hero.card_title_${idx}`);
                return `
                    <div class="slider-card${idx === heroState.currentSlide ? ' active' : ''}" data-index="${idx}" data-cms-item="${idx}" style="background-image: url('${cms.escapeHtml(s.bgImage)}');">
                        <div class="slider-card__content">
                            <span class="slider-card__num">${String(idx + 1).padStart(2, '0')}</span>
                            <h3 class="slider-card__title">${cms.sanitizeHtml(cardTitle)}</h3>
                        </div>
                    </div>
                `;
            }).join('');
        }

        if (discoverBtn) {
            discoverBtn.textContent = L(content, lang, hero.primaryCtaText, defHero.primaryCtaText, 'sections.hero.primaryCtaText', 'hero.discover_experience');
        }
        if (requestBtn) {
            requestBtn.textContent = L(content, lang, hero.secondaryCtaText, defHero.secondaryCtaText, 'sections.hero.secondaryCtaText', 'hero.request_proposal');
            requestBtn.setAttribute('href', hero.secondaryCtaHref || '#connect');
        }

        bindHeroControls();
    }

    function renderExperiences(content, lang) {
        const exp = content.sections.experiences;
        const defExp = defaultContent.sections.experiences;
        const secEl = document.getElementById('experiences');
        if (!secEl || !exp) return;

        const subEl = secEl.querySelector('.section-subtitle');
        const titleEl = secEl.querySelector('.section-title');
        const gridEl = secEl.querySelector('.exp-grid');

        if (subEl) subEl.innerHTML = cms.sanitizeHtml(L(content, lang, exp.subtitle, defExp.subtitle, 'sections.experiences.subtitle', 'experiences.subtitle'));
        if (titleEl) titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, exp.title, defExp.title, 'sections.experiences.title', 'experiences.title'));

        if (gridEl) {
            const preservedVideos = new Map();
            gridEl.querySelectorAll('.exp-card video').forEach((vid) => {
                const srcEl = vid.querySelector('source');
                const src = srcEl ? srcEl.getAttribute('src') : vid.getAttribute('src');
                if (src) preservedVideos.set(src, vid);
            });

            gridEl.classList.remove('exp-grid--cols-1', 'exp-grid--cols-3');
            if (Number(exp.columns) === 1) gridEl.classList.add('exp-grid--cols-1');
            if (Number(exp.columns) === 3) gridEl.classList.add('exp-grid--cols-3');

            const cards = Array.isArray(exp.cards) ? exp.cards : [];
            gridEl.innerHTML = cards.map((card, idx) => {
                const defCard = defExp.cards[idx] || {};
                const numLabel = L(content, lang, card.numLabel, defCard.numLabel, `sections.experiences.cards.${idx}.numLabel`, `experiences.card_num_${idx}`);
                const title = L(content, lang, card.title, defCard.title, `sections.experiences.cards.${idx}.title`, `experiences.card_title_${idx}`);
                const desc = L(content, lang, card.description, defCard.description, `sections.experiences.cards.${idx}.description`, `experiences.card_desc_${idx}`);
                const specsTitle = L(content, lang, card.specsTitle, defCard.specsTitle, `sections.experiences.cards.${idx}.specsTitle`, `experiences.b2b_title_${idx}`);

                let mediaHtml = '';
                if (card.mediaType === 'video') {
                    if (preservedVideos.has(card.mediaUrl)) {
                        mediaHtml = `<div class="cms-video-slot" data-video-src="${cms.escapeHtml(card.mediaUrl)}"></div>`;
                    } else {
                        mediaHtml = `
                            <video class="exp-card__video" autoplay loop muted playsinline ${card.posterUrl ? `poster="${cms.escapeHtml(card.posterUrl)}"` : ''}>
                                <source src="${cms.escapeHtml(card.mediaUrl)}" type="video/mp4">
                                Your browser does not support the video tag.
                            </video>
                        `;
                    }
                } else {
                    mediaHtml = `<img src="${cms.escapeHtml(card.mediaUrl)}" alt="${cms.escapeHtml(card.mediaAlt || title)}" class="exp-card__img-thumbnail">`;
                }

                const specsList = Array.isArray(card.specs) ? card.specs : [];
                const specsHtml = specsList.map((sp, spIdx) => {
                    const defSp = (defCard.specs && defCard.specs[spIdx]) || {};
                    const combinedEn = `${sp.label} <strong>${sp.value}</strong>`;
                    const defCombinedEn = defSp.label ? `${defSp.label} <strong>${defSp.value}</strong>` : '';
                    const customTrans = (content.translations && content.translations[lang])
                        ? cms.getByPath(content.translations[lang], `sections.experiences.cards.${idx}.specs.${spIdx}`)
                        : null;
                    const dict = (typeof translations !== 'undefined' && translations[lang]) ? translations[lang] : null;
                    let itemHtml = combinedEn;
                    if (lang !== 'en') {
                        if (customTrans && (customTrans.label || customTrans.value)) {
                            itemHtml = `${cms.escapeHtml(customTrans.label || sp.label)} <strong>${cms.escapeHtml(customTrans.value || sp.value)}</strong>`;
                        } else if (sp.label === defSp.label && sp.value === defSp.value && dict) {
                            const i18nVal = cms.getByPath(dict, `experiences.b2b_item_${idx}_${spIdx + 1}`);
                            if (i18nVal) itemHtml = i18nVal;
                        }
                    }
                    return `<li class="exp-card__b2b-item">${cms.sanitizeHtml(itemHtml)}</li>`;
                }).join('');

                return `
                    <div class="exp-card" id="exp-detail-${idx}" data-cms-item="${idx}">
                        <div>
                            <span class="exp-card__num">${cms.sanitizeHtml(numLabel)}</span>
                            <div class="exp-card__icon"><i class="${cms.escapeHtml(card.icon || 'fa-solid fa-star')}"></i></div>
                            <h3 class="exp-card__title">${cms.sanitizeHtml(title)}</h3>
                            <p class="exp-card__desc">${cms.sanitizeHtml(desc)}</p>
                        </div>
                        <div class="exp-card__thumbnail-container">
                            ${mediaHtml}
                        </div>
                        <div class="exp-card__b2b">
                            <span class="exp-card__b2b-title">${cms.sanitizeHtml(specsTitle)}</span>
                            <ul class="exp-card__b2b-list">
                                ${specsHtml}
                            </ul>
                        </div>
                    </div>
                `;
            }).join('');

            gridEl.querySelectorAll('.cms-video-slot').forEach((slot) => {
                const src = slot.getAttribute('data-video-src');
                const vid = preservedVideos.get(src);
                if (vid) slot.replaceWith(vid);
            });
        }
    }

    function renderBenefits(content, lang) {
        const ben = content.sections.benefits;
        const defBen = defaultContent.sections.benefits;
        const secEl = document.getElementById('benefits');
        if (!secEl || !ben) return;

        const subEl = secEl.querySelector('.section-subtitle');
        const titleEl = secEl.querySelector('.pitch-content__tagline');
        const pointsWrap = secEl.querySelector('.pitch-points');
        const imgEl = secEl.querySelector('.pitch-image');
        const captionEl = secEl.querySelector('.pitch-image-container span');

        if (subEl) subEl.innerHTML = cms.sanitizeHtml(L(content, lang, ben.subtitle, defBen.subtitle, 'sections.benefits.subtitle', 'pitch.subtitle'));
        if (titleEl) titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, ben.title, defBen.title, 'sections.benefits.title', 'pitch.title'));

        if (imgEl) {
            if (ben.image && imgEl.getAttribute('src') !== ben.image) imgEl.setAttribute('src', ben.image);
            imgEl.setAttribute('alt', L(content, lang, ben.imageAlt, defBen.imageAlt, 'sections.benefits.imageAlt', 'pitch.image_alt'));
            imgEl.style.objectPosition = ben.imagePosition || '50% 15%';
        }
        if (captionEl) {
            captionEl.innerHTML = cms.sanitizeHtml(L(content, lang, ben.imageCaption, defBen.imageCaption, 'sections.benefits.imageCaption', 'pitch.image_caption'));
        }

        if (pointsWrap) {
            const points = Array.isArray(ben.points) ? ben.points : [];
            pointsWrap.innerHTML = points.map((pt, idx) => {
                const defPt = defBen.points[idx] || {};
                const num = L(content, lang, pt.num, defPt.num, `sections.benefits.points.${idx}.num`, `pitch.point_num_${idx + 1}`);
                const pTitle = L(content, lang, pt.title, defPt.title, `sections.benefits.points.${idx}.title`, `pitch.point_title_${idx + 1}`);
                const pDesc = L(content, lang, pt.description, defPt.description, `sections.benefits.points.${idx}.description`, `pitch.point_desc_${idx + 1}`);
                return `
                    <div class="pitch-point" data-cms-item="${idx}">
                        <div class="pitch-point__num">${cms.sanitizeHtml(num)}</div>
                        <div>
                            <h3 class="pitch-point__title">${cms.sanitizeHtml(pTitle)}</h3>
                            <p class="pitch-point__desc">${cms.sanitizeHtml(pDesc)}</p>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    function renderCaseStudy(content, lang, options = {}) {
        const cs = content.sections.caseStudy;
        const defCs = defaultContent.sections.caseStudy;
        const secEl = document.getElementById('case-study');
        if (!secEl || !cs) return;

        const subEl = secEl.querySelector('.section-subtitle');
        const titleEl = secEl.querySelector('.section-title');
        if (subEl) subEl.innerHTML = cms.sanitizeHtml(L(content, lang, cs.subtitle, defCs.subtitle, 'sections.caseStudy.subtitle', 'case.subtitle'));
        if (titleEl) titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, cs.title, defCs.title, 'sections.caseStudy.title', 'case.title'));

        const items = Array.isArray(cs.items) ? cs.items : [];
        if (typeof options.activeItemIndex === 'number' && options.activeSection === 'caseStudy') {
            caseState.activeIndex = Math.max(0, Math.min(options.activeItemIndex, Math.max(0, items.length - 1)));
        } else if (caseState.activeIndex >= items.length) {
            caseState.activeIndex = 0;
        }

        const tabsContainer = document.getElementById('case-study-tabs-container');
        const slidesContainer = document.getElementById('case-study-slides-container');
        if (!tabsContainer || !slidesContainer) return;

        tabsContainer.innerHTML = items.map((item, idx) => {
            const defItem = defCs.items[idx] || {};
            const tabLabel = L(content, lang, item.tabTitle, defItem.tabTitle, `sections.caseStudy.items.${idx}.tabTitle`, `case.tab_${idx}`);
            return `<button class="case-tab${idx === caseState.activeIndex ? ' active' : ''}" data-case="${idx}">${cms.sanitizeHtml(tabLabel)}</button>`;
        }).join('');

        slidesContainer.innerHTML = items.map((item, idx) => {
            const defItem = defCs.items[idx] || {};
            const badge = L(content, lang, item.badge, defItem.badge, `sections.caseStudy.items.${idx}.badge`, `case.badge_${idx}`);
            const title = L(content, lang, item.title, defItem.title, `sections.caseStudy.items.${idx}.title`, `case.title_${idx}`);
            const desc = L(content, lang, item.desc, defItem.desc, `sections.caseStudy.items.${idx}.desc`, `case.desc_${idx}`);
            const p1 = L(content, lang, item.paragraph1, defItem.paragraph1, `sections.caseStudy.items.${idx}.paragraph1`, `case.paragraph_${idx}_1`);
            const p2 = L(content, lang, item.paragraph2, defItem.paragraph2, `sections.caseStudy.items.${idx}.paragraph2`, `case.paragraph_${idx}_2`);
            const p3 = L(content, lang, item.paragraph3, defItem.paragraph3, `sections.caseStudy.items.${idx}.paragraph3`, `case.paragraph_${idx}_3`);
            const videoCap = L(content, lang, item.videoCaption, defItem.videoCaption, `sections.caseStudy.items.${idx}.videoCaption`, `case.video_caption_${idx}`);

            const stats = Array.isArray(item.stats) ? item.stats : [];
            const statsHtml = stats.map((st, sIdx) => {
                const defSt = (defItem.stats && defItem.stats[sIdx]) || {};
                const sNum = L(content, lang, st.number, defSt.number, `sections.caseStudy.items.${idx}.stats.${sIdx}.number`, `case.stat_num_${idx}_${sIdx + 1}`);
                const sLbl = L(content, lang, st.label, defSt.label, `sections.caseStudy.items.${idx}.stats.${sIdx}.label`, `case.stat_label_${idx}_${sIdx + 1}`);
                return `
                    <div class="case-stat">
                        <div class="case-stat__number">${cms.sanitizeHtml(sNum)}</div>
                        <div class="case-stat__label">${cms.sanitizeHtml(sLbl)}</div>
                    </div>
                `;
            }).join('');

            const videoHtml = item.videoUrl ? `
                <div class="case-video-wrap" style="margin-bottom: 3rem; border: 1px solid rgba(27, 38, 79, 0.12); padding: 0.75rem; background-color: var(--clr-heritage-cream-dark); border-radius: 4px; box-shadow: 0 10px 30px rgba(0,0,0,0.05);">
                    <video controls ${item.videoPoster ? `poster="${cms.escapeHtml(item.videoPoster)}"` : ''} style="width: 100%; border-radius: 2px; display: block; outline: none;">
                        <source src="${cms.escapeHtml(item.videoUrl)}" type="video/mp4">
                        Your browser does not support the video tag.
                    </video>
                    <div class="case-img-caption" style="margin-top: 0.75rem; font-weight: 600; font-size: 0.8rem; color: var(--clr-text-dark-muted); text-align: center;">
                        ${cms.sanitizeHtml(videoCap)}
                    </div>
                </div>
            ` : '';

            const imgs = Array.isArray(item.images) ? item.images : [];
            const imgsHtml = imgs.length ? `
                <div class="case-images">
                    ${imgs.map((im, imIdx) => {
                        const defIm = (defItem.images && defItem.images[imIdx]) || {};
                        const imCap = L(content, lang, im.caption, defIm.caption, `sections.caseStudy.items.${idx}.images.${imIdx}.caption`, `case.image_caption_${idx}_${imIdx + 1}`);
                        return `
                            <div class="case-img-wrap">
                                <img src="${cms.escapeHtml(im.url)}" alt="${cms.escapeHtml(im.alt || imCap || title)}">
                                <div class="case-img-caption">${cms.sanitizeHtml(imCap)}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : '';

            return `
                <div class="case-grid case-slide${idx === caseState.activeIndex ? ' active' : ''}" id="case-slide-${idx}" data-cms-item="${idx}">
                    <div class="case-meta">
                        <span class="case-meta__badge">${cms.sanitizeHtml(badge)}</span>
                        <h2 class="case-meta__title">${cms.sanitizeHtml(title)}</h2>
                        <p class="case-meta__desc" style="font-size: 1.15rem; line-height: 1.6; color: var(--clr-text-dark-muted);">${cms.sanitizeHtml(desc)}</p>
                        <div class="case-meta__stats">${statsHtml}</div>
                    </div>
                    <div class="case-content">
                        ${p1 ? `<p>${cms.sanitizeHtml(p1)}</p>` : ''}
                        ${p2 ? `<p>${cms.sanitizeHtml(p2)}</p>` : ''}
                        ${videoHtml}
                        ${p3 ? `<p>${cms.sanitizeHtml(p3)}</p>` : ''}
                        ${imgsHtml}
                    </div>
                </div>
            `;
        }).join('');

        rebindCaseSwitcher();
    }

    function renderProposal(content, lang) {
        const prop = content.sections.proposal;
        const defProp = defaultContent.sections.proposal;
        const secEl = document.getElementById('proposal-specs');
        if (!secEl || !prop) return;

        const subEl = secEl.querySelector('.section-subtitle');
        const titleEl = secEl.querySelector('.section-title');
        const tableTitleEl = secEl.querySelector('.proposal-grid h3');
        const tableEl = secEl.querySelector('.proposal-table');
        const paymentBox = secEl.querySelector('.payment-terms-box');
        const reqBox = secEl.querySelector('.requirements-box');

        if (subEl) subEl.innerHTML = cms.sanitizeHtml(L(content, lang, prop.subtitle, defProp.subtitle, 'sections.proposal.subtitle', 'proposal.subtitle'));
        if (titleEl) titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, prop.title, defProp.title, 'sections.proposal.title', 'proposal.title'));
        if (tableTitleEl) tableTitleEl.innerHTML = cms.sanitizeHtml(L(content, lang, prop.tableTitle, defProp.tableTitle, 'sections.proposal.tableTitle', 'proposal.table_header_budget'));

        if (tableEl) {
            const cols = prop.columns || defProp.columns;
            const thHead = L(content, lang, cols.head, defProp.columns.head, 'sections.proposal.columns.head', 'proposal.th_head');
            const thDesc = L(content, lang, cols.desc, defProp.columns.desc, 'sections.proposal.columns.desc', 'proposal.th_desc');
            const thCost = L(content, lang, cols.cost, defProp.columns.cost, 'sections.proposal.columns.cost', 'proposal.th_cost');

            const rows = Array.isArray(prop.rows) ? prop.rows : [];
            const rowsHtml = rows.map((row, idx) => {
                const defRow = defProp.rows[idx] || {};
                const rHead = L(content, lang, row.head, defRow.head, `sections.proposal.rows.${idx}.head`, `proposal.row_head_${idx + 1}`);
                const rDesc = L(content, lang, row.desc, defRow.desc, `sections.proposal.rows.${idx}.desc`, `proposal.row_desc_${idx + 1}`);
                const rCost = L(content, lang, row.cost, defRow.cost, `sections.proposal.rows.${idx}.cost`, `proposal.row_cost_${idx + 1}`);
                return `
                    <tr data-cms-item="${idx}">
                        <td><strong>${cms.sanitizeHtml(rHead)}</strong></td>
                        <td>${cms.sanitizeHtml(rDesc)}</td>
                        <td>${cms.sanitizeHtml(rCost)}</td>
                    </tr>
                `;
            }).join('');

            const autoTotals = prop.autoCalculate !== false ? cms.calculateProposalTotals(prop) : null;
            const subHead = L(content, lang, prop.subtotal.head, defProp.subtotal.head, 'sections.proposal.subtotal.head', 'proposal.row_head_subtotal');
            const subDesc = L(content, lang, prop.subtotal.desc, defProp.subtotal.desc, 'sections.proposal.subtotal.desc', 'proposal.row_desc_subtotal');
            const subCost = autoTotals ? autoTotals.subtotalFormatted : prop.subtotal.cost;

            const gstHead = autoTotals ? autoTotals.gstLabel : L(content, lang, prop.gst.head, defProp.gst.head, 'sections.proposal.gst.head', 'proposal.row_head_gst');
            const gstDesc = L(content, lang, prop.gst.desc, defProp.gst.desc, 'sections.proposal.gst.desc', 'proposal.row_desc_gst');
            const gstCost = autoTotals ? autoTotals.gstFormatted : prop.gst.cost;

            const grandHead = L(content, lang, prop.grandTotal.head, defProp.grandTotal.head, 'sections.proposal.grandTotal.head', 'proposal.row_head_grandtotal');
            const grandDesc = L(content, lang, prop.grandTotal.desc, defProp.grandTotal.desc, 'sections.proposal.grandTotal.desc', 'proposal.row_desc_grandtotal');
            const grandCost = autoTotals ? autoTotals.grandFormatted : prop.grandTotal.cost;

            tableEl.innerHTML = `
                <thead>
                    <tr>
                        <th>${cms.sanitizeHtml(thHead)}</th>
                        <th>${cms.sanitizeHtml(thDesc)}</th>
                        <th>${cms.sanitizeHtml(thCost)}</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr class="proposal-table__total">
                        <td><strong>${cms.sanitizeHtml(subHead)}</strong></td>
                        <td>${cms.sanitizeHtml(subDesc)}</td>
                        <td>${cms.sanitizeHtml(subCost)}</td>
                    </tr>
                    <tr class="proposal-table__total" style="background-color: transparent; border-top: none;">
                        <td><strong>${cms.sanitizeHtml(gstHead)}</strong></td>
                        <td>${cms.sanitizeHtml(gstDesc)}</td>
                        <td>${cms.sanitizeHtml(gstCost)}</td>
                    </tr>
                    <tr class="proposal-table__total" style="background-color: rgba(247, 159, 53, 0.15); border-top: 2px solid var(--clr-heritage-gold); font-size: 1.1rem;">
                        <td><strong>${cms.sanitizeHtml(grandHead)}</strong></td>
                        <td><strong>${cms.sanitizeHtml(grandDesc)}</strong></td>
                        <td><strong>${cms.sanitizeHtml(grandCost)}</strong></td>
                    </tr>
                </tbody>
            `;
        }

        if (paymentBox) {
            const pTitle = L(content, lang, prop.paymentTermsTitle, defProp.paymentTermsTitle, 'sections.proposal.paymentTermsTitle', 'proposal.payment_terms_title');
            const pList = Array.isArray(prop.paymentTerms) ? prop.paymentTerms : [];
            const pHtml = pList.map((pt, idx) => {
                const defPt = defProp.paymentTerms[idx] || {};
                const dict = (typeof translations !== 'undefined' && translations[lang]) ? translations[lang] : null;
                let termHtml = `<strong>${cms.escapeHtml(pt.label)}</strong> – ${cms.sanitizeHtml(pt.text)}`;
                if (lang !== 'en') {
                    const customPt = (content.translations && content.translations[lang])
                        ? cms.getByPath(content.translations[lang], `sections.proposal.paymentTerms.${idx}`)
                        : null;
                    if (customPt && (customPt.label || customPt.text)) {
                        termHtml = `<strong>${cms.escapeHtml(customPt.label || pt.label)}</strong> – ${cms.sanitizeHtml(customPt.text || pt.text)}`;
                    } else if (pt.label === defPt.label && pt.text === defPt.text && dict) {
                        const i18nTerm = cms.getByPath(dict, `proposal.payment_term_${idx + 1}`);
                        if (i18nTerm) termHtml = i18nTerm;
                    }
                }
                return `<li style="display: flex; gap: 0.5rem;"><i class="fa-solid fa-circle-check" style="color: var(--clr-heritage-gold); margin-top: 0.15rem; flex-shrink: 0;"></i><span>${cms.sanitizeHtml(termHtml)}</span></li>`;
            }).join('');

            paymentBox.innerHTML = `
                <h4 style="font-family: var(--ff-body); font-weight: 700; font-size: 0.95rem; margin-bottom: 0.75rem; color: var(--clr-space-navy); text-transform: uppercase; letter-spacing: 0.05em;">${cms.sanitizeHtml(pTitle)}</h4>
                <ul style="list-style: none; padding-left: 0; display: grid; gap: 0.5rem; font-size: 0.85rem; color: var(--clr-text-dark-muted);">
                    ${pHtml}
                </ul>
            `;
        }

        if (reqBox) {
            const reqTitle = L(content, lang, prop.requirementsTitle, defProp.requirementsTitle, 'sections.proposal.requirementsTitle', 'proposal.requirements_title');
            const reqs = Array.isArray(prop.requirements) ? prop.requirements : [];
            const reqHtml = reqs.map((rq, idx) => {
                const defRq = defProp.requirements[idx] || {};
                const rTitle = L(content, lang, rq.title, defRq.title, `sections.proposal.requirements.${idx}.title`, `proposal.req_head_${idx + 1}`);
                const rDesc = L(content, lang, rq.description, defRq.description, `sections.proposal.requirements.${idx}.description`, `proposal.req_desc_${idx + 1}`);
                return `
                    <li class="requirement-item">
                        <div class="requirement-item__icon"><i class="${cms.escapeHtml(rq.icon || 'fa-solid fa-circle-check')}"></i></div>
                        <div>
                            <h4 class="requirement-item__title">${cms.sanitizeHtml(rTitle)}</h4>
                            <p class="requirement-item__desc">${cms.sanitizeHtml(rDesc)}</p>
                        </div>
                    </li>
                `;
            }).join('');

            reqBox.innerHTML = `
                <h3 class="requirements-title">${cms.sanitizeHtml(reqTitle)}</h3>
                <ul class="requirements-list">${reqHtml}</ul>
            `;
        }
    }

    function renderGallery(content, lang) {
        const gal = content.sections.gallery;
        const defGal = defaultContent.sections.gallery;
        const secEl = document.getElementById('gallery');
        if (!secEl || !gal) return;

        const subEl = secEl.querySelector('.section-subtitle');
        const titleEl = secEl.querySelector('.section-title');
        const gridEl = document.getElementById('gallery-grid-container');

        if (subEl) subEl.innerHTML = cms.sanitizeHtml(L(content, lang, gal.subtitle, defGal.subtitle, 'sections.gallery.subtitle', 'gallery.subtitle'));
        if (titleEl) titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, gal.title, defGal.title, 'sections.gallery.title', 'gallery.title'));

        if (gridEl) {
            gridEl.classList.remove('gallery-grid--uniform', 'gallery-grid--cols-2', 'gallery-grid--cols-3', 'gallery-grid--cols-4');
            if (gal.columns && gal.columns !== 'asymmetric') {
                gridEl.classList.add('gallery-grid--uniform', `gallery-grid--cols-${gal.columns}`);
            }

            const items = Array.isArray(gal.items) ? gal.items : [];
            gridEl.innerHTML = items.map((item, idx) => {
                const defItem = defGal.items[idx] || {};
                const gTitle = L(content, lang, item.title, defItem.title, `sections.gallery.items.${idx}.title`, `gallery.item_title_${idx}`);
                const gLoc = L(content, lang, item.location, defItem.location, `sections.gallery.items.${idx}.location`, `gallery.item_loc_${idx}`);
                let spanStyle = '';
                if (item.span && item.span !== 'auto') {
                    const [c, r] = item.span.split('x');
                    spanStyle = `style="grid-column: span ${parseInt(c, 10) || 1}; grid-row: span ${parseInt(r, 10) || 1};"`;
                }
                return `
                    <div class="gallery-item" data-cms-item="${idx}" ${spanStyle}>
                        <img src="${cms.escapeHtml(item.imageUrl)}" alt="${cms.escapeHtml(item.alt || gTitle)}">
                        <div class="gallery-item__overlay">
                            <div>
                                <h4 class="gallery-item__title">${cms.sanitizeHtml(gTitle)}</h4>
                                <span class="gallery-item__loc">${cms.sanitizeHtml(gLoc)}</span>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    function renderTestimonials(content, lang, options = {}) {
        const tm = content.sections.testimonials;
        const defTm = defaultContent.sections.testimonials;
        const secEl = document.getElementById('testimonials');
        if (!secEl || !tm) return;

        testimonialState.duration = Math.max(2000, cms.parseNumber(tm.autoplayMs) || 8000);
        const items = Array.isArray(tm.items) ? tm.items : [];
        if (typeof options.activeItemIndex === 'number' && options.activeSection === 'testimonials') {
            testimonialState.current = Math.max(0, Math.min(options.activeItemIndex, Math.max(0, items.length - 1)));
        } else if (testimonialState.current >= items.length) {
            testimonialState.current = 0;
        }

        const sliderEl = secEl.querySelector('.test-slider');
        if (!sliderEl) return;

        const slidesHtml = items.map((item, idx) => {
            const defItem = defTm.items[idx] || {};
            const tText = L(content, lang, item.text, defItem.text, `sections.testimonials.items.${idx}.text`, `testimonials.slide_text_${idx}`);
            const tAuthor = L(content, lang, item.author, defItem.author, `sections.testimonials.items.${idx}.author`, `testimonials.slide_author_${idx}`);
            const tRole = L(content, lang, item.role, defItem.role, `sections.testimonials.items.${idx}.role`, `testimonials.slide_role_${idx}`);
            return `
                <div class="test-slide${idx === testimonialState.current ? ' active' : ''}" data-index="${idx}" data-cms-item="${idx}">
                    <div class="test-slide__quote-icon">“</div>
                    <p class="test-slide__text">${cms.sanitizeHtml(tText)}</p>
                    <div class="test-slide__author">
                        <span class="test-slide__name">${cms.sanitizeHtml(tAuthor)}</span>
                        <span class="test-slide__role">${cms.sanitizeHtml(tRole)}</span>
                    </div>
                </div>
            `;
        }).join('');

        const dotsHtml = `
            <div class="test-dots">
                ${items.map((_, idx) => `<div class="test-dot${idx === testimonialState.current ? ' active' : ''}" data-index="${idx}"></div>`).join('')}
            </div>
        `;

        sliderEl.innerHTML = slidesHtml + dotsHtml;
        bindTestimonialControls();
    }

    function renderPartnerForm(content, lang) {
        const pf = content.sections.partnerForm;
        const defPf = defaultContent.sections.partnerForm;
        const secEl = document.getElementById('connect');
        if (!secEl || !pf) return;

        const subEl = secEl.querySelector('.contact-info .section-subtitle');
        const titleEl = secEl.querySelector('.contact-info__title');
        const textEl = secEl.querySelector('.contact-info__text');
        const detailsEl = secEl.querySelector('.contact-details');

        if (subEl) subEl.innerHTML = cms.sanitizeHtml(L(content, lang, pf.subtitle, defPf.subtitle, 'sections.partnerForm.subtitle', 'contact.subtitle'));
        if (titleEl) titleEl.innerHTML = cms.sanitizeHtml(L(content, lang, pf.title, defPf.title, 'sections.partnerForm.title', 'contact.title'));
        if (textEl) textEl.innerHTML = cms.sanitizeHtml(L(content, lang, pf.text, defPf.text, 'sections.partnerForm.text', 'contact.text'));

        if (detailsEl) {
            const details = Array.isArray(pf.contactDetails) ? pf.contactDetails : [];
            const detailKeys = ['contact.label_email', 'contact.label_phone', 'contact.label_hq'];
            detailsEl.innerHTML = details.map((dt, idx) => {
                const defDt = defPf.contactDetails[idx] || {};
                const lbl = L(content, lang, dt.label, defDt.label, `sections.partnerForm.contactDetails.${idx}.label`, detailKeys[idx]);
                const val = idx === 2
                    ? L(content, lang, dt.value, defDt.value, `sections.partnerForm.contactDetails.${idx}.value`, 'contact.value_hq')
                    : dt.value;
                const valHtml = dt.href
                    ? `<a href="${cms.escapeHtml(dt.href)}">${cms.sanitizeHtml(val)}</a>`
                    : cms.sanitizeHtml(val);
                return `
                    <div class="contact-detail">
                        <div class="contact-detail__icon"><i class="${cms.escapeHtml(dt.icon || 'fa-solid fa-circle-info')}"></i></div>
                        <div>
                            <div class="contact-detail__label">${cms.sanitizeHtml(lbl)}</div>
                            <div class="contact-detail__value">${valHtml}</div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        const fCfg = pf.formSettings || defPf.formSettings;
        if (rfpForm) {
            rfpForm.setAttribute('action', fCfg.actionUrl || 'https://formsubmit.co/dirpp@space-foundation.org');
            const subjEl = document.getElementById('form-subject-input');
            if (subjEl) subjEl.value = fCfg.subject || 'New Astro Tourism Partnership Inquiry';
        }

        const fieldsWrap = document.getElementById('rfp-fields-container');
        if (fieldsWrap) {
            const fields = Array.isArray(pf.fields) ? pf.fields : [];
            const legacyFieldMap = {
                'official-name': { l: 'contact.form_label_name', p: 'contact.form_placeholder_name' },
                'agency-name': { l: 'contact.form_label_org', p: 'contact.form_placeholder_org' },
                'official-email': { l: 'contact.form_label_email', p: 'contact.form_placeholder_email' },
                'official-phone': { l: 'contact.form_label_phone', p: 'contact.form_placeholder_phone' },
                'official-location': { l: 'contact.form_label_location', p: 'contact.form_placeholder_location' }
            };

            fieldsWrap.innerHTML = fields.map((fld, idx) => {
                const defFld = defPf.fields[idx] || {};
                const legacy = legacyFieldMap[fld.id] || {};
                const lbl = L(content, lang, fld.label, defFld.label, `sections.partnerForm.fields.${idx}.label`, legacy.l);
                const ph = L(content, lang, fld.placeholder, defFld.placeholder, `sections.partnerForm.fields.${idx}.placeholder`, legacy.p);
                const fullCls = fld.width === 'full' ? ' form-group--full' : '';
                const reqAttr = fld.required ? ' required' : '';
                const fieldId = cms.escapeHtml(fld.id || `cms-field-${idx}`);
                const fieldName = cms.escapeHtml(fld.name || `field_${idx}`);

                let controlHtml = '';
                if (fld.type === 'textarea') {
                    controlHtml = `<textarea class="form-input" id="${fieldId}" name="${fieldName}" placeholder="${cms.escapeHtml(ph)}"${reqAttr}></textarea>`;
                } else if (fld.type === 'select') {
                    const opts = String(fld.options || '')
                        .split(/[\n,]/)
                        .map(s => s.trim())
                        .filter(Boolean);
                    controlHtml = `
                        <select class="form-input" id="${fieldId}" name="${fieldName}"${reqAttr}>
                            <option value="">${cms.escapeHtml(ph || 'Select an option...')}</option>
                            ${opts.map(opt => `<option value="${cms.escapeHtml(opt)}">${cms.escapeHtml(opt)}</option>`).join('')}
                        </select>
                    `;
                } else {
                    const inputType = ['text', 'email', 'tel', 'number', 'date', 'url'].includes(fld.type) ? fld.type : 'text';
                    controlHtml = `<input class="form-input" type="${inputType}" id="${fieldId}" name="${fieldName}" placeholder="${cms.escapeHtml(ph)}"${reqAttr}>`;
                }

                return `
                    <div class="form-group${fullCls}" data-cms-item="${idx}">
                        <label class="form-label" for="${fieldId}">${cms.sanitizeHtml(lbl)}</label>
                        ${controlHtml}
                    </div>
                `;
            }).join('');
        }

        const submitBtn = rfpForm ? rfpForm.querySelector('.form-submit-btn') : null;
        if (submitBtn) {
            submitBtn.textContent = L(content, lang, fCfg.submitButtonText, defPf.formSettings.submitButtonText, 'sections.partnerForm.formSettings.submitButtonText', 'contact.form_submit_btn');
        }

        if (successBox) {
            const sTitle = successBox.querySelector('h3');
            const sText = successBox.querySelector('p');
            const sBtn = successBox.querySelector('a');
            if (sTitle) sTitle.innerHTML = cms.sanitizeHtml(L(content, lang, fCfg.successTitle, defPf.formSettings.successTitle, 'sections.partnerForm.formSettings.successTitle', 'contact.success_title'));
            if (sText) sText.innerHTML = cms.sanitizeHtml(L(content, lang, fCfg.successText, defPf.formSettings.successText, 'sections.partnerForm.formSettings.successText', 'contact.success_text'));
            if (sBtn) {
                sBtn.textContent = L(content, lang, fCfg.successBtnText, defPf.formSettings.successBtnText, 'sections.partnerForm.formSettings.successBtnText', 'contact.success_return_btn');
                sBtn.setAttribute('href', fCfg.successBtnUrl || 'https://space-india.com');
            }
        }
    }

    function renderFooter(content, lang) {
        const ft = content.sections.footer;
        const defFt = defaultContent.sections.footer;
        const footerEl = document.querySelector('footer.footer');
        if (!footerEl || !ft) return;

        const brandDescEl = footerEl.querySelector('.footer-brand__desc');
        if (brandDescEl) {
            brandDescEl.innerHTML = cms.sanitizeHtml(L(content, lang, ft.brandDesc, defFt.brandDesc, 'sections.footer.brandDesc', 'footer.brand_desc'));
        }

        const linksTitleEl = footerEl.querySelector('.footer-links__title');
        const linksListEl = footerEl.querySelector('.footer-links__list');
        if (linksTitleEl) {
            linksTitleEl.innerHTML = cms.sanitizeHtml(L(content, lang, ft.linksTitle, defFt.linksTitle, 'sections.footer.linksTitle', 'footer.links_title'));
        }
        if (linksListEl && Array.isArray(ft.links)) {
            linksListEl.innerHTML = ft.links.map((lk, idx) => {
                const defLk = defFt.links[idx] || {};
                const lbl = L(content, lang, lk.label, defLk.label, `sections.footer.links.${idx}.label`, `footer.link_${idx}`);
                return `<li><a href="${cms.escapeHtml(lk.href || '#')}" class="footer-links__link">${cms.sanitizeHtml(lbl)}</a></li>`;
            }).join('');
        }

        const contactCol = footerEl.querySelector('.footer-contact');
        if (contactCol) {
            const cTitle = L(content, lang, ft.contactTitle, defFt.contactTitle, 'sections.footer.contactTitle', 'footer.contact_title');
            const emailLbl = L(content, lang, 'Email:', 'Email:', 'sections.footer.emailLabel', 'footer.contact_email_label');
            const phoneLbl = L(content, lang, 'Phone:', 'Phone:', 'sections.footer.phoneLabel', 'footer.contact_phone_label');
            const addrLbl = L(content, lang, 'Address:', 'Address:', 'sections.footer.addressLabel', 'footer.contact_address_label');
            const addrVal = L(content, lang, ft.address, defFt.address, 'sections.footer.address', 'footer.contact_address_value');
            const socialsHtml = (Array.isArray(ft.socials) ? ft.socials : []).map(sc =>
                `<a href="${cms.escapeHtml(sc.url || '#')}" target="_blank" rel="noopener" class="footer-social-link"><i class="${cms.escapeHtml(sc.icon)}"></i></a>`
            ).join('');

            contactCol.innerHTML = `
                <h4 class="footer-contact__title">${cms.sanitizeHtml(cTitle)}</h4>
                <p class="footer-contact__item"><strong>${cms.sanitizeHtml(emailLbl)}</strong> <a href="mailto:${cms.escapeHtml(ft.email)}" style="color: var(--clr-text-muted);">${cms.escapeHtml(ft.email)}</a></p>
                <p class="footer-contact__item"><strong>${cms.sanitizeHtml(phoneLbl)}</strong> ${cms.escapeHtml(ft.phone)}</p>
                <p class="footer-contact__item"><strong>${cms.sanitizeHtml(addrLbl)}</strong> <span>${cms.sanitizeHtml(addrVal)}</span></p>
                <div class="footer-socials">${socialsHtml}</div>
            `;
        }

        const bottomEl = footerEl.querySelector('.footer-bottom');
        if (bottomEl) {
            const copy = L(content, lang, ft.copyright, defFt.copyright, 'sections.footer.copyright', 'footer.copyright');
            const sub = L(content, lang, ft.subtitle, defFt.subtitle, 'sections.footer.subtitle', 'footer.subtitle');
            bottomEl.innerHTML = `<p>${cms.sanitizeHtml(copy)}</p><div class="footer-bottom__right"><p>${cms.sanitizeHtml(sub)}</p><a href="admin.html" class="footer-admin-link" title="Open Elementor Visual Studio"><i class="fa-solid fa-wand-magic-sparkles"></i> Studio</a></div>`;
        }
    }

    function renderSiteContent(content, lang = 'en', options = {}) {
        if (!cms || !content) return;
        activeContent = cms.mergeWithDefaults(content, defaultContent);
        currentLang = lang;

        // Title & RTL
        const titleStr = L(activeContent, lang, activeContent.global.pageTitle, defaultContent.global.pageTitle, 'global.pageTitle', 'title');
        if (titleStr) document.title = titleStr;

        if (lang === 'ur') {
            document.body.classList.add('rtl-layout');
            document.body.setAttribute('dir', 'rtl');
        } else {
            document.body.classList.remove('rtl-layout');
            document.body.removeAttribute('dir');
        }

        applyGlobalStyles(activeContent);
        applySectionOrderAndVisibility(activeContent);

        const changed = options.changedSection;
        const shouldRender = (secName) => !changed || changed === secName || changed === 'all';

        if (shouldRender('header')) renderHeader(activeContent, lang);
        if (shouldRender('banner')) renderBanner(activeContent, lang);
        if (shouldRender('hero')) renderHero(activeContent, lang, options);
        if (shouldRender('experiences')) renderExperiences(activeContent, lang);
        if (shouldRender('benefits')) renderBenefits(activeContent, lang);
        if (shouldRender('caseStudy')) renderCaseStudy(activeContent, lang, options);
        if (shouldRender('proposal')) renderProposal(activeContent, lang);
        if (shouldRender('gallery')) renderGallery(activeContent, lang);
        if (shouldRender('testimonials')) renderTestimonials(activeContent, lang, options);
        if (shouldRender('partnerForm')) renderPartnerForm(activeContent, lang);
        if (shouldRender('footer')) renderFooter(activeContent, lang);

        if (isEditorMode) {
            refreshEditorOverlays();
            applyEditorHighlight(options.activeSection || editorSelection.section, options.activeItemIndex ?? editorSelection.itemIndex);
        }

        window.dispatchEvent(new Event('resize'));
    }

    // ==========================================
    // 7. LANGUAGE DROPDOWN HANDLER
    // ==========================================
    if (langSelect) {
        langSelect.value = currentLang;
        langSelect.addEventListener('change', (e) => {
            const selectedLang = e.target.value;
            saveLang(selectedLang);
            renderSiteContent(activeContent, selectedLang);
        });
    }

    // Initial synchronous render from site-content.js
    if (activeContent) {
        renderSiteContent(activeContent, currentLang);
    }

    // ==========================================
    // 8. LIVE CONTENT FETCH & FIREBASE SYNC
    // ==========================================
    function getBrowserPublishedIfNewer(liveUpdatedAt) {
        try {
            const hasSession = sessionStorage.getItem('antariksh_static_auth') === '1'
                || (() => {
                    const p = localStorage.getItem('antariksh_static_auth_persist');
                    if (!p) return false;
                    const parsedP = JSON.parse(p);
                    return Boolean(parsedP && parsedP.exp > Date.now());
                })()
                || urlParams.has('preview');
            if (!hasSession) return null;
            const raw = localStorage.getItem('antariksh_cms_browser_published');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.sections) return null;
            const localTime = Date.parse(parsed.updatedAt || '');
            const liveTime = Date.parse(liveUpdatedAt || '');
            if (!Number.isNaN(localTime) && (Number.isNaN(liveTime) || localTime > liveTime)) {
                return parsed;
            }
            if (!Number.isNaN(localTime) && !Number.isNaN(liveTime) && liveTime >= localTime) {
                localStorage.removeItem('antariksh_cms_browser_published');
            }
        } catch (_) {}
        return null;
    }

    async function loadFreshJson() {
        if (isEditorMode || !window.location.protocol.startsWith('http')) return;
        let liveJson = null;
        try {
            const res = await fetch(`site-content.json?t=${Date.now()}`, { cache: 'no-store' });
            if (res.ok) {
                liveJson = await res.json();
            }
        } catch (_) {
            // Static / offline fallback already rendered
        }
        const localOverride = getBrowserPublishedIfNewer(
            (liveJson && liveJson.updatedAt) || (activeContent && activeContent.updatedAt)
        );
        const chosen = localOverride || liveJson;
        if (chosen && (!activeContent || chosen.updatedAt !== activeContent.updatedAt)) {
            renderSiteContent(chosen, currentLang);
        }
    }

    loadFreshJson();

    if (!isEditorMode && typeof firebase !== 'undefined' && window.isFirebaseConfigured) {
        try {
            if (!firebase.apps.length) {
                firebase.initializeApp(window.firebaseConfig);
            }
            const db = firebase.firestore();
            db.collection('site_config').doc('main').get().then((doc) => {
                if (doc.exists && doc.data() && doc.data().payload) {
                    renderSiteContent(doc.data().payload, currentLang);
                }
            }).catch(err => console.warn('Firestore site_config load skipped:', err));
        } catch (err) {
            console.error('Failed to initialize Firebase database client:', err);
        }
    }

    // ==========================================
    // 9. ELEMENTOR VISUAL EDITOR BRIDGE (?editor=1)
    // ==========================================
    function notifyParentSelection(section, itemIndex = null) {
        if (!isEditorMode || window.parent === window) return;
        editorSelection = { section, itemIndex };
        applyEditorHighlight(section, itemIndex);
        window.parent.postMessage({
            type: 'CMS_SELECT',
            section,
            itemIndex
        }, '*');
    }

    function notifyParentAction(action, section) {
        if (!isEditorMode || window.parent === window) return;
        window.parent.postMessage({
            type: 'CMS_SECTION_ACTION',
            action,
            section
        }, '*');
    }

    function applyEditorHighlight(section, itemIndex) {
        document.querySelectorAll('[data-cms-section]').forEach(el => {
            el.classList.toggle('cms-editor-selected', el.getAttribute('data-cms-section') === section);
        });
        document.querySelectorAll('[data-cms-item]').forEach(el => {
            const parentSec = el.closest('[data-cms-section]');
            const parentKey = parentSec ? parentSec.getAttribute('data-cms-section') : null;
            const idx = parseInt(el.getAttribute('data-cms-item'), 10);
            el.classList.toggle('cms-editor-item-selected', parentKey === section && idx === itemIndex);
        });
    }

    function refreshEditorOverlays() {
        if (!isEditorMode || !cms) return;
        document.body.classList.add('cms-editor-mode');

        document.querySelectorAll('[data-cms-section]').forEach(secEl => {
            const secId = secEl.getAttribute('data-cms-section');
            const meta = cms.SECTION_META[secId] || { label: secId };
            let toolbar = secEl.querySelector(':scope > .cms-editor-toolbar');
            if (!toolbar) {
                toolbar = document.createElement('div');
                toolbar.className = 'cms-editor-toolbar';
                const canMove = !meta.lockOrder;
                toolbar.innerHTML = `
                    <span class="cms-editor-toolbar__label" data-act="edit"><i class="${meta.icon || 'fa-solid fa-pen'}"></i> ${cms.escapeHtml(meta.label)}</span>
                    ${canMove ? `<button type="button" class="cms-editor-toolbar__btn" data-act="up" title="Move Section Up"><i class="fa-solid fa-arrow-up"></i></button>` : ''}
                    ${canMove ? `<button type="button" class="cms-editor-toolbar__btn" data-act="down" title="Move Section Down"><i class="fa-solid fa-arrow-down"></i></button>` : ''}
                    <button type="button" class="cms-editor-toolbar__btn" data-act="toggle" title="Show/Hide Section"><i class="fa-solid fa-eye"></i></button>
                `;
                secEl.appendChild(toolbar);

                toolbar.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    const btn = e.target.closest('[data-act]');
                    if (!btn) return;
                    const act = btn.getAttribute('data-act');
                    if (act === 'edit') notifyParentSelection(secId);
                    else notifyParentAction(act, secId);
                });
            }
        });
    }

    if (isEditorMode) {
        refreshEditorOverlays();

        // Click anywhere on preview sections/items to jump straight to that editor field
        document.body.addEventListener('click', (e) => {
            if (e.target.closest('.cms-editor-toolbar')) return;
            if (e.target.closest('.case-tab, .slider-card, .hero__arrow, .test-dot, .lang-selector')) return;

            const anchor = e.target.closest('a');
            if (anchor) e.preventDefault();

            const itemEl = e.target.closest('[data-cms-item]');
            const secEl = e.target.closest('[data-cms-section]');
            if (secEl) {
                const secId = secEl.getAttribute('data-cms-section');
                const itemIdx = itemEl ? parseInt(itemEl.getAttribute('data-cms-item'), 10) : null;
                notifyParentSelection(secId, Number.isNaN(itemIdx) ? null : itemIdx);
            }
        }, true);

        window.addEventListener('message', (event) => {
            const msg = event.data;
            if (!msg || typeof msg !== 'object') return;

            if (msg.type === 'CMS_UPDATE' && msg.content) {
                const lang = msg.lang || currentLang || 'en';
                if (langSelect && langSelect.value !== lang) langSelect.value = lang;
                editorSelection = {
                    section: msg.activeSection || editorSelection.section,
                    itemIndex: msg.activeItemIndex ?? editorSelection.itemIndex
                };
                renderSiteContent(msg.content, lang, {
                    changedSection: msg.changedSection || 'all',
                    activeSection: msg.activeSection,
                    activeItemIndex: msg.activeItemIndex
                });
            } else if (msg.type === 'CMS_SCROLL_TO' && msg.section) {
                const secEl = document.querySelector(`[data-cms-section="${msg.section}"]`);
                if (secEl) {
                    secEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    applyEditorHighlight(msg.section, msg.itemIndex ?? null);
                }
            }
        });

        if (window.parent !== window) {
            window.parent.postMessage({ type: 'CMS_PREVIEW_READY' }, '*');
        }
    } else if (
        ['localhost', '127.0.0.1'].includes(window.location.hostname) ||
        urlParams.has('admin') ||
        urlParams.has('edit') ||
        (() => {
            try {
                if (sessionStorage.getItem('antariksh_static_auth') === '1') return true;
                const persistRaw = localStorage.getItem('antariksh_static_auth_persist');
                if (persistRaw) {
                    const persist = JSON.parse(persistRaw);
                    if (persist && persist.exp > Date.now()) return true;
                }
            } catch (_) {}
            return false;
        })()
    ) {
        // Floating Elementor studio button (visible on localhost, ?edit/?admin, or active studio session)
        const fab = document.createElement('a');
        fab.href = 'admin.html';
        fab.className = 'cms-local-edit-fab';
        fab.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i><span>Edit with Elementor</span>';
        document.body.appendChild(fab);
    }
});
