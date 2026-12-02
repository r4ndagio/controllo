'use strict';
/**
 * Meteo da open-meteo.com (gratuito, senza chiave). Viene inviato solo il nome della città
 * (ricerca) e poi le sue coordinate (previsioni). Cache di 30 minuti.
 */
const CACHE_MS = 30 * 60 * 1000;
const TIMEOUT = 15000;

function createWeather(ctx, { T }) {
  const cache = new Map(); // "lat,lon" → { at, data }

  async function getJSON(url) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), TIMEOUT);
    try {
      const res = await ctx.net.fetch(url, { signal: ac.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(T(`Errore del server (${res.status})`));
      const text = await res.text();
      if (text.length > 2_000_000) throw new Error('risposta troppo grande');
      return JSON.parse(text);
    } catch (err) {
      if (err.name === 'AbortError') throw new Error(T('Il server non risponde (tempo scaduto).'));
      if (/ERR_/.test(err.message)) throw new Error(T('Connessione non riuscita: controlla la rete.'));
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function geocode(q) {
    const name = String(q || '').trim().slice(0, 80);
    if (name.length < 2) return { ok: true, results: [] };
    try {
      const u = new URL('https://geocoding-api.open-meteo.com/v1/search');
      u.searchParams.set('name', name);
      u.searchParams.set('count', '8');
      u.searchParams.set('language', ctx.uiLang() === 'en' ? 'en' : 'it');
      u.searchParams.set('format', 'json');
      const j = await getJSON(u.href);
      const results = (Array.isArray(j.results) ? j.results : []).slice(0, 8).map((r) => ({
        name: String(r.name || '').slice(0, 80),
        admin: String(r.admin1 || '').slice(0, 80),
        country: String(r.country || '').slice(0, 60),
        cc: String(r.country_code || '').slice(0, 4),
        lat: Number(r.latitude), lon: Number(r.longitude),
        tz: String(r.timezone || '').slice(0, 60),
      })).filter((r) => r.name && Number.isFinite(r.lat) && Number.isFinite(r.lon));
      return { ok: true, results };
    } catch (err) {
      return { ok: false, error: String(err.message || err) };
    }
  }

  async function forecast(arg = {}) {
    const lat = Number(arg.lat);
    const lon = Number(arg.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return { ok: false, error: T('Località non valida.') };
    }
    const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS && !arg.force) return { ok: true, ...hit.data, cachedAt: hit.at };
    try {
      const u = new URL('https://api.open-meteo.com/v1/forecast');
      u.searchParams.set('latitude', lat.toFixed(3));
      u.searchParams.set('longitude', lon.toFixed(3));
      u.searchParams.set('current', 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m');
      u.searchParams.set('hourly', 'temperature_2m,weather_code,precipitation_probability,is_day');
      u.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset');
      u.searchParams.set('timezone', 'auto');
      u.searchParams.set('forecast_days', '4');
      u.searchParams.set('timeformat', 'unixtime');
      const j = await getJSON(u.href);
      const c = j.current || {};
      const hNow = Date.now() / 1000 - 3600;
      const hourly = [];
      const H = j.hourly || {};
      for (let i = 0; i < (H.time || []).length && hourly.length < 12; i++) {
        if (H.time[i] < hNow) continue;
        hourly.push({ t: H.time[i] * 1000, temp: H.temperature_2m?.[i], code: H.weather_code?.[i], pop: H.precipitation_probability?.[i], day: H.is_day?.[i] !== 0 });
      }
      const D = j.daily || {};
      const daily = (D.time || []).map((t, i) => ({
        t: t * 1000, code: D.weather_code?.[i], max: D.temperature_2m_max?.[i], min: D.temperature_2m_min?.[i],
        pop: D.precipitation_probability_max?.[i], sunrise: (D.sunrise?.[i] || 0) * 1000, sunset: (D.sunset?.[i] || 0) * 1000,
      }));
      const data = {
        tz: String(j.timezone || ''), utcOffset: Number(j.utc_offset_seconds) || 0,
        current: { temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, code: c.weather_code, day: c.is_day !== 0, wind: c.wind_speed_10m },
        hourly, daily,
      };
      if (cache.size > 20) cache.clear();
      const at = Date.now();
      cache.set(key, { at, data });
      return { ok: true, ...data, cachedAt: at };
    } catch (err) {
      if (hit) return { ok: true, ...hit.data, cachedAt: hit.at, stale: true };
      return { ok: false, error: String(err.message || err) };
    }
  }

  return { geocode, forecast };
}

module.exports = { createWeather };
