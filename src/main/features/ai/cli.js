'use strict';
/**
 * Abbonamenti (Claude Pro/Max, ChatGPT Plus/Pro, Gemini): non danno accesso alle API, quindi si usano
 * i programmi ufficiali a riga di comando dell'utente, se installati e con accesso effettuato.
 *
 * Sicurezza: il testo dell'utente passa SOLO dallo standard input, mai dalla riga di comando.
 * Gli argomenti sono fissi (o presi da un elenco chiuso). Gli shim .cmd di npm vengono risolti in
 * node + script; in alternativa si usa cmd.exe /d /s /c con argomenti fissi.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFile } = require('child_process');

const CLIS = {
  'claude-cli': {
    id: 'claude-cli', bin: 'claude', name: 'Claude Code', vendor: 'Anthropic', plan: 'Claude Pro / Max',
    install: 'npm install -g @anthropic-ai/claude-code', docs: 'https://docs.claude.com/en/docs/claude-code/setup',
    loginArgs: [], authFiles: ['.claude/.credentials.json', '.claude.json'],
    models: [['', 'Predefinito'], ['sonnet', 'Sonnet'], ['opus', 'Opus'], ['haiku', 'Haiku']],
    // ragionamento: budget di pensiero tramite variabile d'ambiente
    effortEnv: (e) => ({ MAX_THINKING_TOKENS: String({ low: 4000, medium: 12000, high: 31999 }[e]) }),
    args: (model, compat) => ['-p', '--output-format', 'stream-json', '--verbose', ...(compat ? [] : ['--include-partial-messages']), ...(model ? ['--model', model] : [])],
    format: 'claude',
  },
  'codex-cli': {
    id: 'codex-cli', bin: 'codex', name: 'Codex', vendor: 'OpenAI', plan: 'ChatGPT Plus / Pro',
    install: 'npm install -g @openai/codex', docs: 'https://developers.openai.com/codex/cli',
    loginArgs: ['login'], statusArgs: ['login', 'status'], authFiles: ['.codex/auth.json'],
    browserLogin: true, // "codex login" apre il browser per l'accesso con l'account ChatGPT
    models: [['', 'Predefinito'], ['gpt-5', 'GPT-5'], ['gpt-5-codex', 'GPT-5 Codex']],
    args: (model, compat, effort) => ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'read-only', '--color', 'never', ...(compat ? [] : ['--ephemeral']), ...(model ? ['-m', model] : []), ...(effort ? ['-c', `model_reasoning_effort=${effort}`] : []), '-'],
    format: 'codex',
  },
  'gemini-cli': {
    id: 'gemini-cli', bin: 'gemini', name: 'Gemini CLI', vendor: 'Google', plan: 'Google AI Pro / Gemini',
    install: 'npm install -g @google/gemini-cli', docs: 'https://github.com/google-gemini/gemini-cli',
    loginArgs: [], authFiles: ['.gemini/oauth_creds.json', '.gemini/google_accounts.json'],
    models: [['', 'Predefinito'], ['gemini-2.5-pro', 'Gemini 2.5 Pro'], ['gemini-2.5-flash', 'Gemini 2.5 Flash']],
    args: (model) => [...(model ? ['-m', model] : [])],
    format: 'text',
  },
};

const SAFE_ARG = /^[A-Za-z0-9._:=\-]+$/;
const SAFE_PATH = /^[^"%^&|<>!\r\n]+$/;
const stripAnsi = (s) => String(s).replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

function whereExe(name, env) {
  return new Promise((resolve) => {
    execFile('where.exe', [name], { windowsHide: true, timeout: 5000, env }, (err, stdout) => {
      if (err) return resolve([]);
      resolve(String(stdout).split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
    });
  });
}

const exists = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

/** cerca il programma: PATH, poi le cartelle tipiche di npm e degli installer */
async function locate(bin) {
  const home = os.homedir();
  const appdata = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const found = (await whereExe(bin)).filter((p) => /\.(cmd|exe|bat)$/i.test(p));
  const extra = [
    path.join(appdata, 'npm', `${bin}.cmd`),
    path.join(home, '.local', 'bin', `${bin}.exe`),
    path.join(home, `.${bin}`, 'local', `${bin}.cmd`),
    path.join(local, 'Programs', bin, `${bin}.exe`),
    path.join(home, 'scoop', 'shims', `${bin}.exe`),
    path.join(local, 'pnpm', `${bin}.cmd`),
    path.join(local, 'Volta', 'bin', `${bin}.exe`),
  ];
  for (const p of [...found, ...extra]) if (exists(p)) return p;
  return null;
}

let nodePath;
async function findNode() {
  if (nodePath !== undefined) return nodePath;
  const list = (await whereExe('node')).filter((p) => /\.exe$/i.test(p));
  nodePath = list[0] || null;
  return nodePath;
}

/** come avviare il programma senza passare dalla shell quando possibile → { cmd, args, env, viaShell } */
async function launchSpec(binPath, args) {
  for (const a of args) if (!SAFE_ARG.test(a)) throw new Error(`argomento non consentito: ${a}`);
  const env = { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' };
  delete env.ELECTRON_RUN_AS_NODE;
  if (/\.exe$/i.test(binPath)) return { cmd: binPath, args, env };
  if (/\.cmd$/i.test(binPath)) {
    // shim npm: "%dp0%\node_modules\pkg\bin\x.js" %*
    let src = '';
    try { src = fs.readFileSync(binPath, 'utf8'); } catch { /* ignore */ }
    const m = src.match(/"%~?dp0%?\\?([^"%]+?\.(?:js|cjs|mjs))"/i);
    if (m) {
      const dir = path.dirname(binPath);
      const script = path.join(dir, m[1]);
      if (exists(script)) {
        const localNode = path.join(dir, 'node.exe');
        const node = exists(localNode) ? localNode : await findNode();
        if (node) return { cmd: node, args: [script, ...args], env };
        // nessun Node installato: usa il Node incluso in Electron
        return { cmd: process.execPath, args: [script, ...args], env: { ...env, ELECTRON_RUN_AS_NODE: '1' } };
      }
    }
  }
  if (!SAFE_PATH.test(binPath)) throw new Error('percorso del programma non valido');
  const line = `"${binPath}" ${args.join(' ')}`.trim();
  return { cmd: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], env, viaShell: true, verbatim: true };
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    execFile('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true }, () => {});
  } catch { try { child.kill(); } catch { /* ignore */ } }
}

let workDir = null;
function cleanDir() {
  if (workDir) return workDir;
  workDir = path.join(os.tmpdir(), 'controllo-ai-cli');
  try { fs.mkdirSync(workDir, { recursive: true }); } catch { workDir = os.tmpdir(); }
  return workDir;
}

/** esegue il programma con dei parametri fissi e il testo su stdin */
function runProcess(spec, input, { onStdout, onActivity, signal, idleMs = 120000, totalMs = 600000 }) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(spec.cmd, spec.args, {
        cwd: cleanDir(), env: spec.env, windowsHide: true, windowsVerbatimArguments: !!spec.verbatim, stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) { reject(err); return; }
    let stderr = '';
    let settled = false;
    let timedOut = '';
    const done = (fn, v) => { if (settled) return; settled = true; clearTimeout(idle); clearTimeout(total); signal?.removeEventListener('abort', onAbort); fn(v); };
    const onAbort = () => { killTree(child); const e = new Error('aborted'); e.name = 'AbortError'; done(reject, e); };
    let idle = setTimeout(() => { timedOut = 'idle'; killTree(child); }, idleMs);
    const total = setTimeout(() => { timedOut = 'total'; killTree(child); }, totalMs);
    const bump = () => { clearTimeout(idle); idle = setTimeout(() => { timedOut = 'idle'; killTree(child); }, idleMs); onActivity?.(); };
    if (signal) { if (signal.aborted) { onAbort(); return; } signal.addEventListener('abort', onAbort); }
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (d) => { bump(); try { onStdout(d); } catch (err) { killTree(child); done(reject, err); } });
    child.stderr.on('data', (d) => { bump(); if (stderr.length < 20000) stderr += d; });
    child.on('error', (err) => done(reject, err));
    child.on('close', (code) => done(resolve, { code, stderr: stripAnsi(stderr), timedOut }));
    child.stdin.on('error', () => {});
    child.stdin.end(input, 'utf8');
  });
}

/** trasforma una conversazione in un unico testo per i programmi a riga di comando */
function flatten(messages, system, lang) {
  const en = lang === 'en';
  const msgs = messages.filter((m) => String(m.content || '').trim());
  const parts = [];
  if (system) parts.push(`${en ? 'Instructions' : 'Istruzioni'}:\n${system}`);
  if (msgs.length === 1) parts.push(msgs[0].content);
  else {
    parts.push(en ? 'Conversation so far:' : 'Conversazione finora:');
    for (const m of msgs.slice(0, -1)) parts.push(`${m.role === 'assistant' ? (en ? 'Assistant' : 'Assistente') : (en ? 'User' : 'Utente')}: ${m.content}`);
    parts.push(`${en ? 'Answer the last message from the user' : "Rispondi all'ultimo messaggio dell'utente"}:\n${msgs[msgs.length - 1].content}`);
  }
  return parts.join('\n\n');
}

const LOGIN_RE = /(not logged in|log ?in required|please (log|sign) ?in|\/login|run .*login|unauthori[sz]ed|authenticat|credential|sign[- ]?in|auth method|oauth|invalid api key|api key|401)/i;

/**
 * Esegue una richiesta con il programma. opts: { id, model, messages, system, lang, signal, onText, onActivity }
 * → { text }
 */
async function runCli(def, binPath, opts, compat = false) {
  const { AiError } = require('./providers');
  const model = opts.model && SAFE_ARG.test(opts.model) ? opts.model : '';
  const effort = ['low', 'medium', 'high'].includes(opts.reasoning) ? opts.reasoning : '';
  const spec = await launchSpec(binPath, def.args(model, compat, effort));
  if (effort && def.effortEnv) Object.assign(spec.env, def.effortEnv(effort));
  const input = flatten(opts.messages || [], opts.system || '', opts.lang);
  let text = '';
  let buf = '';
  let gotPartial = false;
  let errMsg = '';
  let resultText = '';
  const emit = (t) => { if (t) { text += t; opts.onText(t); } };
  const handleLine = (line) => {
    const s = line.trim();
    if (!s) return;
    let j;
    try { j = JSON.parse(s); } catch { return; }
    if (def.format === 'claude') {
      if (j.type === 'stream_event' && j.event?.type === 'content_block_delta' && j.event.delta?.type === 'text_delta') { gotPartial = true; emit(j.event.delta.text); }
      else if (j.type === 'assistant' && !gotPartial) {
        for (const b of j.message?.content || []) if (b.type === 'text') emit((text ? '\n\n' : '') + b.text);
      } else if (j.type === 'result') {
        if (j.is_error || (j.subtype && j.subtype !== 'success')) errMsg = String(j.result || j.error || j.subtype || 'error');
        else resultText = String(j.result || '');
      }
    } else if (def.format === 'codex') {
      if (j.type === 'item.completed' && j.item && /agent_message|assistant_message/.test(j.item.type || '')) emit((text ? '\n\n' : '') + (j.item.text || ''));
      else if (j.type === 'turn.failed') errMsg = String(j.error?.message || 'turn failed');
      else if (j.type === 'error') errMsg = String(j.message || 'error');
      else if (j.msg?.type === 'agent_message') emit((text ? '\n\n' : '') + (j.msg.message || ''));
      else if (j.msg?.type === 'error') errMsg = String(j.msg.message || 'error');
    }
  };
  let res;
  try {
    res = await runProcess(spec, input, {
      signal: opts.signal,
      onActivity: opts.onActivity,
      onStdout: (d) => {
        if (def.format === 'text') { emit(stripAnsi(d)); return; }
        buf += d;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) { handleLine(buf.slice(0, i)); buf = buf.slice(i + 1); }
        if (buf.length > 4e6) buf = '';
      },
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw new AiError('Interrotto.', { code: 'aborted' });
    throw new AiError(`Impossibile avviare ${def.name}.`, { code: 'cli-start', detail: err?.message });
  }
  if (buf) handleLine(buf);
  if (!text && resultText) emit(resultText);
  const tail = (res.stderr || '').trim().split(/\r?\n/).slice(-6).join('\n');
  if (res.timedOut) throw new AiError(`${def.name} non ha risposto entro il tempo limite.`, { code: 'timeout', detail: tail });
  // opzione non riconosciuta da una versione vecchia del programma: riprova senza le opzioni più recenti
  if (!compat && !text && /unknown (option|argument)|unexpected argument|unrecognized/i.test(`${res.stderr}\n${errMsg}`)) return runCli(def, binPath, opts, true);
  if (!text.trim()) {
    const all = `${errMsg}\n${res.stderr}`;
    if (LOGIN_RE.test(all)) throw new AiError(`Non hai ancora effettuato l'accesso a ${def.name}.`, { code: 'cli-login', detail: (errMsg || tail).slice(0, 500) });
    if (/usage limit|rate limit|quota|limit reached|too many requests/i.test(all)) throw new AiError("Hai raggiunto il limite di utilizzo del tuo abbonamento. Riprova più tardi.", { code: 'rate', detail: (errMsg || tail).slice(0, 500) });
    throw new AiError(`${def.name} non ha restituito una risposta.`, { code: 'cli-failed', detail: (errMsg || tail || `exit ${res.code}`).slice(0, 500) });
  }
  return { text };
}

/** indizio (non certezza) di accesso effettuato, senza leggere il contenuto dei file */
function authHint(def) {
  const home = os.homedir();
  return def.authFiles.some((f) => exists(path.join(home, f)));
}

/** stato dell'accesso con il comando ufficiale, se esiste (es. "codex login status") */
async function loginStatus(def, binPath) {
  if (!def.statusArgs) return null;
  try {
    const spec = await launchSpec(binPath, def.statusArgs);
    let out = '';
    const res = await runProcess(spec, '', { onStdout: (d) => { out += d; }, idleMs: 15000, totalMs: 20000 });
    if (res.timedOut) return null;
    return res.code === 0 && !/not logged in/i.test(out);
  } catch { return null; }
}

/** apre una finestra del terminale con il programma, per accedere */
async function openLogin(def, binPath) {
  if (!SAFE_PATH.test(binPath)) throw new Error('percorso non valido');
  for (const a of def.loginArgs) if (!SAFE_ARG.test(a)) throw new Error('argomento non valido');
  const comspec = process.env.ComSpec || 'cmd.exe';
  const inner = `""${binPath}"${def.loginArgs.length ? ` ${def.loginArgs.join(' ')}` : ''}"`;
  const child = spawn(comspec, ['/d', '/c', `start "${def.name}" "${comspec}" /k ${inner}`], {
    cwd: os.homedir(), detached: true, stdio: 'ignore', windowsVerbatimArguments: true, windowsHide: false,
  });
  child.unref();
}

/** accesso tramite browser senza terminale: il programma apre il browser e attende la conferma */
async function browserLogin(def, binPath) {
  const spec = await launchSpec(binPath, def.loginArgs);
  const res = await runProcess(spec, '', { onStdout: () => {}, idleMs: 300000, totalMs: 600000 });
  return res.code === 0 && !res.timedOut;
}

module.exports = { CLIS, locate, runCli, authHint, loginStatus, openLogin, browserLogin, flatten, launchSpec, runProcess, SAFE_ARG };
