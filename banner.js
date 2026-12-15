(function () {
  // Neurotence status bar. Shows (1) a banner staff sent from the Staff Portal > Site Banner (only on the sites they picked)
  // and (2) the automatic "Possible issues with ..." bar from status.naloai.site (staff can switch it off or limit it to some sites).
  var BASE = 'https://status.naloai.site';
  var CREDITS = 'https://credits.neurotence.com';
  var H = location.hostname.toLowerCase(), P = location.pathname.toLowerCase();
  function siteId() {
    if (/(^|\.)zenton\.site$/.test(H)) return 'zenton';
    if (/(^|\.)mentormind\.site$/.test(H)) return 'mentormind';
    if (/^(staging\.)?temti([.-]|$)/.test(H)) return 'temti';
    if (/(^|\.)sorpost\./.test(H)) return 'sorpost';
    if (/^(staging\.)?hub\./.test(H)) return 'hub';
    if (/^live\./.test(H)) return 'live';
    if (/^auth(-staging)?\./.test(H)) return 'account';
    if (/^appeals\./.test(H)) return 'appeals';
    if (/(^|\.)kyroai\.site$/.test(H) || /^(chat|kyro)\./.test(H)) return /^\/temti/.test(P) ? 'temti' : 'kyro';
    if (/(^|\.)(naloai\.site|neurotence\.com)$/.test(H)) return 'neurotence';
    return '';
  }
  var SITE = siteId();
  var NEUTRAL = { issues: '#f59e0b', outage: '#ef4444' };
  var COLORS = { maintenance: '#4263eb', update: '#1c7ed6', notice: '#7048e8', issues: '#d97706', outage: '#dc2626' };
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function getJson(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }); }
  function stored(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function sstored(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sstore(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  var minute = Math.floor(Date.now() / 60000);
  Promise.all([
    getJson(BASE + '/status.json?t=' + minute),
    getJson(CREDITS + '/credits/public/site-banner?site=' + encodeURIComponent(SITE) + '&t=' + minute)
  ]).then(function (res) {
    var status = res[0], staff = res[1] || {};
    var bars = [];
    // 1) banner sent by staff
    var b = staff.banner;
    if (b && b.message && COLORS[b.kind]) {
      var own = b.kind === 'issues' || b.kind === 'outage' || !window.NemigoBanner; // Kyro/Temti/Sorpost already draw their own calm-colour banners
      var key = 'nt-banner-' + (b.id || '');
      if (own && !(b.dismissible !== false && stored(key))) bars.push({ color: NEUTRAL[b.kind] ? '#111113' : COLORS[b.kind], dot: NEUTRAL[b.kind], html: '<span>' + esc(b.message) + '</span>' + (b.link ? '<a href="' + esc(b.link) + '" target="_blank" rel="noopener" style="color:#fff;text-decoration:underline">Learn more</a>' : ''), close: b.dismissible !== false ? function () { store(key, '1'); } : null });
    }
    // 2) automatic outage bar
    var autoOn = !staff.auto || staff.auto.enabled !== false;
    var bad = status && status.services ? status.services.filter(function (s) { return s.status !== 'operational'; }) : [];
    if (autoOn && bad.length) {
      var akey = 'nt-status-' + bad.map(function (s) { return s.id; }).join(',');
      if (!sstored(akey)) {
        var out = bad.some(function (s) { return s.status === 'outage'; });
        bars.push({ color: '#111113', dot: out ? '#ef4444' : '#f59e0b', html: '<span>Possible issues with <b>' + list(bad.map(function (s) { return esc(s.name); })) + '</b></span><a href="' + BASE + '" target="_blank" rel="noopener" style="color:#fff;text-decoration:underline">View status</a>', close: function () { sstore(akey, '1'); } });
      }
    }
    if (!bars.length) return;
    var wrap = document.createElement('div');
    wrap.setAttribute('role', 'status');
    wrap.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483000;display:flex;flex-direction:column';
    bars.forEach(function (x) {
      var bar = document.createElement('div');
      bar.style.cssText = 'position:relative;display:flex;gap:12px;align-items:center;justify-content:center;padding:9px 40px 9px 16px;font:500 14px/1.3 system-ui,sans-serif;color:#fff;text-align:center;background:' + x.color;
      bar.innerHTML = (x.dot ? '<i style="width:9px;height:9px;border-radius:50%;flex:none;background:' + x.dot + '"></i>' : '') + x.html + (x.close ? '<button aria-label="Dismiss" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;color:#fff;font-size:20px;cursor:pointer">×</button>' : '');
      if (x.close) bar.querySelector('button').onclick = function () { x.close(); bar.remove(); fit(); if (!wrap.firstChild) wrap.remove(); };
      wrap.appendChild(bar);
    });
    document.body.insertBefore(wrap, document.body.firstChild);
    // Normal scrolling pages: make room so the bars never cover the top of the page. App-style full-screen layouts just get the overlay.
    var base = parseFloat(getComputedStyle(document.body).paddingTop) || 0, pad = false;
    if (document.documentElement.scrollHeight > window.innerHeight + 2 && getComputedStyle(document.body).position !== 'fixed') pad = true;
    function fit() { if (!pad) return; if (wrap.isConnected && wrap.firstChild) document.body.style.setProperty('padding-top', (base + wrap.offsetHeight) + 'px', 'important'); else document.body.style.removeProperty('padding-top'); }
    fit();
  }).catch(function () {});
})();
