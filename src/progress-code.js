// Progress codes carry a player's best results between copies of the game,
// including forks on other sites, which can't read this site's storage. A code
// is plain text, so it survives being pasted into a message or a URL:
//
//   TRUNDLERS1:b1=100,b2=85:3fa2
//
// Each entry is a level id and the most trundlers saved there, and the last
// field is a checksum that catches a code cut short when copied. Level ids are
// the contract: a fork keeps the ids of the levels it inherits and gives new
// levels new ids, and codes then move between the two in either direction.

const PREFIX = 'TRUNDLERS1';
const ID = /^[a-z0-9_-]{1,24}$/;

function checksum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  }
  return ((h ^ (h >>> 16)) & 0xffff).toString(16).padStart(4, '0');
}

export function encodeProgress(progress) {
  const body = Object.entries(progress.best)
    .filter(([id, best]) => ID.test(id) && Number.isInteger(best) && best >= 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, best]) => `${id}=${best}`)
    .join(',');
  return `${PREFIX}:${body}:${checksum(body)}`;
}

// Finds a code anywhere in `text`, so a whole pasted message or link works too.
// Returns the best results it holds, or null if there is no intact code.
export function decodeProgress(text) {
  const m = new RegExp(`${PREFIX}:([a-z0-9_=,-]*):([0-9a-f]{4})`, 'i').exec(String(text));
  if (m == null || checksum(m[1]) !== m[2]) {
    return null;
  }
  const best = {};
  for (const entry of m[1] === '' ? [] : m[1].split(',')) {
    const [id, value] = entry.split('=');
    const n = Number(value);
    if (!ID.test(id ?? '') || !/^\d{1,4}$/.test(value ?? '')) {
      return null;
    }
    best[id] = n;
  }
  return best;
}

// Keeps the better result for every level. Returns how many levels improved.
export function mergeProgress(progress, best) {
  let improved = 0;
  for (const [id, value] of Object.entries(best)) {
    if (value > (progress.best[id] ?? -1)) {
      progress.best[id] = value;
      improved++;
    }
  }
  return improved;
}
