'use strict';
/** Stato del sistema per il widget "Sistema": CPU, memoria, batteria, rete, tempo di attività. */
const os = require('os');

function createSystem(ctx) {
  let prev = null; // ultimo campione dei tempi delle CPU

  function cpuSample() {
    let idle = 0;
    let total = 0;
    for (const c of os.cpus()) {
      const t = c.times;
      idle += t.idle;
      total += t.user + t.nice + t.sys + t.idle + t.irq;
    }
    return { idle, total };
  }

  function cpuPercent() {
    const cur = cpuSample();
    let pct = null;
    if (prev && cur.total > prev.total) pct = Math.round(100 * (1 - (cur.idle - prev.idle) / (cur.total - prev.total)));
    prev = cur;
    return pct == null ? null : Math.max(0, Math.min(100, pct));
  }

  function appMemory() {
    try {
      // workingSetSize è in KB
      return ctx.app.getAppMetrics().reduce((sum, m) => sum + (m.memory?.workingSetSize || 0), 0) * 1024;
    } catch { return null; }
  }

  function read() {
    const cpus = os.cpus();
    let online = true;
    try { online = ctx.net.isOnline(); } catch { /* ignore */ }
    let onBattery = false;
    try { onBattery = ctx.powerMonitor.isOnBatteryPower(); } catch { /* ignore */ }
    return {
      cpu: cpuPercent(),
      cores: cpus.length,
      cpuModel: String(cpus[0]?.model || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      memTotal: os.totalmem(),
      memFree: os.freemem(),
      appMem: appMemory(),
      onBattery,
      online,
      uptime: Math.round(os.uptime()),
      appUptime: Math.round(process.uptime()),
    };
  }

  // primo campione: così la prima lettura reale ha già un valore della CPU
  return { read, prime: () => { prev = cpuSample(); } };
}

module.exports = { createSystem };
