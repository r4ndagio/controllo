'use strict';

const REPOSITORY = 'r4ndagio/controllo';
const LATEST_RELEASE = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const CHECK_INTERVAL = 4 * 60 * 60 * 1000;
const STABLE_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function availableUpdate(installedVersion, release) {
  if (!release || release.draft || release.prerelease || typeof release.tag_name !== 'string') return null;

  const tag = release.tag_name;
  const version = tag.replace(/^v/, '');
  const latest = STABLE_VERSION.exec(version);
  const installed = STABLE_VERSION.exec(installedVersion);
  if (!latest || !installed) return null;

  const difference = latest.slice(1).findIndex((part, index) => part !== installed[index + 1]);
  if (difference < 0 || BigInt(latest[difference + 1]) < BigInt(installed[difference + 1])) return null;

  const installer = `CONTROLLO-Setup-${version}.exe`;
  if (!Array.isArray(release.assets) || !release.assets.some((asset) => asset?.name === installer && asset.state === 'uploaded')) return null;

  return { version, url: `https://github.com/${REPOSITORY}/releases/tag/${tag}` };
}

function startUpdateChecks({ app, net, dialog, shell, getWindow, translate }) {
  const supported = process.platform === 'win32';

  const shown = new Set();
  let update;
  let pending;
  let status = { checkedAt: null, result: supported ? 'idle' : 'unsupported', update: null };
  let showing = false;

  async function showUpdate() {
    if (!update || shown.has(update.version) || showing || app.isQuitting) return;
    const window = getWindow();
    if (!window || window.isDestroyed() || !window.isVisible() || window.isMinimized() || !window.isFocused()) return;

    const { version, url } = update;
    showing = true;
    try {
      const { response } = await dialog.showMessageBox(window, {
        type: 'info',
        title: 'CONTROLLO.',
        message: translate('Aggiornamento disponibile'),
        detail: `${translate('Versione installata')}: ${app.getVersion()}\n${translate('Nuova versione')}: ${version}`,
        buttons: [translate('Scarica aggiornamento'), translate('Più tardi')],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      shown.add(version);
      if (response === 0) await shell.openExternal(url);
    } catch (error) {
      console.warn('[updates]', error.message);
    } finally {
      showing = false;
    }
  }

  async function fetchStatus() {
    try {
      const response = await net.fetch(LATEST_RELEASE, {
        headers: { Accept: 'application/vnd.github+json' },
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok && response.status !== 404) throw new Error('Release check failed');
      update = response.ok ? availableUpdate(app.getVersion(), await response.json()) : null;
      status = { checkedAt: Date.now(), result: update ? 'available' : 'current', update };
    } catch {
      status = { checkedAt: Date.now(), result: 'error', update: status.update };
    }
    return status;
  }

  function check() {
    if (!supported || app.isQuitting) return Promise.resolve(status);
    if (!pending) pending = fetchStatus().finally(() => { pending = null; });
    return pending;
  }

  async function checkInBackground() {
    if ((await check()).result === 'available') void showUpdate();
  }

  if (supported && app.isPackaged) {
    app.on('browser-window-focus', () => { if (status.result === 'available') void showUpdate(); });
    setInterval(checkInBackground, CHECK_INTERVAL).unref();
    void checkInBackground();
  }

  return { check, status: () => status };
}

module.exports = { availableUpdate, startUpdateChecks };
