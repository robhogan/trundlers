import {hash2, noise2} from './rng.js';

// Procedural terrain textures. Each material colours a pixel from its world
// position alone, so terrain looks the same however a level is assembled.
// A material may also give exposed top surfaces their own layer (grass, snow).

export function hex(s) {
  const n = parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function scale(c, f) {
  return [c[0] * f, c[1] * f, c[2] * f];
}

export function pack(c) {
  const r = Math.max(0, Math.min(255, Math.round(c[0])));
  const g = Math.max(0, Math.min(255, Math.round(c[1])));
  const b = Math.max(0, Math.min(255, Math.round(c[2])));
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function unpack(v) {
  return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255];
}

function pick(list, t) {
  return list[Math.min(list.length - 1, Math.floor(t * list.length))];
}

const C = {
  earthDark: hex('#4e2e1b'),
  earthLight: hex('#8c5832'),
  pebble: hex('#a89a8a'),
  grassDark: hex('#2f7d32'),
  grassLight: hex('#7ccf4a'),
  rockDark: hex('#4a5163'),
  rockLight: hex('#8d96aa'),
  moss: hex('#5f8a3c'),
  crystalDeep: hex('#3b1f73'),
  crystalMid: hex('#7a45c9'),
  crystalBright: hex('#5ee0e6'),
  mortar: hex('#2c211e'),
  brickA: hex('#8e3b2c'),
  brickB: hex('#b8603f'),
  iceDeep: hex('#3f86b8'),
  iceLight: hex('#bfeaff'),
  snow: hex('#f4fbff'),
  snowShade: hex('#c6dcef'),
  woodDark: hex('#5a3517'),
  woodLight: hex('#a0662e'),
  basaltDark: hex('#1f1a1f'),
  basaltLight: hex('#4a3d45'),
  ember: hex('#ff8a1e'),
  emberHot: hex('#ffd34a'),
  ash: hex('#77707a'),
  steelDark: hex('#4b5566'),
  steelMid: hex('#8792a3'),
  steelLight: hex('#c9d2df'),
  sandA: hex('#d8b26a'),
  sandB: hex('#b98745'),
  sandC: hex('#e6c98d'),
  sandD: hex('#a4703a'),
  shroomCap: hex('#c0395a'),
  shroomSpot: hex('#ffe9ef'),
  stem: hex('#e8d9c0'),
  stemShade: hex('#bfae94'),
  gold: hex('#f2c14e'),
  goldDark: hex('#a8741c'),
};

const FLOWERS = [hex('#ff7eb6'), hex('#ffe066'), hex('#ffffff'), hex('#9ad0ff')];

export const MATERIALS = {
  earth: {
    color(x, y) {
      const n = noise2(x / 9, y / 7, 11) * 0.65 + noise2(x / 3, y / 3, 12) * 0.35;
      let c = mix(C.earthDark, C.earthLight, n);
      const h = hash2(x, y, 13);
      if (h < 0.025) {
        c = mix(c, C.pebble, 0.75);
      } else if (h > 0.985) {
        c = scale(c, 0.7);
      }
      return c;
    },
    top: {
      depth: x => 3 + Math.floor(hash2(x, 0, 14) * 2.2),
      color(x, y, d) {
        if (d === 0 && hash2(x, y, 15) < 0.07) {
          return pick(FLOWERS, hash2(x, y, 16));
        }
        const n = noise2(x / 4, y / 2, 17);
        return mix(C.grassDark, C.grassLight, Math.max(0, n - d * 0.18));
      },
    },
  },

  rock: {
    color(x, y) {
      const n = noise2(x / 14, y / 10, 21) * 0.7 + noise2(x / 4, y / 4, 22) * 0.3;
      let c = mix(C.rockDark, C.rockLight, n);
      const v = noise2(x / 7, y / 7, 23);
      if (Math.abs(v - 0.5) < 0.035) {
        c = scale(c, 0.62);
      } else if (Math.abs(v - 0.5) < 0.06) {
        c = scale(c, 1.12);
      }
      return c;
    },
    top: {
      depth: x => 1 + Math.floor(hash2(x, 0, 24) * 2.5),
      color(x, y, d) {
        return mix(C.moss, C.rockLight, 0.15 + d * 0.25 + hash2(x, y, 25) * 0.15);
      },
    },
  },

  crystal: {
    color(x, y) {
      const f = (x + y * 0.55) / 9 + noise2(x / 12, y / 12, 31) * 2.2;
      const t = f - Math.floor(f);
      const tri = t < 0.5 ? t * 2 : 2 - t * 2;
      let c = mix(C.crystalDeep, C.crystalMid, tri);
      if (tri > 0.82) {
        c = mix(c, C.crystalBright, (tri - 0.82) * 4);
      }
      if (hash2(x, y, 32) < 0.012) {
        c = [255, 255, 255];
      }
      return c;
    },
  },

  brick: {
    color(x, y) {
      const row = Math.floor(y / 5);
      const off = (row & 1) * 5;
      const col = Math.floor((x + off) / 10);
      if (y % 5 === 0 || (x + off) % 10 === 0) {
        return mix(C.mortar, C.brickA, hash2(x, y, 41) * 0.25);
      }
      const c = mix(C.brickA, C.brickB, hash2(col, row, 42));
      return scale(c, 0.88 + noise2(x / 2, y / 2, 43) * 0.22);
    },
    top: {
      depth: x => (hash2(x, 0, 44) < 0.55 ? 1 : 0),
      color(x, y) {
        return mix(C.moss, C.grassLight, hash2(x, y, 45) * 0.5);
      },
    },
  },

  sand: {
    color(x, y) {
      const t = (y + noise2(x / 26, y / 26, 51) * 9) / 4.5;
      const band = Math.floor(t);
      const base = pick([C.sandA, C.sandB, C.sandC, C.sandA, C.sandD], hash2(band, 0, 52));
      return scale(base, 0.9 + hash2(x, y, 53) * 0.16);
    },
    top: {
      depth: () => 2,
      color(x, y, d) {
        return mix(C.sandC, [255, 240, 200], d === 0 ? 0.4 : 0.1);
      },
    },
  },

  ice: {
    color(x, y) {
      const n = noise2(x / 11, y / 9, 61);
      let c = mix(C.iceDeep, C.iceLight, n);
      const s = (x - y * 1.3 + noise2(x / 6, y / 6, 62) * 6) % 17;
      if (s > -1 && s < 1.2) {
        c = mix(c, [255, 255, 255], 0.55);
      }
      return c;
    },
    top: {
      depth: x => 3 + Math.floor(hash2(x, 0, 63) * 2.5),
      color(x, y, d) {
        return mix(C.snow, C.snowShade, d * 0.22 + hash2(x, y, 64) * 0.12);
      },
    },
  },

  wood: {
    color(x, y) {
      const seam = y % 6 === 0;
      const grain = Math.sin(x / 3.5 + noise2(x / 9, y / 3, 71) * 5 + (y / 6 | 0) * 2.1);
      let c = mix(C.woodDark, C.woodLight, 0.45 + grain * 0.3);
      if (seam) {
        c = scale(C.woodDark, 0.7);
      } else if (hash2(Math.floor(x / 24), Math.floor(y / 6), 72) < 0.15 && x % 24 === 2 && y % 6 === 3) {
        c = scale(C.woodDark, 0.5);
      }
      return c;
    },
  },

  basalt: {
    color(x, y) {
      const n = noise2(x / 10, y / 8, 81);
      let c = mix(C.basaltDark, C.basaltLight, n);
      const v = noise2(x / 9, y / 9, 82);
      const dv = Math.abs(v - 0.5);
      if (dv < 0.018) {
        c = C.emberHot;
      } else if (dv < 0.04) {
        c = mix(C.ember, c, (dv - 0.018) / 0.022);
      }
      return c;
    },
    top: {
      depth: x => 1 + Math.floor(hash2(x, 0, 83) * 2),
      color(x, y, d) {
        return mix(C.ash, C.basaltLight, d * 0.4 + hash2(x, y, 84) * 0.2);
      },
    },
  },

  shroom: {
    color(x, y) {
      const n = noise2(x / 6, y / 6, 91);
      if (n > 0.72) {
        return mix(C.shroomSpot, C.shroomCap, (n - 0.72) * 1.5);
      }
      return scale(C.shroomCap, 0.8 + noise2(x / 3, y / 3, 92) * 0.3);
    },
  },

  stem: {
    color(x, y) {
      const g = Math.sin(x / 1.7 + noise2(x / 4, y / 12, 95) * 3);
      return mix(C.stemShade, C.stem, 0.5 + g * 0.4);
    },
  },

  gold: {
    color(x, y) {
      const n = noise2(x / 5, y / 5, 101);
      let c = mix(C.goldDark, C.gold, n);
      if (hash2(x, y, 102) < 0.02) {
        c = [255, 250, 220];
      }
      return c;
    },
  },

  steel: {
    steel: true,
    color(x, y) {
      const tx = x & 7;
      const ty = y & 7;
      if (tx === 0 || ty === 0) {
        return C.steelLight;
      }
      if (tx === 7 || ty === 7) {
        return C.steelDark;
      }
      if (tx === 2 && ty === 2) {
        return C.steelLight;
      }
      if (tx === 3 && ty === 3) {
        return C.steelDark;
      }
      return scale(C.steelMid, 0.94 + noise2(x / 3, y / 3, 111) * 0.12);
    },
  },
};

export const THEMES = {
  meadow: {
    sky: ['#070b1d', '#16203f', '#22305a'],
    stars: true,
    brick: hex('#e6b25c'),
    water: {deep: '#1d4f8f', surface: '#5aa8e8', foam: '#d8f0ff'},
    music: 0,
  },
  cavern: {
    sky: ['#05030c', '#120a24', '#1d0f33'],
    motes: '#7a5cc9',
    brick: hex('#9fe7e9'),
    water: {deep: '#103a52', surface: '#2f8fb0', foam: '#bdefff'},
    music: 1,
  },
  ruins: {
    sky: ['#0c0610', '#2a1020', '#4a1c26'],
    stars: true,
    brick: hex('#f0d08a'),
    water: {deep: '#24405e', surface: '#5c8cb8', foam: '#d8e8ff'},
    music: 2,
  },
  frost: {
    sky: ['#04101a', '#0b2a3d', '#164a5e'],
    snow: true,
    brick: hex('#ffd7a8'),
    water: {deep: '#0f4a6b', surface: '#6cc6ea', foam: '#ffffff'},
    music: 3,
  },
  ember: {
    sky: ['#0a0303', '#250808', '#3d0d06'],
    embers: true,
    brick: hex('#d9d2c6'),
    water: {deep: '#8f1d05', surface: '#ff6a1a', foam: '#ffd34a'},
    lava: true,
    music: 4,
  },
};
