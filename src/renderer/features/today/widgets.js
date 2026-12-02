'use strict';
/* global CTRL */
/** Widget di "Oggi": Orologi (fusi orari), Meteo (open-meteo.com) e Sistema. */
(() => {
  const { ui, store } = CTRL;
  const { h, ICON, openModal } = ui;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    clock: P('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
    cloudSun: P('<path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4"/><path d="M15.9 13A4 4 0 1 0 8.2 10"/><path d="M17 22H8a5 5 0 1 1 4.9-6H14a3 3 0 0 1 3 3v0a3 3 0 0 1 0 3z"/>'),
    cpu: P('<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>'),
  };

  CTRL.i18n.extend({
    Orologi: 'Clocks', Meteo: 'Weather', Sistema: 'System', 'Modifica orologi': 'Edit clocks', 'Ora locale': 'Local time',
    'Cerca una città o un fuso orario…': 'Search a city or time zone…', 'Nessun risultato.': 'No results.',
    'Orologi mostrati': 'Clocks shown', 'Aggiungi orologio': 'Add clock', Rimuovi: 'Remove', Fine: 'Done', ieri: 'yesterday', domani: 'tomorrow',
    'Scegli la tua città per vedere il meteo.': 'Choose your city to see the weather.', 'Cerca la città…': 'Search city…', Cerca: 'Search',
    'Il nome della città viene inviato a open-meteo.com (servizio gratuito, senza account) per trovare le previsioni; poi solo le coordinate.': 'The city name is sent to open-meteo.com (a free service, no account) to find the forecast; after that only its coordinates.',
    Cambia: 'Change', 'Percepita': 'Feels like', Umidità: 'Humidity', Vento: 'Wind', 'Meteo non disponibile': 'Weather unavailable', Riprova: 'Retry',
    Sereno: 'Clear', 'Prevalentemente sereno': 'Mostly clear', 'Parzialmente nuvoloso': 'Partly cloudy', Coperto: 'Overcast', Nebbia: 'Fog',
    Pioggerella: 'Drizzle', 'Pioggerella gelata': 'Freezing drizzle', 'Pioggia debole': 'Light rain', Pioggia: 'Rain', 'Pioggia forte': 'Heavy rain',
    'Pioggia gelata': 'Freezing rain', 'Neve debole': 'Light snow', Neve: 'Snow', 'Neve forte': 'Heavy snow', 'Nevischio': 'Snow grains',
    Rovesci: 'Showers', 'Rovesci forti': 'Heavy showers', 'Rovesci di neve': 'Snow showers', Temporale: 'Thunderstorm', 'Temporale con grandine': 'Thunderstorm with hail',
    Processore: 'Processor', Memoria: 'Memory', Batteria: 'Battery', Rete: 'Network', 'Acceso da': 'Up for', Online: 'Online', 'Non in linea': 'Offline',
    'Alimentato dalla rete elettrica': 'Plugged in', 'In carica': 'Charging', 'A batteria': 'On battery', 'CONTROLLO. usa': 'CONTROLLO. uses', 'Nessuna batteria': 'No battery',
  }, [
    [/^(\d+) g (\d+) h$/, '$1 d $2 h'],
  ]);

  const loc = () => CTRL.locale;
  const ST = () => { const v = store.get('today', null); return v && typeof v === 'object' ? v : {}; };
  const setST = (patch) => store.update('today', (o) => ({ ...(o && typeof o === 'object' ? o : {}), ...patch }), {});
  const num = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString(loc(), { maximumFractionDigits: d, minimumFractionDigits: d }) : '–');

  // ================================================================== Orologi
  const LOCAL_TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })();
  const cityOf = (tz) => String(tz).split('/').pop().replace(/_/g, ' ');
  let TZ_LIST = null;
  const tzList = () => {
    if (!TZ_LIST) {
      let all = [];
      try { all = Intl.supportedValuesOf('timeZone'); } catch { all = ['UTC', 'Europe/Rome', 'Europe/London', 'America/New_York', 'Asia/Tokyo']; }
      TZ_LIST = all.map((tz) => ({ tz, city: cityOf(tz), key: tz.toLowerCase().replace(/_/g, ' ') }));
    }
    return TZ_LIST;
  };
  const validTz = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };
  function clocks() {
    const c = ST().clocks;
    if (Array.isArray(c)) return c.filter((x) => x && validTz(x.tz)).slice(0, 8);
    const second = LOCAL_TZ === 'America/New_York' ? 'Europe/London' : 'America/New_York';
    return [{ tz: LOCAL_TZ, label: '' }, { tz: second, label: cityOf(second) }];
  }
  /** minuti di differenza tra il fuso tz e l'ora locale */
  function tzOffsetMin(tz, d = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d);
    const g = (t) => Number(parts.find((p) => p.type === t)?.value);
    const asUTC = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'));
    const localAsUTC = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
    return Math.round((asUTC - localAsUTC) / 60000);
  }

  let clockInst = null;
  function renderClocks(container) {
    disposeClocks();
    const wrap = h('div', { class: 'today-clocks' });
    const draw = () => {
      const now = new Date();
      const today = now.getDate();
      wrap.replaceChildren(...clocks().map((c) => {
        const isLocal = c.tz === LOCAL_TZ && !c.label;
        const time = now.toLocaleTimeString(loc(), { timeZone: c.tz, hour: '2-digit', minute: '2-digit' });
        const off = tzOffsetMin(c.tz, now);
        const tzDay = Number(new Intl.DateTimeFormat('en-US', { timeZone: c.tz, day: 'numeric' }).format(now));
        const dayTxt = tzDay === today ? '' : (off > 0 ? 'domani' : 'ieri');
        const offTxt = off === 0 ? '' : `${off > 0 ? '+' : '−'}${Math.floor(Math.abs(off) / 60)}${Math.abs(off) % 60 ? `:${String(Math.abs(off) % 60).padStart(2, '0')}` : ''} h`;
        return h('div', { class: `today-clock${isLocal ? ' local' : ''}` },
          h('div', { class: 'today-clock-time', 'data-no-i18n': '' }, time),
          h('div', { class: 'today-clock-city' }, isLocal ? h('span', {}, 'Ora locale') : h('span', { 'data-no-i18n': '' }, c.label || cityOf(c.tz))),
          h('div', { class: 'today-clock-meta' }, dayTxt ? h('span', {}, dayTxt) : null, offTxt ? h('span', { 'data-no-i18n': '' }, offTxt) : null));
      }));
    };
    draw();
    container.replaceChildren(wrap, h('button', { class: 'today-link', onclick: () => editClocks(draw) }, 'Modifica orologi'));
    // aggiornamento allo scoccare di ogni minuto
    const inst = { timer: null, timeout: null };
    inst.timeout = setTimeout(() => { draw(); inst.timer = setInterval(draw, 60000); }, 60000 - (Date.now() % 60000) + 50);
    clockInst = inst;
  }
  function disposeClocks() {
    if (!clockInst) return;
    clearTimeout(clockInst.timeout);
    clearInterval(clockInst.timer);
    clockInst = null;
  }

  function editClocks(onChange) {
    let list = clocks();
    const listEl = h('div', { class: 'today-tz-list' });
    const results = h('div', { class: 'today-tz-results' });
    const search = h('input', { type: 'search', placeholder: 'Cerca una città o un fuso orario…', autofocus: true });
    const save = () => { setST({ clocks: list }); onChange(); };
    const drawList = () => listEl.replaceChildren(...list.map((c, i) => h('div', { class: 'today-tz-item' },
      h('span', { class: 'grow', 'data-no-i18n': '' }, c.tz === LOCAL_TZ && !c.label ? CTRL.tr('Ora locale') : (c.label || cityOf(c.tz))),
      h('span', { class: 'today-hint', 'data-no-i18n': '' }, c.tz),
      h('button', { class: 'icon-btn', title: 'Rimuovi', html: ICON.trash, disabled: list.length <= 1, onclick: () => { list = list.filter((_, k) => k !== i); save(); drawList(); } }))));
    const drawResults = () => {
      const q = search.value.trim().toLowerCase();
      if (q.length < 2) { results.replaceChildren(); return; }
      const found = tzList().filter((x) => x.key.includes(q)).slice(0, 8);
      results.replaceChildren(...(found.length ? found.map((x) => h('button', {
        class: 'today-tz-result', disabled: list.length >= 8,
        onclick: () => { list = [...list, { tz: x.tz, label: x.city }]; save(); drawList(); search.value = ''; drawResults(); },
      }, h('span', { 'data-no-i18n': '' }, x.city), h('span', { class: 'today-hint', 'data-no-i18n': '' }, x.tz))) : [h('div', { class: 'today-hint' }, 'Nessun risultato.')]));
    };
    search.addEventListener('input', drawResults);
    drawList();
    openModal({
      title: 'Orologi', size: 'sm',
      body: h('div', { class: 'form-grid' },
        h('div', { class: 'field' }, h('div', { class: 'label' }, 'Orologi mostrati'), listEl),
        h('div', { class: 'field' }, h('div', { class: 'label' }, 'Aggiungi orologio'), search, results)),
      footer: (close) => [h('button', { class: 'btn primary', onclick: close }, 'Fine')],
    });
  }

  CTRL.registerWidget({ id: 'clocks', title: 'Orologi', size: 's', icon: I.clock, render: renderClocks, dispose: disposeClocks });

  // ================================================================== Meteo
  const WMO = {
    0: ['Sereno', 'clear'], 1: ['Prevalentemente sereno', 'clear'], 2: ['Parzialmente nuvoloso', 'partly'], 3: ['Coperto', 'cloud'],
    45: ['Nebbia', 'fog'], 48: ['Nebbia', 'fog'], 51: ['Pioggerella', 'drizzle'], 53: ['Pioggerella', 'drizzle'], 55: ['Pioggerella', 'drizzle'],
    56: ['Pioggerella gelata', 'drizzle'], 57: ['Pioggerella gelata', 'drizzle'], 61: ['Pioggia debole', 'rain'], 63: ['Pioggia', 'rain'], 65: ['Pioggia forte', 'rain'],
    66: ['Pioggia gelata', 'rain'], 67: ['Pioggia gelata', 'rain'], 71: ['Neve debole', 'snow'], 73: ['Neve', 'snow'], 75: ['Neve forte', 'snow'], 77: ['Nevischio', 'snow'],
    80: ['Rovesci', 'rain'], 81: ['Rovesci', 'rain'], 82: ['Rovesci forti', 'rain'], 85: ['Rovesci di neve', 'snow'], 86: ['Rovesci di neve', 'snow'],
    95: ['Temporale', 'storm'], 96: ['Temporale con grandine', 'storm'], 99: ['Temporale con grandine', 'storm'],
  };
  const sunPath = '<circle cx="12" cy="12" r="4.2" fill="#fbbf24" stroke="#f59e0b"/><path stroke="#f59e0b" d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>';
  const moonPath = '<path fill="#c7d2fe" stroke="#818cf8" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>';
  const cloudPath = (y = 0, fill = '#e2e8f0') => `<path transform="translate(0 ${y})" fill="${fill}" stroke="#94a3b8" d="M17.5 19H8a5 5 0 1 1 1.2-9.86A6 6 0 0 1 20.5 12.5 3.3 3.3 0 0 1 17.5 19z"/>`;
  function weatherIcon(code, day = true) {
    const kind = (WMO[code] || ['', 'cloud'])[1];
    const S = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    switch (kind) {
      case 'clear': return S(day ? sunPath : moonPath);
      case 'partly': return S(`<g transform="translate(4 -3) scale(.7)">${day ? sunPath : moonPath}</g>${cloudPath(2)}`);
      case 'cloud': return S(cloudPath(0, '#cbd5e1'));
      case 'fog': return S(`${cloudPath(-3)}<path stroke="#94a3b8" d="M5 20h14M7 22.5h10"/>`);
      case 'drizzle': return S(`${cloudPath(-3)}<path stroke="#38bdf8" d="M9 19.5v1M13 19.5v1M17 19.5v1"/>`);
      case 'rain': return S(`${cloudPath(-3)}<path stroke="#0ea5e9" stroke-width="1.8" d="M9 18.5l-1 3M13 18.5l-1 3M17 18.5l-1 3"/>`);
      case 'snow': return S(`${cloudPath(-3)}<g fill="#7dd3fc"><circle cx="8.5" cy="20" r="1"/><circle cx="12.5" cy="21.5" r="1"/><circle cx="16.5" cy="20" r="1"/></g>`);
      case 'storm': return S(`${cloudPath(-3, '#cbd5e1')}<path fill="#facc15" stroke="#eab308" d="M13 15.5 10 20h3l-1.5 3.5L16 18.5h-3l1.5-3z"/>`);
      default: return S(cloudPath());
    }
  }
  const wDesc = (code) => (WMO[code] || ['–'])[0];

  let weatherInst = null;
  function renderWeather(container) {
    disposeWeather();
    const inst = { alive: true, timer: null, container };
    weatherInst = inst;
    const w = ST().weather;
    if (!w || !Number.isFinite(w.lat)) { weatherSetup(container, inst); return; }
    const load = async (force) => {
      let res;
      try { res = await CTRL.invoke('feat:today:weather', { lat: w.lat, lon: w.lon, force: !!force }); } catch (e) { res = { ok: false, error: e.message }; }
      if (!inst.alive) return;
      if (!res?.ok) {
        container.replaceChildren(h('div', { class: 'today-empty' }, h('p', {}, 'Meteo non disponibile'), h('p', { class: 'today-hint' }, res?.error || ''),
          h('div', { class: 'row', style: { justifyContent: 'center' } },
            h('button', { class: 'btn', onclick: () => load(true) }, 'Riprova'),
            h('button', { class: 'btn', onclick: () => weatherSetup(container, inst) }, 'Cambia'))));
        return;
      }
      drawWeather(container, inst, w, res);
    };
    container.replaceChildren(h('div', { class: 'today-none center' }, '…'));
    load(false);
    inst.timer = setInterval(() => { if (!document.hidden) load(false); }, 30 * 60000 + 5000);
  }
  function disposeWeather() {
    if (!weatherInst) return;
    weatherInst.alive = false;
    clearInterval(weatherInst.timer);
    weatherInst = null;
  }

  function drawWeather(container, inst, w, d) {
    const c = d.current || {};
    const hourFmt = (t) => {
      try { return new Date(t).toLocaleTimeString(loc(), { timeZone: d.tz || undefined, hour: 'numeric' }); } catch { return new Date(t).toLocaleTimeString(loc(), { hour: 'numeric' }); }
    };
    const dayFmt = (t, i) => (i === 0 ? null : new Date(t + 12 * 3600000).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }));
    const hours = (d.hourly || []).filter((x) => x.t > Date.now() - 3600000).slice(0, 6);
    container.replaceChildren(h('div', { class: 'today-weather' },
      h('div', { class: 'today-w-now' },
        h('div', { class: 'today-w-icon', html: weatherIcon(c.code, c.day) }),
        h('div', { class: 'today-w-temp', 'data-no-i18n': '' }, `${num(c.temp)}°`),
        h('div', { class: 'today-w-desc' },
          h('div', { class: 'today-strong' }, wDesc(c.code)),
          h('div', { class: 'today-hint' }, h('span', {}, 'Percepita'), h('span', { 'data-no-i18n': '' }, ` ${num(c.feels)}° · `), h('span', {}, 'Umidità'), h('span', { 'data-no-i18n': '' }, ` ${num(c.humidity)}% · `),
            h('span', {}, 'Vento'), h('span', { 'data-no-i18n': '' }, ` ${num(c.wind)} km/h`)))),
      hours.length ? h('div', { class: 'today-w-hours' }, hours.map((x) => h('div', { class: 'today-w-hour' },
        h('span', { class: 'today-hint', 'data-no-i18n': '' }, hourFmt(x.t)),
        h('span', { class: 'today-w-mini', html: weatherIcon(x.code, x.day) }),
        h('span', { 'data-no-i18n': '' }, `${num(x.temp)}°`),
        x.pop >= 20 ? h('span', { class: 'today-w-pop', 'data-no-i18n': '' }, `${x.pop}%`) : null))) : null,
      h('div', { class: 'today-w-days' }, (d.daily || []).slice(1, 4).map((x, i) => h('div', { class: 'today-w-day' },
        h('span', { class: 'today-w-dname', 'data-no-i18n': '' }, dayFmt(x.t, i + 1)),
        h('span', { class: 'today-w-mini', html: weatherIcon(x.code, true) }),
        h('span', { 'data-no-i18n': '' }, h('b', {}, `${num(x.max)}°`), ` ${num(x.min)}°`)))),
      h('div', { class: 'today-w-foot' },
        h('span', { 'data-no-i18n': '' }, [w.name, w.country].filter(Boolean).join(', ')),
        h('span', { class: 'spacer' }),
        h('button', { class: 'today-link', onclick: () => weatherSetup(container, inst) }, 'Cambia'))));
  }

  function weatherSetup(container, inst) {
    clearInterval(inst.timer);
    const input = h('input', { type: 'search', placeholder: 'Cerca la città…', maxlength: '80' });
    const results = h('div', { class: 'today-w-results' });
    const go = async () => {
      const q = input.value.trim();
      if (q.length < 2) return;
      results.replaceChildren(h('div', { class: 'today-hint' }, '…'));
      const res = await CTRL.invoke('feat:today:geocode', q).catch((e) => ({ ok: false, error: e.message }));
      if (!inst.alive) return;
      if (!res?.ok) { results.replaceChildren(h('div', { class: 'today-err-text' }, res?.error || '?')); return; }
      if (!res.results.length) { results.replaceChildren(h('div', { class: 'today-hint' }, 'Nessun risultato.')); return; }
      results.replaceChildren(...res.results.map((r) => h('button', {
        class: 'today-tz-result',
        onclick: () => { setST({ weather: { name: r.name, admin: r.admin, country: r.country, lat: r.lat, lon: r.lon } }); renderWeather(container); },
      }, h('span', { 'data-no-i18n': '' }, r.name), h('span', { class: 'today-hint', 'data-no-i18n': '' }, [r.admin, r.country].filter(Boolean).join(', ')))));
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    container.replaceChildren(h('div', { class: 'today-w-setup' },
      h('p', {}, 'Scegli la tua città per vedere il meteo.'),
      h('div', { class: 'today-task-add' }, input, h('button', { class: 'btn', onclick: go }, h('span', { html: ICON.search }), 'Cerca')),
      results,
      h('p', { class: 'today-hint' }, 'Il nome della città viene inviato a open-meteo.com (servizio gratuito, senza account) per trovare le previsioni; poi solo le coordinate.')));
  }

  CTRL.registerWidget({ id: 'weather', title: 'Meteo', size: 'm', icon: I.cloudSun, render: renderWeather, dispose: disposeWeather });

  // ================================================================== Sistema
  const fmtBytes = (b) => {
    if (!Number.isFinite(b)) return '–';
    if (b >= 1024 ** 3) return `${num(b / 1024 ** 3, 1)} GB`;
    return `${num(b / 1024 ** 2)} MB`;
  };
  const fmtUptime = (s) => {
    const d = Math.floor(s / 86400);
    const hh = Math.floor((s % 86400) / 3600);
    const mm = Math.floor((s % 3600) / 60);
    if (d) return `${d} g ${hh} h`;
    return hh ? `${hh} h ${mm} min` : `${mm} min`;
  };

  let sysInst = null;
  function renderSystem(container) {
    disposeSystem();
    const inst = { alive: true, timer: null, battery: null };
    sysInst = inst;
    const bar = (pct, warn) => h('div', { class: `today-bar${warn ? ' warn' : ''}` }, h('span', { style: { width: `${Math.max(0, Math.min(100, pct || 0))}%` } }));
    const row = (label, value, extra) => h('div', { class: 'today-sys-row' },
      h('div', { class: 'today-sys-line' }, h('span', { class: 'today-hint' }, label), h('span', { class: 'today-sys-val', 'data-no-i18n': '' }, value)), extra || null);
    const draw = (s) => {
      if (!inst.alive) return;
      const memUsed = s.memTotal - s.memFree;
      const memPct = s.memTotal ? (memUsed / s.memTotal) * 100 : 0;
      const b = inst.battery;
      let battery;
      if (b && b.real) {
        battery = row('Batteria', `${Math.round(b.level * 100)}%`, h('div', {}, bar(b.level * 100, b.level < 0.2 && !b.charging), h('div', { class: 'today-hint' }, b.charging ? 'In carica' : 'A batteria')));
      } else {
        battery = row('Batteria', '', h('div', { class: 'today-hint' }, s.onBattery ? 'A batteria' : 'Alimentato dalla rete elettrica'));
      }
      const online = s.online && navigator.onLine;
      container.replaceChildren(h('div', { class: 'today-sys' },
        row('Processore', s.cpu == null ? '…' : `${s.cpu}%`, bar(s.cpu, s.cpu > 85)),
        row('Memoria', `${fmtBytes(memUsed)} / ${fmtBytes(s.memTotal)}`, bar(memPct, memPct > 90)),
        battery,
        h('div', { class: 'today-sys-grid' },
          h('div', {}, h('div', { class: 'today-hint' }, 'Rete'), h('div', { class: `today-net ${online ? 'on' : 'off'}` }, h('span', { class: 'today-dot' }), h('span', {}, online ? 'Online' : 'Non in linea'))),
          h('div', {}, h('div', { class: 'today-hint' }, 'Acceso da'), h('div', { class: 'today-sys-val' }, fmtUptime(s.uptime))),
          Number.isFinite(s.appMem) ? h('div', {}, h('div', { class: 'today-hint' }, 'CONTROLLO. usa'), h('div', { class: 'today-sys-val', 'data-no-i18n': '' }, fmtBytes(s.appMem))) : null)));
    };
    const poll = async () => {
      if (!inst.alive || document.hidden) return;
      try { draw(await CTRL.invoke('feat:today:sys')); } catch (err) { console.warn('[today] sys', err); }
    };
    container.replaceChildren(h('div', { class: 'today-none center' }, '…'));
    if (navigator.getBattery) {
      navigator.getBattery().then((bt) => {
        // su un PC fisso Chromium riporta "100%, in carica, tempo 0": lo trattiamo come "nessuna batteria"
        const real = !(bt.level === 1 && bt.charging && bt.chargingTime === 0);
        inst.battery = real ? { level: bt.level, charging: bt.charging, real: true } : null;
        const upd = () => { if (inst.battery) Object.assign(inst.battery, { level: bt.level, charging: bt.charging }); };
        bt.addEventListener('levelchange', upd);
        bt.addEventListener('chargingchange', upd);
      }).catch(() => {});
    }
    CTRL.invoke('feat:today:sys-prime').catch(() => {}).then(() => setTimeout(poll, 600));
    inst.timer = setInterval(poll, 2500);
  }
  function disposeSystem() {
    if (!sysInst) return;
    sysInst.alive = false;
    clearInterval(sysInst.timer);
    sysInst = null;
  }

  CTRL.registerWidget({ id: 'system', title: 'Sistema', size: 's', icon: I.cpu, render: renderSystem, dispose: disposeSystem });
})();
