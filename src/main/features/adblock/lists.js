'use strict';
/**
 * Liste di filtri (formato uBlock Origin / Adblock Plus) per ogni livello di blocco.
 * Ogni lista ha un indirizzo principale e, quando esiste, un mirror: se il primo non risponde si
 * prova il successivo. Le liste sono scaricate con ctx.net.fetch e conservate su disco.
 */

const UBO = (f) => [
  `https://ublockorigin.github.io/uAssets/filters/${f}`,
  `https://cdn.jsdelivr.net/gh/uBlockOrigin/uAssets@master/filters/${f}`,
];
const GHOSTERY = 'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets';

/** id → { urls, levels } ; levels = livelli in cui la lista è attiva */
const LISTS = {
  // ---- pubblicità e tracciatori (standard)
  'easylist': { urls: ['https://easylist.to/easylist/easylist.txt', `${GHOSTERY}/easylist/easylist.txt`], min: 'standard' },
  'easyprivacy': { urls: ['https://easylist.to/easylist/easyprivacy.txt', `${GHOSTERY}/easylist/easyprivacy.txt`], min: 'standard' },
  'easylist-italy': { urls: ['https://easylist-downloads.adblockplus.org/easylistitaly.txt'], min: 'standard' },
  'peter-lowe': { urls: ['https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=0&mimetype=plaintext', `${GHOSTERY}/peter-lowe/serverlist.txt`], min: 'standard' },
  'ubo-filters': { urls: UBO('filters.txt'), min: 'standard' },
  'ubo-filters-general': { urls: UBO('filters-general.txt'), min: 'standard', optional: true },
  'ubo-filters-2020': { urls: UBO('filters-2020.txt'), min: 'standard' },
  'ubo-filters-2021': { urls: UBO('filters-2021.txt'), min: 'standard' },
  'ubo-filters-2022': { urls: UBO('filters-2022.txt'), min: 'standard' },
  'ubo-filters-2023': { urls: UBO('filters-2023.txt'), min: 'standard' },
  'ubo-filters-2024': { urls: UBO('filters-2024.txt'), min: 'standard' },
  'ubo-filters-2025': { urls: UBO('filters-2025.txt'), min: 'standard', optional: true },
  'ubo-filters-2026': { urls: UBO('filters-2026.txt'), min: 'standard', optional: true },
  'ubo-privacy': { urls: UBO('privacy.txt'), min: 'standard' },
  'ubo-badware': { urls: UBO('badware.txt'), min: 'standard' },
  'ubo-resource-abuse': { urls: UBO('resource-abuse.txt'), min: 'standard' },
  'ubo-link-shorteners': { urls: UBO('ubo-link-shorteners.txt'), min: 'standard', optional: true },
  // correzioni: evitano che i siti si rompano e contengono le regole aggiornate per YouTube
  'ubo-unbreak': { urls: UBO('unbreak.txt'), min: 'standard' },
  'ubo-quick-fixes': { urls: UBO('quick-fixes.txt'), min: 'standard' },
  // ---- fastidi: avvisi cookie, banner, popup (aggressive)
  'ubo-annoyances-cookies': { urls: UBO('annoyances-cookies.txt'), min: 'aggressive' },
  'ubo-annoyances-others': { urls: UBO('annoyances-others.txt'), min: 'aggressive' },
  'easylist-cookie': { urls: ['https://secure.fanboy.co.nz/fanboy-cookiemonster.txt', 'https://easylist-downloads.adblockplus.org/easylist-cookie.txt'], min: 'aggressive' },
  // ---- massimo: social, anti-adblock, altri fastidi
  'fanboy-social': { urls: ['https://easylist.to/easylist/fanboy-social.txt', 'https://secure.fanboy.co.nz/fanboy-social.txt'], min: 'max' },
  'fanboy-annoyance': { urls: ['https://secure.fanboy.co.nz/fanboy-annoyance.txt', 'https://easylist.to/easylist/fanboy-annoyance.txt'], min: 'max' },
  'anti-adblock': { urls: ['https://easylist-downloads.adblockplus.org/antiadblockfilters.txt'], min: 'max' },
};

/** script e risorse di uBlock Origin (scriptlet +js(...) e redirect), nel formato del motore */
const RESOURCES = { urls: [`${GHOSTERY}/ublock-origin/resources.json`, 'https://cdn.jsdelivr.net/gh/ghostery/adblocker@master/packages/adblocker/assets/ublock-origin/resources.json'] };

const LEVELS = ['off', 'standard', 'aggressive', 'max'];
const rank = (l) => LEVELS.indexOf(l);

function listsFor(level) {
  if (rank(level) < 1) return [];
  return Object.keys(LISTS).filter((id) => rank(LISTS[id].min) <= rank(level));
}

/**
 * Regole aggiunte da CONTROLLO. (oltre alle liste). Tenute volutamente poche e prudenti.
 * YouTube: le regole principali arrivano da uBO (filters.txt / quick-fixes.txt), aggiornate ogni giorno;
 * qui solo un rinforzo che non dipende dalle versioni delle liste.
 */
const EXTRA_RULES = {
  standard: [
    'youtube.com##+js(json-prune, playerResponse.adPlacements playerResponse.playerAds playerResponse.adSlots adPlacements playerAds adSlots)',
    'youtube.com##+js(set, ytInitialPlayerResponse.adPlacements, undefined)',
    'youtube.com##+js(set, ytInitialPlayerResponse.playerAds, undefined)',
    'youtube.com##+js(set, ytInitialPlayerResponse.adSlots, undefined)',
    'www.youtube.com##ytd-ad-slot-renderer',
    'www.youtube.com##ytd-in-feed-ad-layout-renderer',
    'www.youtube.com##ytd-promoted-sparkles-web-renderer',
    'www.youtube.com##ytd-banner-promo-renderer',
    'www.youtube.com##ytd-statement-banner-renderer',
    'www.youtube.com##ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer)',
    'www.youtube.com###player-ads',
    'www.youtube.com###masthead-ad',
    'www.youtube.com##.ytp-ad-overlay-container',
    'm.youtube.com##ytm-promoted-sparkles-web-renderer',
    '||youtube.com/pagead/$xhr,image,script,ping',
    '||youtube.com/api/stats/ads$xhr,image,ping',
    '||youtube.com/ptracking$xhr,image,ping',
    '||googleads.g.doubleclick.net^',
  ],
  aggressive: [],
  max: [],
};

/** variabili dei blocchi "!#if" delle liste uBO: CONTROLLO. è un Chromium desktop con supporto uBO */
const ENV = {
  ext_ublock: true,
  ext_ghostery: true,
  env_chromium: true,
  env_edge: false,
  env_firefox: false,
  env_safari: false,
  env_mobile: false,
  env_mv3: false,
  ext_ubol: false,
  ext_abp: false,
  adguard: false,
  adguard_app_windows: false,
  cap_html_filtering: false,
  cap_user_stylesheet: true,
  cap_ipaddress: false,
};

module.exports = { LISTS, RESOURCES, LEVELS, rank, listsFor, EXTRA_RULES, ENV };
