// Feste Spielwelt: alles wird in diesen logischen Einheiten gerechnet
// und am Ende auf die echte Bildschirmgröße skaliert.
export const W = 540;
export const H = 960;
export const HZ = 610;          // Horizontlinie des Neon-Bodens

export const PLAYER_Y = 884;
export const BUNKER_Y = 756;
export const DEATH_LINE = 846; // erreicht ein Gegner diese Linie, ist das Spiel vorbei

export const COLS = 8;
export const ROWS = 5;
export const CELL_W = 52;
export const CELL_H = 46;

export const COLORS = {
  magenta: '#ff3df2',
  violet: '#a66bff',
  orange: '#ffb13d',
  cyan: '#3df5ff',
  teal: '#2bffb5',
  red: '#ff4766',
  ice: '#8fb4ff',
  ember: '#ff6b3d',
  yellow: '#fff35c',
  pink: '#ff5cc8',
  white: '#ffffff',
};

export const MODES = {
  relaxed: { id: 'relaxed', label: 'Entspannt', lives: 5, shotSpeed: 0.72, fireRate: 0.74, canContinue: true },
  arcade:  { id: 'arcade',  label: 'Arcade',    lives: 3, shotSpeed: 1,    fireRate: 1,    canContinue: false },
};

// Gegnertypen: 0 Stachler, 1 Qualle, 2 Kristall, 3 Panzer (2 Treffer), 4 Taucher (stürzt sich herab)
export const T_PANZER = 3;
export const T_DIVER = 4;
export const T_ROCK = 5;   // Gesteinsbrocken des Mondes
export const ROW_TYPES = [0, 1, 1, 2, 2];     // Grundtyp je Reihe (0 = oben)
export const POINTS = [150, 100, 50, 250, 200, 100];
export const MINION_POINTS = 50;
export const TYPE_COLORS = [COLORS.magenta, COLORS.violet, COLORS.orange, COLORS.ice, COLORS.ember, '#c9a7ff'];

// Power-ups
export const POWERUPS = {
  triple: { color: COLORS.orange, label: 'TRIPLE SHOT', duration: 12 },
  shield: { color: COLORS.teal, label: 'SHIELD', duration: 0 },
  laser:  { color: COLORS.yellow, label: 'LASER', duration: 6 },
};
export const DROP_CHANCE = { relaxed: 0.09, arcade: 0.065 };

export const EXTRA_LIFE_EVERY = 10000;
export const MAX_LIVES = 9;
export const PLAYER_FIRE_COOLDOWN = 0.28; // gleiche Feuerrate für Touch und Tastatur
export const PLAYER_SPEED = 360;
export const TOUCH_SENSITIVITY = 1.25;
export const BOSS_EVERY = 5;               // Welle 5, 10, 15: Zwischenboss; Welle 20: der Mond
