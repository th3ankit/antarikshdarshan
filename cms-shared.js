/* ==========================================================================
   ANTARIKSH DARSHAN - SHARED CMS SCHEMA, DEFAULTS & UTILITIES
   Works in Browser (window.AntarikshCMS) & Node.js (module.exports)
   ========================================================================== */

(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    if (typeof root !== 'undefined') {
        root.AntarikshCMS = api;
    }
})(typeof window !== 'undefined' ? window : globalThis, function () {

    const SUPPORTED_LANGUAGES = [
        { code: 'en', label: 'EN', name: 'English' },
        { code: 'hi', label: 'HI', name: 'हिन्दी' },
        { code: 'mr', label: 'MR', name: 'मराठी' },
        { code: 'te', label: 'TE', name: 'తెలుగు' },
        { code: 'ta', label: 'TA', name: 'தமிழ்' },
        { code: 'kn', label: 'KN', name: 'ಕನ್ನಡ' },
        { code: 'pa', label: 'PA', name: 'ਪੰਜਾਬੀ' },
        { code: 'ur', label: 'UR', name: 'اردو' }
    ];

    const SECTION_META = {
        header: { id: 'header', label: 'Header & Navigation', icon: 'fa-solid fa-compass', domId: 'header', lockOrder: true },
        banner: { id: 'banner', label: 'Home — Event Banner', icon: 'fa-solid fa-panorama', domSelector: '.event-banner-section' },
        hero: { id: 'hero', label: 'Home — Hero Slider', icon: 'fa-solid fa-star', domId: 'hero' },
        experiences: { id: 'experiences', label: 'Experiences', icon: 'fa-solid fa-rocket', domId: 'experiences' },
        benefits: { id: 'benefits', label: 'Benefits', icon: 'fa-solid fa-award', domId: 'benefits' },
        caseStudy: { id: 'caseStudy', label: 'Case Study', icon: 'fa-solid fa-earth-asia', domId: 'case-study' },
        proposal: { id: 'proposal', label: 'Proposal', icon: 'fa-solid fa-file-invoice-dollar', domId: 'proposal-specs' },
        gallery: { id: 'gallery', label: 'Gallery', icon: 'fa-solid fa-images', domId: 'gallery' },
        testimonials: { id: 'testimonials', label: 'Testimonials', icon: 'fa-solid fa-quote-left', domId: 'testimonials' },
        partnerForm: { id: 'partnerForm', label: 'Partner With Us Form', icon: 'fa-solid fa-handshake', domId: 'connect' },
        footer: { id: 'footer', label: 'Footer', icon: 'fa-solid fa-shoe-prints', domSelector: 'footer.footer', lockOrder: true }
    };

    const DEFAULT_SECTION_ORDER = [
        'banner',
        'hero',
        'experiences',
        'benefits',
        'caseStudy',
        'proposal',
        'gallery',
        'testimonials',
        'partnerForm'
    ];

    function createDefaultStyle() {
        return {
            bgColor: '',
            textColor: '',
            accentColor: '',
            cardBg: '',
            paddingTop: '',
            paddingBottom: '',
            customId: '',
            customClass: '',
            customCss: ''
        };
    }

    function getDefaultSiteContent() {
        return {
            version: 1,
            updatedAt: '2026-12-07T00:00:00.000Z',
            global: {
                pageTitle: 'Antariksh Darshan | Premium Astrotourism & Space Science Initiatives by Space India',
                colors: {
                    primaryGold: '#F79F35',
                    primaryGoldLight: '#ffbe76',
                    spaceBlack: '#050a18',
                    spaceDark: '#0a1128',
                    spaceNavy: '#1b264f',
                    heritageCream: '#fbf9f5',
                    heritageCreamDark: '#f5f0e6',
                    textLight: '#ffffff',
                    textMuted: '#a5b0c7'
                },
                sectionOrder: [...DEFAULT_SECTION_ORDER],
                customCss: ''
            },
            header: {
                visible: true,
                spaceLogo: 'assets/logo-space-india.png',
                spaceLogoLink: 'https://space-india.com',
                astroLogo: 'assets/logo-astro-tourism.png',
                showLanguageSwitcher: true,
                navLinks: [
                    { label: 'Home', href: '#hero', isCta: false, i18nKey: 'nav.home' },
                    { label: 'Experiences', href: '#experiences', isCta: false, i18nKey: 'nav.experiences' },
                    { label: 'Benefits', href: '#benefits', isCta: false, i18nKey: 'nav.benefits' },
                    { label: 'Case Study', href: '#case-study', isCta: false, i18nKey: 'nav.case_study' },
                    { label: 'Proposal', href: '#proposal-specs', isCta: false, i18nKey: 'nav.proposal' },
                    { label: 'Gallery', href: '#gallery', isCta: false, i18nKey: 'nav.gallery' },
                    { label: 'Partner With Us', href: '#connect', isCta: true, i18nKey: 'nav.partner_with_us' }
                ],
                style: createDefaultStyle()
            },
            sections: {
                banner: {
                    visible: true,
                    image: 'assets/main-event-banner.jpg',
                    imageAlt: 'Antariksh Darshan Main Event Banner',
                    title: "Bringing India's Premier Astrotourism Festival to Indian Heritage Sites",
                    style: createDefaultStyle()
                },
                hero: {
                    visible: true,
                    experiencePrefix: 'Experience',
                    autoplay: true,
                    slideDurationMs: 6000,
                    primaryCtaText: 'Discover Experience',
                    secondaryCtaText: 'Request Proposal',
                    secondaryCtaHref: '#connect',
                    slides: [
                        {
                            id: 'slide-0',
                            bgImage: 'assets/indian-kids-planetarium.jpg',
                            cardTitle: 'Astro Dome',
                            title: 'Digital Planetarium:<br><span class="text-gold">The Portable Cosmos</span>',
                            subtitle: 'Digital Mobile Planetarium Dome',
                            description: 'Deploy a mobile dome theater with multiple Hindi/English shows. Utilizing high-definition digital projections, it hosts 1,000+ students and visitors daily for deep-space journeys and stellar simulations, requiring zero permanent infrastructure.'
                        },
                        {
                            id: 'slide-1',
                            bgImage: 'assets/hamirpur-dm-laser.jpg',
                            cardTitle: 'Observations',
                            title: 'Celestial Observations:<br><span class="text-gold">Solar & Deep-Sky Exploring</span>',
                            subtitle: 'Daytime Solar Views & Night-Sky Stargazing',
                            description: 'Observe solar prominences and sunspots safely during the day using specialized filters. At night, track deep-sky objects (planets, nebulae, clusters) through computerized motorized telescopes, extending stays and reviving night-time visitor activity.'
                        },
                        {
                            id: 'slide-2',
                            bgImage: 'assets/mahoba-dm-vr.jpg',
                            cardTitle: 'Astronaut VR',
                            title: 'Virtual Voyager:<br><span class="text-gold">Orbital VR Experience</span>',
                            subtitle: '6-DOF Astronaut VR Experience',
                            description: 'Step inside an immersive VR zone simulating a spacewalk outside the International Space Station. Using 6-DOF headsets, users experience simulated zero-gravity orbits and lunar landings, bridging academic theory with state-of-the-art public engagement.'
                        },
                        {
                            id: 'slide-3',
                            bgImage: 'assets/students-jantar-mantar.jpg',
                            cardTitle: 'DIY Sundials',
                            title: 'Ancient Timekeeping:<br><span class="text-gold">DIY Sundial Workshops</span>',
                            subtitle: 'DIY Equatorial Sundial Making',
                            description: "A hands-on astronomical workshop where participants build functioning sundials to calculate solar time and local latitude. Highlights India's historical archeo-astronomy through take-home STEM models."
                        },
                        {
                            id: 'slide-4',
                            bgImage: 'assets/planetary-weighing-kiosks.png',
                            cardTitle: 'Gravity Kiosks',
                            title: 'Gravity Kiosks:<br><span class="text-gold">Weigh on Other Worlds</span>',
                            subtitle: 'Gravity Kiosks',
                            description: 'Interactive electronic scales showing visitors their weight across other planets in the solar system. A memorable attraction that teaches gravitational physics and planetary metrics through personalized engagement.'
                        },
                        {
                            id: 'slide-5',
                            bgImage: 'assets/mahoba-rocketry-workshop.jpg',
                            cardTitle: 'Pop Rocketry',
                            title: 'Chemical Rocketry:<br><span class="text-gold">Pop Rocket Launch Zone</span>',
                            subtitle: 'DIY Chemical Rocketry Demonstrations',
                            description: 'Translate physics into tactile rocketry challenges. Students construct and launch chemical pop-rockets using pressurized kits to analyze Newtonian action-reaction mechanics and flight trajectory ratios.'
                        }
                    ],
                    style: createDefaultStyle()
                },
                experiences: {
                    visible: true,
                    subtitle: 'Tactile & Immersive',
                    title: 'The Six Astrotourism Activities',
                    columns: 2,
                    cards: [
                        {
                            id: 'exp-0',
                            numLabel: '01 / DOME EXPERIENCE',
                            icon: 'fa-solid fa-circle-nodes',
                            title: 'Digital Planetarium Shows',
                            description: 'A portable, climate-controlled, inflatable dome theater that utilizes advanced digital systems to project high-fidelity astronomical visuals onto a hemispherical screen. It provides students and tourists with an immersive journey through deep space, rendering stellar clusters, nebulae, and space exploration shows in Hindi and English.',
                            mediaType: 'image',
                            mediaUrl: 'assets/indian-kids-planetarium.jpg',
                            mediaAlt: 'Students entering the mobile planetarium dome',
                            posterUrl: '',
                            specsTitle: 'Department Integration Specs',
                            specs: [
                                { label: 'Daily Capacity:', value: '1,000+ Students' },
                                { label: 'Footprint Needed:', value: '30 x 30 ft (Flat Ground)' },
                                { label: 'Power:', value: '5kW Constant Source' }
                            ]
                        },
                        {
                            id: 'exp-1',
                            numLabel: '02 / CELESTIAL OBSERVATION',
                            icon: 'fa-solid fa-sun',
                            title: 'Planet & Solar Observations',
                            description: 'Safely observe our parent star in real-time through specialized refractors equipped with professional-grade Hydrogen-alpha and white-light solar filters during the day. After sunset, utilize computerized motorized GoTo tracking telescopes to resolve planetary rings, lunar craters, and deep-sky nebulae under dark skies.',
                            mediaType: 'image',
                            mediaUrl: 'assets/mahoba-night-observing.jpg',
                            mediaAlt: 'Telescope night observations',
                            posterUrl: '',
                            specsTitle: 'Department Integration Specs',
                            specs: [
                                { label: 'Hardware:', value: '2x Motorized & 1x Manual Telescopes' },
                                { label: 'Solar Filters:', value: 'Daytime H-Alpha & Binoculars' },
                                { label: 'Nocturnal Views:', value: 'Saturn, Jupiter, Moon' }
                            ]
                        },
                        {
                            id: 'exp-2',
                            numLabel: '03 / SIMULATION ZONE',
                            icon: 'fa-solid fa-vr-cardboard',
                            title: 'VR Space Walk Experience',
                            description: 'A high-fidelity virtual reality zone simulating space walks, orbital station tours, and rover missions. Using interactive 6-DOF headsets, visitors experience simulated zero-gravity orbits and lunar terrain traverses, bridging the gap between textbook theory and state-of-the-art public engagement.',
                            mediaType: 'video',
                            mediaUrl: 'assets/mission-iss-vr.mp4',
                            mediaAlt: 'VR Space Walk Experience',
                            posterUrl: 'assets/mahoba-dm-vr.jpg',
                            specsTitle: 'Department Integration Specs',
                            specs: [
                                { label: 'Equipment:', value: '2x VR Headset Stations' },
                                { label: 'Simulation:', value: 'ISS Astronaut Spacewalk' },
                                { label: 'Throughput:', value: '20-30 users per hour' }
                            ]
                        },
                        {
                            id: 'exp-3',
                            numLabel: '04 / ANCIENT TIMEKEEPING',
                            icon: 'fa-solid fa-compass',
                            title: 'Workshop on Sundials',
                            description: "A hands-on workshop where participants construct functioning equatorial sundials. By aligning their sundial with local coordinates, students calculate solar time and analyze Earth's axial tilt, directly linking India's historical archeo-astronomy with modern astrophysics.",
                            mediaType: 'image',
                            mediaUrl: 'assets/students-jantar-mantar.jpg',
                            mediaAlt: 'Students constructing sundials at Jantar Mantar',
                            posterUrl: '',
                            specsTitle: 'Department Integration Specs',
                            specs: [
                                { label: 'Session Format:', value: 'DIY Classroom & Families' },
                                { label: 'Takeaway:', value: 'Functional equatorial sundial kits' },
                                { label: 'Focus Area:', value: "Solar orientation & Earth's geometry" }
                            ]
                        },
                        {
                            id: 'exp-4',
                            numLabel: '05 / INTERACTIVE KIOSKS',
                            icon: 'fa-solid fa-scale-balanced',
                            title: 'Gravity Kiosks',
                            description: 'Measure and compare user weight across different celestial bodies using electronic planetary weight scales. This interactive kiosk setup calculates real-time gravitational differences on Mars, Jupiter, the Moon, and other planets, teaching gravitational physics in a fun, tactile way.',
                            mediaType: 'image',
                            mediaUrl: 'assets/planetary-weighing-kiosks.png',
                            mediaAlt: 'Weigh yourself kiosks booth',
                            posterUrl: '',
                            specsTitle: 'Department Integration Specs',
                            specs: [
                                { label: 'Quantity:', value: '4 Digital Gravity Stations' },
                                { label: 'Display:', value: 'Digital planetary indicators' },
                                { label: 'User Output:', value: 'Gravitational coefficient prints' }
                            ]
                        },
                        {
                            id: 'exp-5',
                            numLabel: '06 / AEROSPACE ZONE',
                            icon: 'fa-solid fa-rocket',
                            title: 'Pop Rocket Demonstration',
                            description: "A hands-on aerospace engineering challenge using DIY soda pop rocket kits. Participants explore Newton's third law of motion by mixing safe chemical propellants to build up gas pressure, culminating in high-altitude vertical launches that illustrate launch dynamics and trajectory angles.",
                            mediaType: 'image',
                            mediaUrl: 'assets/mahoba-rocketry-workshop.jpg',
                            mediaAlt: 'Pop rocketry workshop demo',
                            posterUrl: '',
                            specsTitle: 'Department Integration Specs',
                            specs: [
                                { label: 'Kits Provided:', value: 'DIY soda pop rocket packs' },
                                { label: 'Science Goal:', value: 'Chemical reaction & propulsion physics' },
                                { label: 'Safety Level:', value: '100% safe, non-toxic components' }
                            ]
                        }
                    ],
                    style: createDefaultStyle()
                },
                benefits: {
                    visible: true,
                    subtitle: 'Sovereign Partnership Rationale',
                    title: 'Why Sponsoring Astrotourism Drives State Development',
                    image: 'assets/deputy-cm-observing.jpg',
                    imageAlt: "Hon'ble Deputy CM of Rajasthan, Ms. Diya Kumari, observing through a telescope",
                    imagePosition: '50% 15%',
                    imageCaption: "Hon'ble Deputy CM of Rajasthan, Ms. Diya Kumari, observing deep-sky targets.",
                    points: [
                        {
                            num: '01',
                            title: 'Heritage Monument Night Activation',
                            description: 'Historical forts, ancient sun temples, and heritage monuments are invaluable public assets. Sponsoring astrotourism campaigns allows tourism boards to safely activate these sites during post-sunset hours. Visitors engage in celestial observations against a historic architectural backdrop, extending visitor dwell time and creating local economic opportunities without requiring permanent structural modifications.'
                        },
                        {
                            num: '02',
                            title: 'Sustainable Eco-Tourism (Dark Sky Preservation)',
                            description: 'Astrotourism represents a sustainable, zero-impact infrastructure model. Sponsoring this initiative enables states to leverage natural dark skies in rural, forest, and desert regions as key assets. This attracts high-value, eco-conscious travelers, channeling revenue directly to homestays, local guides, and community operations without ecological disruption.'
                        },
                        {
                            num: '03',
                            title: 'Youth STEM Empowerment & Skill Building',
                            description: 'Aligning campaigns with regional educational programs brings high-quality scientific laboratories to rural schools. Local youth are trained in basic astronomy and telescope operations, equipping them to serve as local dark-sky tourism guides. This directly supports the constitutional goal of developing a scientific temper and creates new vocational pathways.'
                        }
                    ],
                    style: createDefaultStyle()
                },
                caseStudy: {
                    visible: true,
                    subtitle: 'Public Partnership Milestones',
                    title: 'Campaign Case Studies',
                    items: [
                        {
                            id: 'case-0',
                            tabTitle: 'Hamirpur Mahotsav 2026',
                            badge: 'Flagship Campaign',
                            title: 'Antariksh Darshan: Hamirpur',
                            desc: "A landmark collaboration between the District Administration of Hamirpur and SPACE Group, establishing a dark-sky observatory at the Yamuna Bank to celebrate the district's annual festival.",
                            stats: [
                                { number: '1,000+', label: 'Students & Families Mobilized Daily' },
                                { number: '5 Days', label: 'Yamuna Bank Site Activation' }
                            ],
                            paragraph1: "In March 2026, the District Administration of Hamirpur, under the visionary leadership of District Magistrate Shri Ghanshyam Meena (IAS), partnered with SPACE Group to organise an exclusive astrotourism pavilion titled <strong>'Antariksh Darshan'</strong>. The campaign served as the headline cultural and scientific anchor of the annual Hamirpur Mahotsav celebrations.",
                            paragraph2: 'The chosen venue was the scenic Yamuna Bank in Hamirpur District, Uttar Pradesh. By setting up high-end computerized GoTo tracking telescopes and mobile planetarium domes, the campaign blended the natural beauty of the river banks with modern space science, offering local families and regional tourists an unprecedented night-sky experience.',
                            videoUrl: 'assets/hamirpur-event.mp4',
                            videoPoster: 'assets/hamirpur-dm-laser.jpg',
                            videoCaption: 'Official Event Video: Antariksh Darshan Hamirpur Mahotsav Walkthrough',
                            paragraph3: 'Beyond public stargazing, the campaign hosted structured workshops. Space tutors and astronomers guided visitors through planetary scales, solar filters, and pop rocket launches. This hands-on approach sparked a strong interest in STEM disciplines among the local youth, aligning perfectly with district-level educational and scientific outreach objectives.',
                            images: [
                                {
                                    url: 'assets/hamirpur-dm-group.jpg',
                                    alt: 'DM Hamirpur Ghanshyam Meena, IAS, with the SPACE Group team',
                                    caption: 'District Magistrate Shri Ghanshyam Meena, IAS, with the SPACE Group team at the Yamuna Bank event site'
                                },
                                {
                                    url: 'assets/hamirpur-dm-car-stars.png',
                                    alt: 'Hamirpur administrative vehicle under starry night',
                                    caption: 'Stunning long-exposure astrophotograph taken at the Yamuna Bank observatory grounds'
                                }
                            ]
                        },
                        {
                            id: 'case-1',
                            tabTitle: 'Mahoba Antariksh Darshan',
                            badge: 'Heritage Site Campaign',
                            title: 'Antariksh Darshan: Mahoba',
                            desc: 'A strategic public-private partnership with the District Administration of Mahoba, activating the 9th-century Rahilya Sun Temple to blend architectural heritage with modern space science.',
                            stats: [
                                { number: '900+', label: 'Government School Students Sourced' },
                                { number: '10+', label: 'Rural School Clusters Participating' }
                            ],
                            paragraph1: "In March 2026, to mark the district's Foundation Day, the District Administration of Mahoba, in strategic collaboration with Space India, launched <strong>'Antariksh Darshan Mahoba'</strong>. The initiative aimed to address two primary administrative objectives: revitalizing interest in local historical heritage and bringing high-quality science education to marginalized rural students in the Bundelkhand region.",
                            paragraph2: 'The chosen venue was the historic 9th-century Rahilya Sun Temple, built by the Chandel rulers. This ancient stone structure, designed to track solar alignments, provided the perfect historical backdrop for a modern space-science campaign. The event successfully merged the architectural solar-timekeeping legacy of the past with the advanced telescopic observation of the present.',
                            videoUrl: 'assets/mahoba-antariksh-darshan.mp4',
                            videoPoster: 'assets/mahoba-planetarium.jpg',
                            videoCaption: 'Official Event Video: Antariksh Darshan Mahoba Temple Stargazing',
                            paragraph3: 'Selected government school students received special training in data analysis, participating directly in campaigns to discover near-Earth objects. The evening stargazing observation sessions opened to the general public, drawing local families, history enthusiasts, and travelers, creating a vibrant, family-friendly nocturnal community event around a previously unlit heritage site.',
                            images: [
                                {
                                    url: 'assets/mahoba-solar-glasses.jpg',
                                    alt: 'Students observing the sun with solar glasses in Mahoba',
                                    caption: 'Students conducting daytime solar observations at the Rahilya Sun Temple grounds'
                                },
                                {
                                    url: 'assets/mahoba-solar-telescope.jpg',
                                    alt: 'Solar telescope demonstration in Mahoba',
                                    caption: 'Space India tutors showing real-time solar flares to students using H-Alpha filters'
                                }
                            ]
                        },
                        {
                            id: 'case-2',
                            tabTitle: 'Jantar Mantar Jaipur',
                            badge: 'National Space Day',
                            title: 'Antariksh Darshan: Jaipur',
                            desc: 'A historic public stargazing event at the Jantar Mantar observatory on National Space Day 2025, bridging traditional Indian astronomy with contemporary space achievements.',
                            stats: [
                                { number: '1,500+', label: 'Attendees & Students Mobilized' },
                                { number: 'First Time', label: 'Public Observations since Independence' }
                            ],
                            paragraph1: "On August 23, 2025, to celebrate India's third National Space Day commemorating the historic landing of Chandrayaan-3 on the Moon, Rajasthan Tourism, in collaboration with SPACE India, hosted a landmark astronomical public outreach campaign at the UNESCO World Heritage Site Jantar Mantar in Jaipur.",
                            paragraph2: "This event marked the historic first-ever public astronomical observation at the Jantar Mantar observatory since independence. By blending the ancient stone instruments constructed by Maharaja Sawai Jai Singh II with modern motorized tracking telescopes and digital mobile planetariums, the campaign connected the rich legacy of historical Indian astronomy with today's state-of-the-art space achievements.",
                            videoUrl: 'assets/jaipur-space-day.mp4',
                            videoPoster: 'assets/students-jantar-mantar.jpg',
                            videoCaption: 'Glimpse of National Space Day Celebrations at Jantar Mantar, Jaipur by Rajasthan Tourism',
                            paragraph3: 'Over 1,500 students, local families, and international tourists gathered at the venue to observe deep-sky objects and participate in engaging hands-on model rocketry workshops. The event showcased the immense potential of heritage sites to act as living science classrooms, boosting night tourism in Jaipur and fostering scientific curiosity across generations.',
                            images: [
                                {
                                    url: 'assets/deputy-cm-observing.jpg',
                                    alt: 'Deputy CM of Rajasthan Diya Kumari observing through telescope',
                                    caption: "Hon'ble Deputy CM of Rajasthan, Ms. Diya Kumari, observing deep-sky targets through high-end telescope"
                                },
                                {
                                    url: 'assets/students-jantar-mantar.jpg',
                                    alt: 'Students and visitors gathering at Jantar Mantar event',
                                    caption: 'Students and visitors gather around ancient Jantar Mantar instruments for telescope observations'
                                }
                            ]
                        }
                    ],
                    style: createDefaultStyle()
                },
                proposal: {
                    visible: true,
                    subtitle: 'Financials & Logistics',
                    title: 'Commercial Proposal & Support Requirements',
                    tableTitle: 'Official B2B Campaign Budget (5-Day Program)',
                    columns: {
                        head: 'Cost Head',
                        desc: 'Description of Services',
                        cost: 'Cost (INR)'
                    },
                    autoCalculate: true,
                    gstPercent: 18,
                    rows: [
                        {
                            head: 'Planetarium Shows',
                            desc: '6 Hours multiple shows daily (Hindi/English), Digital Mobile Planetarium Dome, PA & LED screen (1,000 Students capacity)',
                            cost: '3,70,000'
                        },
                        {
                            head: 'Planet & Solar Observations',
                            desc: 'Safe solar observations, sunspot viewing with solar filters, evening stargazing (Moon/planets) with 2 motorized and 1 manual telescopes',
                            cost: '3,00,000'
                        },
                        {
                            head: 'VR Experience Zone',
                            desc: '2 VR Headsets running immersive ISS spacewalk and astronaut simulations (1,000 Students throughput)',
                            cost: '80,000'
                        },
                        {
                            head: 'Workshop on Sundials',
                            desc: 'DIY equatorial sundial making workshop, including all consumables, scientific templates, and participant takeaways',
                            cost: '2,80,000'
                        },
                        {
                            head: 'Weigh Yourself Kiosks',
                            desc: '4 electronic gravity kiosks allowing visitors to compare their weights on Mars, Jupiter, and other worlds',
                            cost: '75,000'
                        },
                        {
                            head: 'Pop Rocket Demonstration',
                            desc: 'DIY chemical reaction soda pop rocket kits and launch pads for Newtonian mechanics demonstrations',
                            cost: '31,500'
                        },
                        {
                            head: 'Logistics & Transport',
                            desc: 'Technical equipment packaging, transportation, loading/unloading, toll charges, and transit insurance',
                            cost: '50,000'
                        }
                    ],
                    subtotal: {
                        head: 'SUB TOTAL',
                        desc: 'Professional campaign execution cost (INR 2,27,300 per day equivalent)',
                        cost: '11,86,500'
                    },
                    gst: {
                        head: 'GST (18%)',
                        desc: 'Statutory Integrated Goods and Services Tax',
                        cost: '2,13,570'
                    },
                    grandTotal: {
                        head: 'GRAND TOTAL',
                        desc: 'Inclusive of all equipment, manpower, and taxes (For 5 Days)',
                        cost: '14,00,070'
                    },
                    paymentTermsTitle: 'Payment Terms',
                    paymentTerms: [
                        { label: '40% Advance', text: 'Paid upon order confirmation to initiate project mobilisation.' },
                        { label: '30% Milestone', text: 'Paid upon delivery of equipment, installation, and site setup.' },
                        { label: '30% Retainage', text: 'Paid within 7 days post-event completion.' }
                    ],
                    requirementsTitle: 'Support Requested from District Administration',
                    requirements: [
                        {
                            icon: 'fa-solid fa-map-location-dot',
                            title: 'Venue & Permissions',
                            description: 'Free access permissions for the SPACE team to setup stargazing equipment and mobile domes at high-visibility venues (e.g. Yamuna Bank, heritage monuments).'
                        },
                        {
                            icon: 'fa-solid fa-bolt',
                            title: 'Continuous Power Supply',
                            description: 'Provision of stable electricity connection (5kW constant load) or silent generator backup for the planetarium projector, blower systems, and VR zone.'
                        },
                        {
                            icon: 'fa-solid fa-shield-halved',
                            title: 'Security Personnel',
                            description: 'Security deployment to manage student crowd flows, set up queue barricades, and provide overnight protection for sensitive telescope gear.'
                        },
                        {
                            icon: 'fa-solid fa-hotel',
                            title: 'Stay & Local Transport',
                            description: 'Provision of local accommodation/boarding for the SPACE team of 6, plus vehicle clearance for loading and unloading equipment.'
                        },
                        {
                            icon: 'fa-solid fa-faucet-drip',
                            title: 'Water & Sanitation',
                            description: 'Ensuring clean drinking water stations and temporary/public toilets are available at the site for visiting student batches and tourists.'
                        },
                        {
                            icon: 'fa-solid fa-binoculars',
                            title: 'Reconnaissance Survey',
                            description: 'Advance access for the SPACE engineering team to inspect layout dimensions, ambient light levels, and power lines prior to the main campaign.'
                        }
                    ],
                    style: createDefaultStyle()
                },
                gallery: {
                    visible: true,
                    subtitle: 'Real Impact Visuals',
                    title: 'Campaign Gallery',
                    columns: 'asymmetric',
                    items: [
                        { imageUrl: 'assets/moon-at-taj.jpg', alt: 'Full Moon rising behind Taj Mahal dome', title: 'Astrotourism at Taj Mahal', location: 'Agra, Uttar Pradesh', span: 'auto' },
                        { imageUrl: 'assets/neelkanth-temple-night.jpg', alt: 'Stargazing night sky at Neelkanth Temple', title: 'Celestial Heritage Nights', location: 'Neelkanth Temple, Alwar', span: 'auto' },
                        { imageUrl: 'assets/shanti-stupa-night.jpg', alt: 'Milky Way over Shanti Stupa Ladakh', title: 'Dark Sky Watch at Shanti Stupa', location: 'Leh, Ladakh', span: 'auto' },
                        { imageUrl: 'assets/red-fort-night.jpg', alt: 'Public stargazing outreach at the Red Fort', title: 'Stargazing Outreach at the Red Fort', location: 'The Red Fort, New Delhi', span: 'auto' },
                        { imageUrl: 'assets/minister-inauguration.jpg', alt: "Hon'ble Union Minister Shri Arjun Ram Meghwal inaugurating space event", title: 'National Campaign Launch', location: "Hon'ble Union Minister Shri Arjun Ram Meghwal", span: 'auto' },
                        { imageUrl: 'assets/qutub-star-trails.jpg', alt: 'Star trails around Qutub Minar at night', title: 'Star Trails Around Qutub Minar', location: 'Qutub Minar, New Delhi', span: 'auto' },
                        { imageUrl: 'assets/deputy-cm-observing.jpg', alt: "Hon'ble Deputy CM of Rajasthan Ms. Diya Kumari observing deep-sky targets", title: 'VIP Telescope Session', location: 'Jantar Mantar, Jaipur', span: 'auto' },
                        { imageUrl: 'assets/planetary-weighing-kiosks.png', alt: 'Indian family weighing themselves on planetary gravity scales', title: 'Planetary Weight Engagement', location: 'Astro-Science Exhibition', span: 'auto' },
                        { imageUrl: 'assets/mahoba-solar-glasses.jpg', alt: 'Students observing solar flares using specialized filters', title: 'Solar Filter Demonstration', location: 'Rahilya Temple Grounds', span: 'auto' }
                    ],
                    style: createDefaultStyle()
                },
                testimonials: {
                    visible: true,
                    autoplayMs: 8000,
                    items: [
                        {
                            text: 'Integrating astronomy workshops and night stargazing on the banks of the Yamuna River during the Hamirpur Mahotsav was a resounding success. The SPACE Group team did an outstanding job setting up mobile digital planetariums and high-end telescopes that drew thousands of students, families, and tourists. This initiative has unlocked a new dimension of science education and dark-sky heritage in our district.',
                            author: 'Shri Ghanshyam Meena, IAS',
                            role: 'District Magistrate, Hamirpur (Uttar Pradesh)'
                        },
                        {
                            text: "Our collaboration with Space India for 'Antariksh Darshan' at the Rahilya Sun Temple successfully connected Bundelkhand's historical heritage with modern scientific exploration. Watching over 900 of our government school students interact with professional astronomical equipment and participate in asteroid search campaigns was a milestone for our district's educational outreach. This initiative demonstrates how public-private partnerships can enrich local tourism while democratizing science.",
                            author: 'Ms. Ghazal Bhardwaj, IAS',
                            role: 'District Magistrate, Mahoba (Uttar Pradesh)'
                        },
                        {
                            text: "Astrotourism represents the frontier of sustainable tourism in India. The 'Antariksh Darshan' model demonstrates that we do not require invasive concrete infrastructure to attract travelers; we only need to preserve and celebrate our dark skies. By linking astronomical observation with our heritage monuments, we create a high-value, zero-impact night tourism model that directly supports local homestays and rural communities.",
                            author: 'Dr. Ananya Roy',
                            role: 'Senior Strategic Advisor, State Tourism Development Corporation'
                        },
                        {
                            text: 'For our students in rural schools, astronomy was previously confined to illustrations in textbooks. The mobile planetarium and hands-on rocketry workshops transformed that learning experience. The excitement in their eyes when they observed the rings of Saturn through a telescope was invaluable, igniting a curiosity that will guide their academic pathways for years to come.',
                            author: 'Mr. R. K. Dwivedi',
                            role: 'Principal, Government Inter College, Mahoba'
                        }
                    ],
                    style: createDefaultStyle()
                },
                partnerForm: {
                    visible: true,
                    subtitle: 'Request Proposal',
                    title: 'Partner With Space India',
                    text: 'Bring Antariksh Darshan to your state monuments or school clusters. Submit this inquiry, and a senior coordinator from our public-private engagement desk will contact you to schedule a briefing.',
                    contactDetails: [
                        {
                            icon: 'fa-solid fa-envelope',
                            label: 'Official Inquiries',
                            value: 'getintouch@space-india.com',
                            href: 'mailto:getintouch@space-india.com'
                        },
                        {
                            icon: 'fa-solid fa-phone',
                            label: 'Public-Private Desk',
                            value: '+91 92126 69953',
                            href: ''
                        },
                        {
                            icon: 'fa-solid fa-location-dot',
                            label: 'Headquarters',
                            value: 'Space Technology and Education Pvt. Ltd.<br>New Delhi, India',
                            href: ''
                        }
                    ],
                    formSettings: {
                        submitMode: 'dual',
                        actionUrl: 'https://formsubmit.co/dirpp@space-foundation.org',
                        subject: 'New Astro Tourism Partnership Inquiry',
                        submitButtonText: 'Submit Partnership Inquiry',
                        sendingText: 'Sending Inquiry...',
                        successTitle: 'Thank You for Your Inquiry',
                        successText: 'Your partnership inquiry has been received by our Public-Private Partnership Desk. A senior coordinator will contact you within 24 business hours.',
                        successBtnText: 'Return to Space India',
                        successBtnUrl: 'https://space-india.com'
                    },
                    fields: [
                        {
                            id: 'official-name',
                            name: 'name',
                            label: 'Full Name *',
                            placeholder: 'Your Full Name',
                            type: 'text',
                            width: 'half',
                            required: true,
                            options: ''
                        },
                        {
                            id: 'agency-name',
                            name: 'organisation',
                            label: 'Organisation / Agency Name *',
                            placeholder: 'e.g. Department of Tourism, School Cluster, CSR Cell',
                            type: 'text',
                            width: 'half',
                            required: true,
                            options: ''
                        },
                        {
                            id: 'official-email',
                            name: 'email',
                            label: 'Email Address *',
                            placeholder: 'email@example.com',
                            type: 'email',
                            width: 'half',
                            required: true,
                            options: ''
                        },
                        {
                            id: 'official-phone',
                            name: 'phone',
                            label: 'Contact Number *',
                            placeholder: '10-digit phone number',
                            type: 'tel',
                            width: 'half',
                            required: true,
                            options: ''
                        },
                        {
                            id: 'official-location',
                            name: 'location',
                            label: 'Location / Venue *',
                            placeholder: 'e.g. Jaipur, Rajasthan or School Campus, Delhi',
                            type: 'text',
                            width: 'full',
                            required: true,
                            options: ''
                        }
                    ],
                    style: createDefaultStyle()
                },
                footer: {
                    visible: true,
                    brandDesc: 'Space Technology and Education Pvt. Ltd. (Space India) is the leading organization in astronomy education, space science workshops, and public astrotourism programs across school networks and public sectors.',
                    linksTitle: 'Campaign Directory',
                    links: [
                        { label: 'Experiences Overview', href: '#hero' },
                        { label: 'Operational Specs', href: '#experiences' },
                        { label: 'Strategic Rationale', href: '#benefits' },
                        { label: 'Hamirpur Campaign', href: '#case-study' },
                        { label: 'Commercial Proposal', href: '#proposal-specs' },
                        { label: 'Media Gallery', href: '#gallery' },
                        { label: 'Partnership Desk', href: '#connect' }
                    ],
                    contactTitle: 'Partnership Contact',
                    email: 'getintouch@space-india.com',
                    phone: '+91 92126 69953',
                    address: 'Space Technology and Education Pvt. Ltd., New Delhi, India',
                    socials: [
                        { icon: 'fa-brands fa-facebook-f', url: 'https://www.facebook.com/SPACEIndiaEdu' },
                        { icon: 'fa-brands fa-twitter', url: 'https://x.com/spacian' },
                        { icon: 'fa-brands fa-instagram', url: 'https://www.instagram.com/space.india/' },
                        { icon: 'fa-brands fa-linkedin-in', url: 'https://www.linkedin.com/company/space-india/' }
                    ],
                    copyright: '© 2026 Space Technology and Education Pvt. Ltd. (Space India). All rights reserved.',
                    subtitle: 'Designed for public-private partnerships in astrotourism.',
                    style: createDefaultStyle()
                }
            },
            translations: {}
        };
    }

    function deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function isPlainObject(val) {
        return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
    }

    function mergeWithDefaults(incoming, defaults) {
        const base = defaults || getDefaultSiteContent();
        if (!isPlainObject(incoming)) return deepClone(base);

        function mergeObj(target, source) {
            const out = deepClone(target);
            Object.keys(source).forEach((key) => {
                const srcVal = source[key];
                const tgtVal = out[key];
                if (Array.isArray(srcVal)) {
                    out[key] = deepClone(srcVal);
                } else if (isPlainObject(srcVal) && isPlainObject(tgtVal)) {
                    out[key] = mergeObj(tgtVal, srcVal);
                } else if (srcVal !== undefined) {
                    out[key] = srcVal;
                }
            });
            return out;
        }

        const merged = mergeObj(base, incoming);
        if (!Array.isArray(merged.global.sectionOrder) || !merged.global.sectionOrder.length) {
            merged.global.sectionOrder = [...DEFAULT_SECTION_ORDER];
        } else {
            DEFAULT_SECTION_ORDER.forEach((secId) => {
                if (!merged.global.sectionOrder.includes(secId)) {
                    merged.global.sectionOrder.push(secId);
                }
            });
        }
        return merged;
    }

    function parseNumber(val) {
        if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
        if (typeof val !== 'string') return 0;
        const cleaned = val.replace(/[^0-9.-]/g, '');
        const num = parseFloat(cleaned);
        return Number.isFinite(num) ? num : 0;
    }

    function formatINR(num) {
        const rounded = Math.round(Number(num) || 0);
        return rounded.toLocaleString('en-IN');
    }

    function calculateProposalTotals(proposal) {
        if (!proposal) return null;
        const rows = Array.isArray(proposal.rows) ? proposal.rows : [];
        const subtotalNum = rows.reduce((sum, row) => sum + parseNumber(row.cost), 0);
        const hasGst = proposal.gstPercent !== undefined && proposal.gstPercent !== null && String(proposal.gstPercent).trim() !== '';
        const effectiveRate = hasGst ? parseNumber(proposal.gstPercent) : 18;
        const gstNum = Math.round(subtotalNum * (effectiveRate / 100));
        const grandNum = subtotalNum + gstNum;

        return {
            subtotalNum,
            gstNum,
            grandNum,
            subtotalFormatted: formatINR(subtotalNum),
            gstFormatted: formatINR(gstNum),
            grandFormatted: formatINR(grandNum),
            gstLabel: `GST (${effectiveRate}%)`
        };
    }

    function getByPath(obj, pathStr) {
        if (!obj || !pathStr) return undefined;
        const parts = pathStr.split('.');
        let cur = obj;
        for (let i = 0; i < parts.length; i++) {
            if (cur === null || cur === undefined) return undefined;
            cur = cur[parts[i]];
        }
        return cur;
    }

    function setByPath(obj, pathStr, value) {
        if (!obj || !pathStr) return obj;
        const parts = pathStr.split('.');
        let cur = obj;
        for (let i = 0; i < parts.length - 1; i++) {
            const key = parts[i];
            const nextKey = parts[i + 1];
            const isNextIndex = /^\d+$/.test(nextKey);
            if (cur[key] === undefined || cur[key] === null || typeof cur[key] !== 'object') {
                cur[key] = isNextIndex ? [] : {};
            }
            cur = cur[key];
        }
        cur[parts[parts.length - 1]] = value;
        return obj;
    }

    function pickLocalized(enVal, defaultEnVal, customTransVal, i18nKey, dict, lang) {
        if (!lang || lang === 'en') return enVal;
        if (customTransVal !== undefined && customTransVal !== null && String(customTransVal).trim() !== '') {
            return customTransVal;
        }
        if (enVal === defaultEnVal && i18nKey && dict) {
            const fallback = getByPath(dict, i18nKey);
            if (fallback !== undefined && fallback !== null) return fallback;
        }
        return enVal;
    }

    function sanitizeHtml(html) {
        if (html === null || html === undefined) return '';
        const str = String(html);
        return str
            .replace(/<\s*(script|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
            .replace(/<\s*(script|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, '')
            .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/javascript\s*:/gi, '');
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    return {
        SUPPORTED_LANGUAGES,
        SECTION_META,
        DEFAULT_SECTION_ORDER,
        createDefaultStyle,
        getDefaultSiteContent,
        deepClone,
        mergeWithDefaults,
        parseNumber,
        formatINR,
        calculateProposalTotals,
        getByPath,
        setByPath,
        pickLocalized,
        sanitizeHtml,
        escapeHtml
    };
});
