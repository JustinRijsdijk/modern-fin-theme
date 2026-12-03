/*!
 * Modern Fin — Spotlight
 * A featured banner at the top of the Jellyfin home screen: what you're
 * watching (or the newest additions), with backdrop art, details and
 * Play / More info buttons. Styled by modern-fin.css (section "Spotlight").
 *
 * Load it with the JavaScript Injector plugin; see SETUP.md.
 * MIT © Justin Rijsdijk
 */
(function () {
    'use strict';

    if (window.__modernFinSpotlight) return;
    window.__modernFinSpotlight = true;

    var CONFIG = Object.assign({
        maxItems: 5,          // slides in the banner
        rotateSeconds: 9,     // 0 turns auto-rotation off
        includeResume: true,  // Continue Watching first
        includeLatest: true   // then newest movies and shows
    }, window.ModernFinSpotlightConfig || {});

    var TICKS_PER_MINUTE = 600000000;
    var state = { items: [], index: 0, timer: null, loading: null, loadedFor: null };

    /* ------------------------------------------------------------ helpers */

    function api() {
        return window.ApiClient && typeof window.ApiClient.getCurrentUserId === 'function'
            && window.ApiClient.getCurrentUserId() ? window.ApiClient : null;
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function formatRuntime(ticks) {
        if (!ticks) return '';
        var minutes = Math.round(ticks / TICKS_PER_MINUTE);
        var h = Math.floor(minutes / 60);
        var m = minutes % 60;
        return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m + 'm';
    }

    function remaining(item) {
        var ud = item.UserData || {};
        if (!item.RunTimeTicks || !ud.PlaybackPositionTicks) return '';
        var left = item.RunTimeTicks - ud.PlaybackPositionTicks;
        return left > 0 ? formatRuntime(left) + ' left' : '';
    }

    function progress(item) {
        var ud = item.UserData || {};
        if (typeof ud.PlayedPercentage === 'number') return ud.PlayedPercentage;
        if (item.RunTimeTicks && ud.PlaybackPositionTicks) {
            return Math.min(100, (ud.PlaybackPositionTicks / item.RunTimeTicks) * 100);
        }
        return 0;
    }

    function imageUrl(client, itemId, type, tag, maxWidth) {
        if (!itemId || !tag) return '';
        return client.getUrl('Items/' + itemId + '/Images/' + type + '/0', {
            tag: tag, maxWidth: maxWidth, quality: 90
        });
    }

    function backdropFor(client, item) {
        if (item.BackdropImageTags && item.BackdropImageTags.length) {
            return imageUrl(client, item.Id, 'Backdrop', item.BackdropImageTags[0], 1920);
        }
        if (item.ParentBackdropItemId && item.ParentBackdropImageTags && item.ParentBackdropImageTags.length) {
            return imageUrl(client, item.ParentBackdropItemId, 'Backdrop', item.ParentBackdropImageTags[0], 1920);
        }
        if (item.ImageTags && item.ImageTags.Thumb) {
            return imageUrl(client, item.Id, 'Thumb', item.ImageTags.Thumb, 1920);
        }
        if (item.ParentThumbItemId && item.ParentThumbImageTag) {
            return imageUrl(client, item.ParentThumbItemId, 'Thumb', item.ParentThumbImageTag, 1920);
        }
        return '';
    }

    function logoFor(client, item) {
        if (item.ImageTags && item.ImageTags.Logo) {
            return imageUrl(client, item.Id, 'Logo', item.ImageTags.Logo, 800);
        }
        if (item.ParentLogoItemId && item.ParentLogoImageTag) {
            return imageUrl(client, item.ParentLogoItemId, 'Logo', item.ParentLogoImageTag, 800);
        }
        return '';
    }

    function detailsHref(client, item) {
        return '#/details?id=' + encodeURIComponent(item.Id) + '&serverId=' + encodeURIComponent(client.serverId());
    }

    /* --------------------------------------------------------------- data */

    var FIELDS = 'Overview,Genres,ProductionYear,OfficialRating,CommunityRating,ParentLogoItemId,ParentBackdropItemId,ParentBackdropImageTags,ParentLogoImageTag,ParentThumbItemId,ParentThumbImageTag';

    function fetchItems(client) {
        var userId = client.getCurrentUserId();
        var requests = [];

        if (CONFIG.includeResume) {
            requests.push(client.getJSON(client.getUrl('UserItems/Resume', {
                userId: userId,
                Limit: CONFIG.maxItems,
                MediaTypes: 'Video',
                Fields: FIELDS,
                EnableImageTypes: 'Backdrop,Logo,Thumb,Primary'
            })).then(function (r) {
                return (r.Items || []).map(function (i) { i.__mfResume = true; return i; });
            }, function () { return []; }));
        }

        if (CONFIG.includeLatest) {
            requests.push(client.getJSON(client.getUrl('Items/Latest', {
                userId: userId,
                Limit: CONFIG.maxItems * 2,
                IncludeItemTypes: 'Movie,Series',
                Fields: FIELDS,
                EnableImageTypes: 'Backdrop,Logo,Thumb,Primary'
            })).then(function (r) { return Array.isArray(r) ? r : (r.Items || []); }, function () { return []; }));
        }

        return Promise.all(requests).then(function (lists) {
            var seen = {};
            var out = [];
            lists.forEach(function (list) {
                list.forEach(function (item) {
                    var key = item.SeriesId || item.Id;
                    if (seen[key] || out.length >= CONFIG.maxItems) return;
                    if (!backdropFor(client, item)) return;
                    seen[key] = true;
                    out.push(item);
                });
            });
            return out;
        });
    }

    /* ----------------------------------------------------------- playback */

    function play(client, item) {
        var startTicks = (item.UserData && item.UserData.PlaybackPositionTicks) || 0;
        // Ask the server to start playback on this very browser session;
        // fall back to the details page if that isn't possible.
        return client.getJSON(client.getUrl('Sessions', { DeviceId: client.deviceId() }))
            .then(function (sessions) {
                var session = sessions && sessions[0];
                if (!session) throw new Error('no session');
                return client.ajax({
                    type: 'POST',
                    url: client.getUrl('Sessions/' + session.Id + '/Playing', {
                        ItemIds: item.Id,
                        PlayCommand: 'PlayNow',
                        StartPositionTicks: startTicks
                    })
                });
            })
            .catch(function () {
                window.location.hash = detailsHref(client, item);
            });
    }

    /* ------------------------------------------------------------- render */

    function buildSlide(client, item, active) {
        var isEpisode = item.Type === 'Episode';
        var slide = el('article', 'mf-spotlight-slide' + (active ? ' is-active' : ''));
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');

        var art = el('div', 'mf-spotlight-art');
        art.style.backgroundImage = 'url("' + backdropFor(client, item).replace(/"/g, '%22') + '")';
        art.setAttribute('aria-hidden', 'true');
        slide.appendChild(art);
        slide.appendChild(el('div', 'mf-spotlight-scrim'));

        var body = el('div', 'mf-spotlight-body');
        body.appendChild(el('span', 'mf-spotlight-eyebrow', item.__mfResume ? 'Continue watching' : 'New in your library'));

        var titleText = isEpisode ? (item.SeriesName || item.Name) : item.Name;
        var logo = logoFor(client, item);
        var heading = el('h2', 'mf-spotlight-title');
        if (logo) {
            var img = el('img', 'mf-spotlight-logo');
            img.src = logo;
            img.alt = titleText;
            img.loading = 'lazy';
            heading.appendChild(img);
        } else {
            heading.textContent = titleText;
        }
        body.appendChild(heading);

        var meta = el('div', 'mf-spotlight-meta');
        var bits = [];
        if (isEpisode) {
            var se = (item.ParentIndexNumber != null ? 'S' + item.ParentIndexNumber : '') +
                (item.IndexNumber != null ? ' · E' + item.IndexNumber : '');
            bits.push(se + (item.Name ? ' — ' + item.Name : ''));
        } else if (item.ProductionYear) {
            bits.push(String(item.ProductionYear));
        }
        var time = remaining(item) || formatRuntime(item.RunTimeTicks);
        if (time) bits.push(time);
        if (item.Genres && item.Genres.length) bits.push(item.Genres.slice(0, 2).join(', '));
        bits.forEach(function (b, i) {
            if (i) meta.appendChild(el('span', 'mf-spotlight-dot', '•'));
            meta.appendChild(el('span', null, b));
        });
        if (item.OfficialRating) meta.appendChild(el('span', 'mf-spotlight-chip', item.OfficialRating));
        if (item.CommunityRating) meta.appendChild(el('span', 'mf-spotlight-chip', '★ ' + item.CommunityRating.toFixed(1)));
        body.appendChild(meta);

        if (item.Overview) body.appendChild(el('p', 'mf-spotlight-overview', item.Overview));

        var actions = el('div', 'mf-spotlight-actions');
        var playBtn = el('button', 'mf-spotlight-play');
        playBtn.type = 'button';
        playBtn.appendChild(el('span', 'material-icons', 'play_arrow')).setAttribute('aria-hidden', 'true');
        playBtn.appendChild(document.createTextNode(item.__mfResume ? 'Resume' : 'Play'));
        playBtn.addEventListener('click', function () { play(client, item); });
        actions.appendChild(playBtn);

        var info = el('a', 'mf-spotlight-info', 'More info');
        info.href = detailsHref(client, item);
        actions.appendChild(info);
        body.appendChild(actions);

        var pct = progress(item);
        if (item.__mfResume && pct > 0) {
            var bar = el('div', 'mf-spotlight-progress');
            bar.setAttribute('role', 'progressbar');
            bar.setAttribute('aria-label', 'Watched');
            bar.setAttribute('aria-valuenow', String(Math.round(pct)));
            bar.setAttribute('aria-valuemin', '0');
            bar.setAttribute('aria-valuemax', '100');
            var fill = el('div', 'mf-spotlight-progress-fill');
            fill.style.width = pct.toFixed(1) + '%';
            bar.appendChild(fill);
            body.appendChild(bar);
        }

        slide.appendChild(body);
        return slide;
    }

    function show(root, index) {
        var slides = root.querySelectorAll('.mf-spotlight-slide');
        var dots = root.querySelectorAll('.mf-spotlight-dots button');
        state.index = (index + slides.length) % slides.length;
        slides.forEach(function (s, i) {
            var on = i === state.index;
            s.classList.toggle('is-active', on);
            s.setAttribute('aria-hidden', on ? 'false' : 'true');
            s.querySelectorAll('a, button').forEach(function (b) { b.tabIndex = on ? 0 : -1; });
        });
        dots.forEach(function (d, i) { d.setAttribute('aria-current', i === state.index ? 'true' : 'false'); });
    }

    function startRotation(root) {
        stopRotation();
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!CONFIG.rotateSeconds || reduce || state.items.length < 2) return;
        state.timer = setInterval(function () {
            if (!document.body.contains(root)) return stopRotation();
            if (root.matches(':hover') || root.contains(document.activeElement)) return;
            show(root, state.index + 1);
        }, CONFIG.rotateSeconds * 1000);
    }

    function stopRotation() {
        if (state.timer) clearInterval(state.timer);
        state.timer = null;
    }

    function render(container, client) {
        var root = el('section', 'mf-spotlight padded-left padded-right');
        root.setAttribute('aria-roledescription', 'carousel');
        root.setAttribute('aria-label', 'Featured');

        var stage = el('div', 'mf-spotlight-stage');
        state.items.forEach(function (item, i) { stage.appendChild(buildSlide(client, item, i === 0)); });
        root.appendChild(stage);

        if (state.items.length > 1) {
            var dots = el('div', 'mf-spotlight-dots');
            state.items.forEach(function (item, i) {
                var b = el('button');
                b.type = 'button';
                b.setAttribute('aria-label', 'Show slide ' + (i + 1) + ' of ' + state.items.length);
                b.addEventListener('click', function () { show(root, i); startRotation(root); });
                dots.appendChild(b);
            });
            stage.appendChild(dots);
        }

        container.parentNode.insertBefore(root, container);
        show(root, 0);
        startRotation(root);
    }

    /* ------------------------------------------------------------ mount */

    function activeHomeSections() {
        var pages = document.querySelectorAll('.page.homePage');
        for (var i = 0; i < pages.length; i++) {
            var page = pages[i];
            if (page.classList.contains('hide') || page.offsetParent === null) continue;
            var tab = page.querySelector('.tabContent.is-active') || page;
            var sections = tab.querySelector('.homeSectionsContainer');
            if (sections) return sections;
        }
        return null;
    }

    function mount() {
        var client = api();
        var sections = activeHomeSections();
        if (!client || !sections) return;
        if (sections.parentNode.querySelector(':scope > .mf-spotlight')) return;

        var userId = client.getCurrentUserId();
        var fresh = state.loadedFor === userId && state.items.length;
        var ready = fresh ? Promise.resolve(state.items) : (state.loading || (state.loading = fetchItems(client).then(function (items) {
            state.items = items;
            state.loadedFor = userId;
            state.loading = null;
            return items;
        }, function () { state.loading = null; return []; })));

        ready.then(function (items) {
            var target = activeHomeSections();
            if (!items.length || !target || target.parentNode.querySelector(':scope > .mf-spotlight')) return;
            render(target, client);
        });
    }

    var queued = false;
    function schedule() {
        if (queued) return;
        queued = true;
        setTimeout(function () { queued = false; mount(); }, 150);
    }

    // Refresh the data when you come back to the home screen
    document.addEventListener('viewshow', function (e) {
        if (e.target && e.target.classList && e.target.classList.contains('homePage')) {
            state.loadedFor = null;
            document.querySelectorAll('.mf-spotlight').forEach(function (n) { n.remove(); });
        }
        schedule();
    }, true);
    window.addEventListener('hashchange', schedule);
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    schedule();

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { formatRuntime: formatRuntime, remaining: remaining, progress: progress };
    }
})();
