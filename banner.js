(function () {
  var BASE = 'https://status.neurotence.com';
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  fetch(BASE + '/status.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var bad = d.services.filter(function (s) { return s.status !== 'operational'; });
      if (!bad.length) return;
      var key = 'nt-status-' + bad.map(function (s) { return s.id; }).join(',');
      try { if (sessionStorage.getItem(key)) return; } catch (e) {}
      var out = bad.some(function (s) { return s.status === 'outage'; });
      var bar = document.createElement('div');
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483000;display:flex;gap:12px;align-items:center;justify-content:center;padding:9px 40px 9px 16px;font:500 14px/1.3 system-ui,sans-serif;color:#fff;text-align:center;background:' + (out ? '#dc2626' : '#d97706');
      bar.innerHTML = '<span>Possible issues with <b>' + list(bad.map(function (s) { return s.name.replace(/</g, '&lt;'); })) + '</b></span><a href="' + BASE + '" target="_blank" rel="noopener" style="color:#fff;text-decoration:underline">View status</a><button aria-label="Dismiss" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;color:#fff;font-size:20px;cursor:pointer">×</button>';
      document.body.insertBefore(bar, document.body.firstChild);
      // Normal scrolling pages: make room so the bar never covers the top of the page. App-style full-screen layouts just get the overlay.
      var pad = 0, de = document.documentElement;
      if (de.scrollHeight > window.innerHeight + 2 && getComputedStyle(document.body).position !== 'fixed') { pad = bar.offsetHeight; document.body.style.setProperty('padding-top', (parseFloat(getComputedStyle(document.body).paddingTop) || 0) + pad + 'px', 'important'); }
      bar.querySelector('button').onclick = function () { try { sessionStorage.setItem(key, '1'); } catch (e) {} if (pad) document.body.style.removeProperty('padding-top'); bar.remove(); };
    }).catch(function () {});
})();
