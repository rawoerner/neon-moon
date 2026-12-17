// Bestenliste. Alles läuft über `scoreStore`, damit Etappe 4 hier nur
// einen Online-Speicher mit derselben Schnittstelle einsetzen muss.
// Alle Methoden sind async, auch wenn der lokale Speicher sofort antwortet.

const KEY = 'neonmoon.scores.v1';
const NAME_KEY = 'neonmoon.lastName';
export const MAX_ENTRIES = 10;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* privater Modus o. ä. */ }
}

function clean(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(e => e && typeof e.name === 'string' && Number.isFinite(e.score))
    .slice(0, MAX_ENTRIES);
}

const localScoreStore = {
  async top(mode) {
    return clean(load()[mode]);
  },
  async qualifies(mode, score) {
    if (score <= 0) return false;
    const list = await this.top(mode);
    return list.length < MAX_ENTRIES || score > list[list.length - 1].score;
  },
  async submit(mode, { name, score, wave, loop = 1, won = false }) {
    const data = load();
    const list = clean(data[mode]);
    const entry = { name, score, wave, loop, won, date: Date.now() };
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    data[mode] = list.slice(0, MAX_ENTRIES);
    save(data);
    return { list: data[mode], rank: data[mode].indexOf(entry) };
  },
  lastName() {
    try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
  },
  rememberName(name) {
    try { localStorage.setItem(NAME_KEY, name); } catch { /* egal */ }
  },
};

export const scoreStore = localScoreStore;
