'use strict';
/**
 * Fornitori AI con chiave API: elenco modelli e risposte in streaming.
 * Tutto il traffico passa da fetch (ctx.net.fetch). Le chiavi non escono mai da qui.
 */

const API = {
  anthropic: {
    id: 'anthropic', name: 'Claude', vendor: 'Anthropic', keyUrl: 'https://console.anthropic.com/settings/keys',
    keyHint: 'sk-ant-…', fallbackModel: 'claude-opus-5-5', temperature: false,
  },
  openai: {
    id: 'openai', name: 'ChatGPT', vendor: 'OpenAI', keyUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-…', fallbackModel: 'gpt-5', temperature: true,
  },
  gemini: {
    id: 'gemini', name: 'Gemini', vendor: 'Google', keyUrl: 'https://aistudio.google.com/apikey',
    keyHint: 'AIza…', fallbackModel: 'gemini-2.5-flash', temperature: true,
  },
  xai: {
    id: 'xai', name: 'Grok', vendor: 'xAI', keyUrl: 'https://console.x.ai/',
    keyHint: 'xai-…', fallbackModel: 'grok-4', temperature: true,
  },
};

const MODEL_RE = /^[A-Za-z0-9._:\-]{1,128}$/;

class AiError extends Error {
  constructor(message, { code = 'error', detail = '', status = 0 } = {}) {
    super(message);
    this.code = code;
    this.detail = String(detail || '').slice(0, 600);
    this.status = status;
  }
}

/** testo dell'errore restituito dal fornitore (mai la chiave) */
function providerMessage(j, raw) {
  if (j && typeof j === 'object') {
    const e = Array.isArray(j) ? j[0]?.error : j.error;
    if (e && typeof e === 'object' && e.message) return String(e.message);
    if (typeof e === 'string') return e;
    if (j.message) return String(j.message);
    if (j.detail) return typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail);
  }
  return String(raw || '').replace(/\s+/g, ' ').slice(0, 300);
}

async function httpError(res, provider) {
  let raw = '';
  try { raw = await res.text(); } catch { /* ignore */ }
  let j = null;
  try { j = JSON.parse(raw); } catch { /* not json */ }
  const detail = providerMessage(j, raw);
  const s = res.status;
  const low = detail.toLowerCase();
  if (s === 401 || (s === 400 && /api[_ ]?key|x-api-key|invalid.*key|key.*invalid|incorrect api key/.test(low))) {
    return new AiError('Chiave API non valida. Controlla di averla copiata per intero.', { code: 'auth', detail, status: s });
  }
  if (s === 403) return new AiError('La chiave non ha i permessi necessari (o il servizio non è disponibile nel tuo paese).', { code: 'auth', detail, status: s });
  if (s === 402 || /credit|billing|quota|insufficient/.test(low)) return new AiError('Credito esaurito o fatturazione non attiva sul tuo account del fornitore.', { code: 'quota', detail, status: s });
  if (s === 429) return new AiError('Troppe richieste o limite di utilizzo raggiunto. Riprova tra poco.', { code: 'rate', detail, status: s });
  if (s === 404 || /model.*(not found|does not exist|not supported)|unknown model|no such model/.test(low)) return new AiError('Modello non disponibile. Scegline un altro o premi "Aggiorna".', { code: 'model', detail, status: s });
  if (s >= 500) return new AiError(`Il servizio di ${API[provider]?.vendor || provider} ha un problema temporaneo. Riprova tra poco.`, { code: 'server', detail, status: s });
  return new AiError('La richiesta è stata rifiutata dal fornitore.', { code: 'bad-request', detail, status: s });
}

function netError(err, provider) {
  if (err instanceof AiError) return err;
  if (err?.name === 'AbortError') return new AiError('Interrotto.', { code: 'aborted' });
  return new AiError(`Impossibile contattare ${API[provider]?.vendor || provider}. Controlla la connessione a Internet.`, { code: 'network', detail: err?.message || String(err) });
}

// ------------------------------------------------------------------ modelli
const isStable = (id) => !/(preview|exp|experimental|latest|\d{4}-\d{2}-\d{2}|-\d{3,}$)/i.test(id);
const verNum = (id) => {
  const m = String(id).match(/(\d+(?:[.-]\d+)?)/);
  return m ? parseFloat(m[1].replace('-', '.')) : 0;
};

function pickDefault(provider, list) {
  if (!list.length) return API[provider].fallbackModel;
  const ids = list.map((m) => m.id);
  const first = (pred) => list.find((m) => pred(m.id))?.id;
  switch (provider) {
    case 'anthropic':
      return first((id) => /opus/.test(id)) || first((id) => /sonnet/.test(id)) || ids[0];
    case 'openai':
      return first((id) => /^gpt-\d+(\.\d+)?$/.test(id)) || first((id) => /^gpt-\d/.test(id) && !/(mini|nano|pro|chat|audio|search)/.test(id)) || ids[0];
    case 'xai':
      return first((id) => /^grok-\d/.test(id) && !/(mini|image|vision|code|imagine)/.test(id)) || ids[0];
    case 'gemini': {
      const stableFlash = list.filter((m) => /^gemini-[\d.]+-flash$/.test(m.id));
      return stableFlash[0]?.id || first((id) => /flash/.test(id) && !/lite/.test(id) && isStable(id)) || first((id) => isStable(id)) || ids[0];
    }
    default: return ids[0];
  }
}

async function getJSON(fetch, url, headers, signal, provider) {
  let res;
  try { res = await fetch(url, { headers, signal }); } catch (err) { throw netError(err, provider); }
  if (!res.ok) throw await httpError(res, provider);
  try { return await res.json(); } catch (err) { throw new AiError('Risposta non valida dal fornitore.', { detail: err.message }); }
}

/** elenco dei modelli di testo, il più recente per primo → { list: [{ id, label }], def } */
async function listModels(fetch, provider, key, signal) {
  let list = [];
  if (provider === 'anthropic') {
    let after = '';
    for (let page = 0; page < 5; page++) {
      const url = `https://api.anthropic.com/v1/models?limit=1000${after ? `&after_id=${encodeURIComponent(after)}` : ''}`;
      const j = await getJSON(fetch, url, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, signal, provider);
      for (const m of j.data || []) list.push({ id: m.id, label: m.display_name || m.id, t: Date.parse(m.created_at) || 0 });
      if (!j.has_more || !j.last_id) break;
      after = j.last_id;
    }
    list.sort((a, b) => b.t - a.t);
  } else if (provider === 'openai' || provider === 'xai') {
    const base = provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.x.ai/v1';
    const j = await getJSON(fetch, `${base}/models`, { Authorization: `Bearer ${key}` }, signal, provider);
    const skip = provider === 'openai'
      ? /(audio|realtime|tts|transcribe|whisper|image|embedding|search|instruct|moderation|dall-e|davinci|babbage|codex|computer-use|deep-research|sora|-transcribe)/
      : /(image|imagine|embed|video)/;
    const keep = provider === 'openai' ? /^(gpt-|o\d|chatgpt-)/ : /^grok/;
    for (const m of j.data || []) {
      if (!m?.id || !keep.test(m.id) || skip.test(m.id)) continue;
      list.push({ id: m.id, label: m.id, t: Number(m.created) || 0 });
    }
    list.sort((a, b) => b.t - a.t || verNum(b.id) - verNum(a.id) || a.id.length - b.id.length);
  } else if (provider === 'gemini') {
    let token = '';
    for (let page = 0; page < 5; page++) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
      const j = await getJSON(fetch, url, { 'x-goog-api-key': key }, signal, provider);
      for (const m of j.models || []) {
        const id = String(m.name || '').replace(/^models\//, '');
        if (!/^gemini/.test(id) || !(m.supportedGenerationMethods || []).includes('generateContent')) continue;
        if (/(embedding|image|tts|live|native-audio|computer-use|robotics|aqa|learnlm|gemma|veo|imagen)/.test(id)) continue;
        list.push({ id, label: m.displayName || id, t: 0 });
      }
      if (!j.nextPageToken) break;
      token = j.nextPageToken;
    }
    list.sort((a, b) => verNum(b.id) - verNum(a.id) || (isStable(b.id) - isStable(a.id)) || a.id.length - b.id.length);
  }
  list = list.filter((m) => MODEL_RE.test(m.id)).slice(0, 200).map(({ id, label }) => ({ id, label: String(label).slice(0, 80) }));
  return { list, def: pickDefault(provider, list) };
}

// ------------------------------------------------------------------ streaming
/** legge un flusso SSE e chiama onEvent(eventName, dataString) */
async function readSSE(res, onEvent, onActivity) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let event = '';
  let data = [];
  const flush = () => {
    if (data.length) onEvent(event, data.join('\n'));
    event = '';
    data = [];
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    onActivity?.();
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      let line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line === '') flush();
      else if (line.startsWith(':')) continue;
      else if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    if (buf.length > 4e6) throw new AiError('Risposta troppo grande.');
  }
  buf += dec.decode();
  if (buf.trim()) for (const line of buf.split(/\r?\n/)) if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
  flush();
}

/** unisce i messaggi consecutivi dello stesso ruolo e garantisce che il primo sia dell'utente */
function normalize(messages) {
  const out = [];
  for (const m of messages) {
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const text = String(m.content || '');
    if (!text.trim()) continue;
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += `\n\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

const reasoningOpenAI = (model) => /^(o\d|gpt-5)/.test(model);
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);

/**
 * Risposta in streaming. opts: { provider, key, model, messages, system, temperature, maxTokens, signal, onText, onActivity }
 * → { text, note }
 */
async function streamChat(fetch, opts) {
  const { provider, key, model, system, signal, onText, onActivity } = opts;
  const messages = normalize(opts.messages || []);
  if (!messages.length) throw new AiError('Scrivi un messaggio.', { code: 'empty' });
  const maxTokens = Math.max(256, Math.min(64000, Number(opts.maxTokens) || 8000));
  const temp = Number.isFinite(opts.temperature) ? Math.max(0, Math.min(2, opts.temperature)) : null;
  // livello di ragionamento: '' (predefinito del modello) | 'low' | 'medium' | 'high'
  const effort = ['low', 'medium', 'high'].includes(opts.reasoning) ? opts.reasoning : '';
  const BUDGET = { low: 2048, medium: 8192, high: 24576 };
  let text = '';
  let note = '';
  const emit = (t) => { if (t) { text += t; onText(t); } };

  const post = async (url, headers, body) => {
    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
    } catch (err) { throw netError(err, provider); }
    return res;
  };
  const parse = (d) => { try { return JSON.parse(d); } catch { return null; } };

  try {
    if (provider === 'anthropic') {
      const body = { model, max_tokens: maxTokens, messages, stream: true };
      if (system) body.system = system;
      if (effort) { body.thinking = { type: 'enabled', budget_tokens: BUDGET[effort] }; body.max_tokens = Math.max(maxTokens, BUDGET[effort] + 4096); }
      const headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
      const useFallback = FALLBACK_MODELS.has(model);
      let res = await post('https://api.anthropic.com/v1/messages', useFallback ? { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' } : headers,
        useFallback ? { ...body, fallbacks: 'default' } : body);
      if (useFallback && res.status === 400) {
        const peek = await res.clone().text().catch(() => '');
        if (/fallback|anthropic-beta/i.test(peek)) res = await post('https://api.anthropic.com/v1/messages', headers, body);
      }
      if (!res.ok) throw await httpError(res, provider);
      let stop = '';
      await readSSE(res, (ev, d) => {
        const j = parse(d);
        if (!j) return;
        if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') emit(j.delta.text);
        else if (j.type === 'message_delta' && j.delta?.stop_reason) stop = j.delta.stop_reason;
        else if (j.type === 'error') throw new AiError('Il fornitore ha interrotto la risposta.', { code: 'server', detail: providerMessage(j) });
      }, onActivity);
      if (stop === 'refusal') note = text ? 'refusal-partial' : 'refusal';
      else if (stop === 'max_tokens') note = 'max-tokens';
    } else if (provider === 'openai') {
      const body = { model, input: messages, stream: true, store: false, max_output_tokens: maxTokens };
      if (system) body.instructions = system;
      if (temp !== null && !reasoningOpenAI(model)) body.temperature = temp;
      if (effort && reasoningOpenAI(model)) body.reasoning = { effort };
      const res = await post('https://api.openai.com/v1/responses', { Authorization: `Bearer ${key}` }, body);
      if (!res.ok) throw await httpError(res, provider);
      await readSSE(res, (ev, d) => {
        const j = parse(d);
        if (!j) return;
        const type = j.type || ev;
        if (type === 'response.output_text.delta') emit(j.delta);
        else if (type === 'response.refusal.delta') emit(j.delta);
        else if (type === 'response.failed') throw new AiError('Il fornitore ha interrotto la risposta.', { code: 'server', detail: providerMessage(j.response || j) });
        else if (type === 'error') throw new AiError('Il fornitore ha interrotto la risposta.', { code: 'server', detail: providerMessage(j) });
        else if (type === 'response.incomplete' && j.response?.incomplete_details?.reason === 'max_output_tokens') note = 'max-tokens';
      }, onActivity);
    } else if (provider === 'xai') {
      const body = { model, messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages], stream: true, max_tokens: maxTokens };
      if (temp !== null) body.temperature = temp;
      if (effort && /mini/i.test(model)) body.reasoning_effort = effort === 'medium' ? 'low' : effort;
      const res = await post('https://api.x.ai/v1/chat/completions', { Authorization: `Bearer ${key}` }, body);
      if (!res.ok) throw await httpError(res, provider);
      await readSSE(res, (ev, d) => {
        if (d.trim() === '[DONE]') return;
        const j = parse(d);
        if (!j) return;
        if (j.error) throw new AiError('Il fornitore ha interrotto la risposta.', { code: 'server', detail: providerMessage(j) });
        const c = j.choices?.[0];
        if (c?.delta?.content) emit(c.delta.content);
        if (c?.finish_reason === 'length') note = 'max-tokens';
      }, onActivity);
    } else if (provider === 'gemini') {
      const body = {
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: maxTokens, ...(temp !== null ? { temperature: temp } : {}), ...(effort ? { thinkingConfig: { thinkingBudget: BUDGET[effort] } } : {}) },
      };
      if (system) body.systemInstruction = { parts: [{ text: system }] };
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
      const res = await post(url, { 'x-goog-api-key': key }, body);
      if (!res.ok) throw await httpError(res, provider);
      await readSSE(res, (ev, d) => {
        const j = parse(d);
        if (!j) return;
        if (j.error) throw new AiError('Il fornitore ha interrotto la risposta.', { code: 'server', detail: providerMessage(j) });
        if (j.promptFeedback?.blockReason) throw new AiError('Il fornitore ha bloccato questa richiesta per i suoi filtri di sicurezza.', { code: 'blocked', detail: j.promptFeedback.blockReason });
        const c = j.candidates?.[0];
        for (const p of c?.content?.parts || []) if (p.text && !p.thought) emit(p.text);
        if (c?.finishReason === 'MAX_TOKENS') note = 'max-tokens';
        else if (c?.finishReason === 'SAFETY' || c?.finishReason === 'PROHIBITED_CONTENT') note = text ? 'refusal-partial' : 'refusal';
      }, onActivity);
    } else {
      throw new AiError('Fornitore sconosciuto.');
    }
  } catch (err) {
    throw netError(err, provider);
  }
  if (!text.trim() && note === 'refusal') throw new AiError("L'AI ha rifiutato di rispondere a questa richiesta.", { code: 'refusal' });
  if (!text.trim()) throw new AiError("L'AI non ha restituito alcun testo. Riprova o scegli un altro modello.", { code: 'empty-answer' });
  return { text, note };
}

module.exports = { API, MODEL_RE, AiError, listModels, streamChat, pickDefault, readSSE, normalize };
