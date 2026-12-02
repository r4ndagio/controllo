'use strict';

const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { once } = require('node:events');
const { createWriteStream } = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const REPOSITORY = 'r4ndagio/controllo';
const LATEST_RELEASE = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const CHECK_INTERVAL = 4 * 60 * 60 * 1000;
const STABLE_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const DOWNLOAD_HOSTS = new Set(['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com']);
const MAX_INSTALLER_BYTES = 2 * 1024 ** 3;

function availableUpdate(installedVersion, release) {
  if (!release || release.draft || release.prerelease || typeof release.tag_name !== 'string') return null;

  const tag = release.tag_name;
  const version = tag.replace(/^v/, '');
  const latest = STABLE_VERSION.exec(version);
  const installed = STABLE_VERSION.exec(installedVersion);
  if (!latest || !installed || latest[0] !== version) return null;

  const difference = latest.slice(1).findIndex((part, index) => part !== installed[index + 1]);
  if (difference < 0 || BigInt(latest[difference + 1]) < BigInt(installed[difference + 1])) return null;

  const filename = `CONTROLLO-Setup-${version}.exe`;
  const asset = Array.isArray(release.assets) && release.assets.find((entry) => entry?.name === filename && entry.state === 'uploaded');
  if (!asset) return null;

  const url = `https://github.com/${REPOSITORY}/releases/tag/${tag}`;
  if (!/^sha256:[a-f0-9]{64}$/.test(asset.digest) ||
      !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > MAX_INSTALLER_BYTES) return { version, url };

  return {
    version,
    url,
    installer: {
      filename,
      url: `https://github.com/${REPOSITORY}/releases/download/${tag}/${filename}`,
      digest: asset.digest,
      size: asset.size,
    },
  };
}

const allowedDownload = (value) => {
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === 'https:' && !url.username && !url.password && !url.port && DOWNLOAD_HOSTS.has(url.hostname);
};

/**
 * Requests the installer and checks every redirect before following it.
 * Electron's net.fetch reports no final URL and cancels manual redirects, so net.request is used instead.
 */
function requestInstaller(net, url, signal) {
  return new Promise((resolve, reject) => {
    if (!allowedDownload(url)) { reject(new Error('Unexpected installer URL')); return; }
    let redirects = 0, settled = false;
    const request = net.request({ url, redirect: 'manual', credentials: 'omit', useSessionCookies: false });
    const fail = (error) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      try { request.abort(); } catch { /* request already finished */ }
      reject(error);
    };
    const onAbort = () => fail(signal.reason instanceof Error ? signal.reason : new Error('Installer download aborted'));
    if (signal.aborted) { onAbort(); return; }
    signal.addEventListener('abort', onAbort, { once: true });
    request.on('redirect', (_status, _method, location) => {
      if (++redirects > 5 || !allowedDownload(location)) { fail(new Error('Unexpected installer redirect')); return; }
      request.followRedirect();
    });
    request.on('response', (response) => {
      if (settled) return;
      if (response.statusCode !== 200) { fail(new Error(`Unexpected installer response ${response.statusCode}`)); return; }
      settled = true;
      signal.removeEventListener('abort', onAbort);
      resolve({ response, abort: () => { try { request.abort(); } catch { /* request already finished */ } } });
    });
    request.on('error', fail);
    request.end();
  });
}

async function downloadInstaller(net, installer, destination, progress) {
  const signal = AbortSignal.timeout(15 * 60 * 1000);
  const { response, abort } = await requestInstaller(net, installer.url, signal);
  const hash = createHash('sha256');
  let bytes = 0, percent = 0;
  const verify = new Transform({
    transform(chunk, _encoding, done) {
      bytes += chunk.length;
      if (bytes > installer.size) return done(new Error('Installer exceeds expected size'));
      hash.update(chunk);
      const next = Math.min(99, Math.floor(bytes / installer.size * 100));
      if (next !== percent) { percent = next; progress(percent); }
      done(null, chunk);
    },
  });
  try {
    await pipeline(response, verify, createWriteStream(destination, { flags: 'wx' }), { signal });
  } catch (error) {
    abort();
    throw error;
  }
  if (bytes !== installer.size || `sha256:${hash.digest('hex')}` !== installer.digest) throw new Error('Installer verification failed');
}

async function launchInstaller(executable) {
  // Flags supported by the electron-builder NSIS installer. --updated allows
  // the existing process time to exit and preserves the installation settings.
  const child = spawn(executable, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' });
  await once(child, 'spawn');
  child.unref();
}

function startUpdateChecks({ app, net, dialog, shell, getWindow, translate, onStatus, prepareRestart, isLocked }) {
  const supported = process.platform === 'win32';
  const canInstall = supported && app.isPackaged;
  const shown = new Set();
  let update, pending, showing = false;
  let status = { checkedAt: null, result: supported ? 'idle' : 'unsupported', update: null, phase: 'idle' };
  const publish = (next) => {
    status = { ...status, ...next };
    onStatus?.(status);
    return status;
  };
  const busy = () => status.phase === 'downloading' || status.phase === 'installing';
  const cacheDirectory = () => path.join(app.getPath('userData'), 'updates');

  let cleanup;

  async function install(version) {
    if (!canInstall || busy() || app.isQuitting || isLocked() || !update?.installer || version !== update.version) return status;
    const installer = update.installer;
    publish({ phase: 'downloading', progress: 0 });
    let directory, launched = false;
    try {
      await cleanup;
      await fs.mkdir(cacheDirectory(), { recursive: true });
      directory = await fs.mkdtemp(path.join(cacheDirectory(), 'installer-'));
      const destination = path.join(directory, installer.filename);
      await downloadInstaller(net, installer, destination, (progress) => publish({ progress }));
      publish({ phase: 'installing', progress: 100 });
      if (!(await prepareRestart())) throw new Error('The main window did not finish preparing for restart');
      if (app.isQuitting) return status;
      await launchInstaller(destination);
      launched = true;
      app.quit();
    } catch (error) {
      console.warn('[updates]', error.message);
      publish({ phase: 'failed' });
    } finally {
      if (directory && !launched) await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
    }
    return status;
  }

  async function showUpdate() {
    if (!update || shown.has(update.version) || showing || busy() || app.isQuitting || isLocked()) return;
    const window = getWindow();
    if (!window || window.isDestroyed() || !window.isVisible() || window.isMinimized() || !window.isFocused()) return;
    const { version, url, installer } = update;
    showing = true;
    try {
      const auto = canInstall && !!installer;
      const { response } = await dialog.showMessageBox(window, {
        type: 'info',
        title: 'CONTROLLO.',
        message: translate('Aggiornamento disponibile'),
        detail: [
          `${translate('Versione installata')}: ${app.getVersion()}`,
          `${translate('Nuova versione')}: ${version}`,
          auto ? translate('CONTROLLO. scaricherà l’aggiornamento e si riavvierà al termine.') : null,
        ].filter(Boolean).join('\n'),
        buttons: [translate(auto ? 'Aggiorna ora' : 'Scarica aggiornamento'), translate('Più tardi')],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      shown.add(version);
      if (response === 0) {
        if (auto) void install(version);
        else await shell.openExternal(url);
      }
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
      const candidate = response.ok ? availableUpdate(app.getVersion(), await response.json()) : null;
      if (busy()) return status;
      update = candidate;
      const display = update ? { version: update.version, url: update.url, installable: canInstall && !!update.installer } : null;
      return publish({ checkedAt: Date.now(), result: update ? 'available' : 'current', update: display });
    } catch {
      return publish({ checkedAt: Date.now(), result: 'error' });
    }
  }

  function check() {
    if (!supported || busy() || app.isQuitting) return Promise.resolve(status);
    if (!pending) pending = fetchStatus().finally(() => { pending = null; });
    return pending;
  }

  async function checkInBackground() {
    if ((await check()).result === 'available') void showUpdate();
  }

  if (canInstall) {
    // Cleanup from the previous process only. The installer may still hold its
    // file open when it relaunches the app, in which case a later start retries.
    cleanup = fs.readdir(cacheDirectory(), { withFileTypes: true }).then((entries) => Promise.allSettled(entries
      .filter((entry) => entry.isDirectory() && /^installer-[a-zA-Z0-9]{6}$/.test(entry.name))
      .map((entry) => fs.rm(path.join(cacheDirectory(), entry.name), { recursive: true, force: true })))).catch(() => {});
    app.on('browser-window-focus', () => { if (status.result === 'available') void showUpdate(); });
    setInterval(checkInBackground, CHECK_INTERVAL).unref();
    void checkInBackground();
  }

  return { check, install, status: () => status };
}

module.exports = { availableUpdate, downloadInstaller, startUpdateChecks };
