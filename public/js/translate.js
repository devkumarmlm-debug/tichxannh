(function () {
    var pageUnlocked = false;
    var LANG_MAP = {
        US: 'en', GB: 'en', AU: 'en', NZ: 'en', IE: 'en', SG: 'en',
        VN: 'vi',
        JP: 'ja', KR: 'ko', CN: 'zh-CN', TW: 'zh-TW', HK: 'zh-TW',
        TH: 'th', ID: 'id', MY: 'ms', PH: 'tl', IN: 'hi', PK: 'ur', BD: 'bn',
        FR: 'fr', DE: 'de', IT: 'it', ES: 'es', PT: 'pt', NL: 'nl',
        BE: 'fr', CH: 'de', AT: 'de',
        SE: 'sv', NO: 'no', DK: 'da', FI: 'fi',
        PL: 'pl', CZ: 'cs', SK: 'sk', HU: 'hu', RO: 'ro', BG: 'bg',
        HR: 'hr', SI: 'sl', RS: 'sr', BA: 'bs', ME: 'sr', MK: 'mk',
        LT: 'lt', LV: 'lv', EE: 'et', GR: 'el',
        SA: 'ar', AE: 'ar', EG: 'ar', IQ: 'ar', MA: 'ar', IL: 'iw', TR: 'tr',
        MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es',
        UY: 'es', PY: 'es', BO: 'es', EC: 'es', BR: 'pt',
        ZA: 'en', NG: 'en', KE: 'en', UA: 'uk', RU: 'ru'
    };

    function lockPage() {
        if (!document.documentElement) {
            return;
        }
        document.documentElement.style.visibility = 'hidden';
    }

    function unlockPage() {
        if (pageUnlocked || !document.documentElement) {
            return;
        }
        pageUnlocked = true;
        document.documentElement.style.visibility = '';
        console.log('[translate] page unlocked');
    }

    function waitForTranslatedClass(timeoutMs) {
        return new Promise(function (resolve) {
            var html = document.documentElement;
            if (!html) {
                resolve();
                return;
            }

            if (/translated-(ltr|rtl)/.test(html.className)) {
                resolve();
                return;
            }

            var done = false;
            var timer = setTimeout(function () {
                if (!done) {
                    done = true;
                    observer.disconnect();
                    resolve();
                }
            }, timeoutMs || 6500);

            var observer = new MutationObserver(function () {
                if (/translated-(ltr|rtl)/.test(html.className) && !done) {
                    done = true;
                    clearTimeout(timer);
                    observer.disconnect();
                    resolve();
                }
            });

            observer.observe(html, { attributes: true, attributeFilter: ['class'] });
        });
    }

    function getCookie(name) {
        var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
        return m ? decodeURIComponent(m[1]) : '';
    }

    function setGoogtrans(lang) {
        var value = '/en/' + lang;
        document.cookie = 'googtrans=' + value + '; path=/; SameSite=Lax';

        var hostname = location.hostname;
        if (hostname && hostname !== 'localhost' && !/^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(hostname)) {
            var parts = hostname.split('.');
            if (parts.length >= 2) {
                var domain = '.' + parts.slice(-2).join('.');
                document.cookie = 'googtrans=' + value + '; path=/; domain=' + domain + '; SameSite=Lax';
            }
        }
    }

    async function getCountryCode() {
        var browserCountry = (navigator.language || 'en').split('-')[1];
        if (browserCountry) {
            browserCountry = browserCountry.toUpperCase();
        }
        console.log('[translate] browserCountry:', browserCountry || 'N/A');

        var apis = [
            {
                url: 'https://ipapi.co/json/',
                parse: function (data) {
                    return {
                        ip: data && data.ip,
                        countryCode: data && data.country_code,
                    };
                }
            },
            {
                url: 'https://ipinfo.io/json',
                parse: function (data) {
                    return {
                        ip: data && data.ip,
                        countryCode: data && data.country,
                    };
                }
            },
            {
                url: 'https://ipwho.is/',
                parse: function (data) {
                    return {
                        ip: data && data.ip,
                        countryCode: data && data.country_code,
                    };
                }
            }
        ];

        for (var i = 0; i < apis.length; i += 1) {
            try {
                var res = await fetch(apis[i].url);
                if (!res.ok) {
                    throw new Error('API failed');
                }
                var json = await res.json();
                var parsed = apis[i].parse(json);
                if (!parsed.ip || !parsed.countryCode) {
                    throw new Error('No IP/country code returned');
                }
                console.log('[translate] API success:', apis[i].url, {
                    ip: parsed.ip,
                    countryCode: String(parsed.countryCode).toUpperCase()
                });
                return String(parsed.countryCode).toUpperCase();
            } catch (err) {
                console.log('[translate] API error:', apis[i].url, err && err.message ? err.message : err);
            }
        }

        console.log('[translate] fallback to browserCountry:', browserCountry || 'US');
        return browserCountry || 'US';
    }

    function applyLanguage(lang) {
        console.log('[translate] applyLanguage called:', lang);
        if (!lang || lang === 'en') {
            console.log('[translate] skip apply (lang is empty or en)');
            unlockPage();
            return;
        }

        setGoogtrans(lang);
        sessionStorage.setItem('translatedLang', lang);

        var selectTry = setInterval(function () {
            var select = document.querySelector('select.goog-te-combo');
            if (!select) {
                return;
            }

            select.value = lang;
            select.dispatchEvent(new Event('change'));
            clearInterval(selectTry);

            waitForTranslatedClass(6500).then(unlockPage);
        }, 100);

        setTimeout(function () {
            clearInterval(selectTry);
            waitForTranslatedClass(6500).then(unlockPage);
        }, 6000);
    }

    function ensureTranslateElement() {
        if (
            window.google &&
            window.google.translate &&
            window.google.translate.TranslateElement &&
            document.getElementById('google_translate_element')
        ) {
            console.log('[translate] init google translate element');
            new window.google.translate.TranslateElement(
                { pageLanguage: 'en', autoDisplay: false },
                'google_translate_element'
            );
        } else {
            console.log('[translate] google translate element not ready');
        }
    }

    window.autoTranslateInit = async function () {
        lockPage();
        setTimeout(unlockPage, 10000);
        ensureTranslateElement();

        var existing = getCookie('googtrans');
        console.log('[translate] existing googtrans cookie:', existing || '(empty)');
        if (existing && /^\/en\//.test(existing) && existing !== '/en/en' && existing !== '/en/') {
            var existingLang = existing.split('/')[2];
            console.log('[translate] reuse cookie lang:', existingLang);
            setTimeout(function () {
                applyLanguage(existingLang);
            }, 150);
            return;
        }

        var countryCode = await getCountryCode();
        document.dispatchEvent(new CustomEvent('countryUpdate', {
            detail: { countryCode: countryCode.toLowerCase() },
            bubbles: true
        }));

        var lang = LANG_MAP[countryCode] || 'en';
        console.log('[translate] mapped lang from country:', countryCode, '->', lang);
        setTimeout(function () {
            applyLanguage(lang);
        }, 150);
    };
})();
