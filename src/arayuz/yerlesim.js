// MAD68 HE fiziksel yerleşimi (5 x 15 matris, 68 tuş) ve tuş kodları.

const k = (s, c, g, etiket, ust = '') => ({ s, c, g, etiket, ust });

export const SATIRLAR = [
  [k(0, 0, 1, 'Esc'), k(0, 1, 1, '1', '!'), k(0, 2, 1, '2', '@'), k(0, 3, 1, '3', '#'), k(0, 4, 1, '4', '$'), k(0, 5, 1, '5', '%'),
    k(0, 6, 1, '6', '^'), k(0, 7, 1, '7', '&'), k(0, 8, 1, '8', '*'), k(0, 9, 1, '9', '('), k(0, 10, 1, '0', ')'), k(0, 11, 1, '-', '_'),
    k(0, 12, 1, '=', '+'), k(0, 13, 2, 'Backspace'), k(0, 14, 1, 'Ins')],
  [k(1, 0, 1.5, 'Tab'), k(1, 1, 1, 'Q'), k(1, 2, 1, 'W'), k(1, 3, 1, 'E'), k(1, 4, 1, 'R'), k(1, 5, 1, 'T'), k(1, 6, 1, 'Y'),
    k(1, 7, 1, 'U'), k(1, 8, 1, 'I'), k(1, 9, 1, 'O'), k(1, 10, 1, 'P'), k(1, 11, 1, '[', '{'), k(1, 12, 1, ']', '}'),
    k(1, 13, 1.5, '\\', '|'), k(1, 14, 1, 'Del')],
  [k(2, 0, 1.75, 'Caps'), k(2, 1, 1, 'A'), k(2, 2, 1, 'S'), k(2, 3, 1, 'D'), k(2, 4, 1, 'F'), k(2, 5, 1, 'G'), k(2, 6, 1, 'H'),
    k(2, 7, 1, 'J'), k(2, 8, 1, 'K'), k(2, 9, 1, 'L'), k(2, 10, 1, ';', ':'), k(2, 11, 1, "'", '"'), k(2, 13, 2.25, 'Enter'),
    k(2, 14, 1, 'PgUp')],
  [k(3, 0, 2.25, 'Shift'), k(3, 2, 1, 'Z'), k(3, 3, 1, 'X'), k(3, 4, 1, 'C'), k(3, 5, 1, 'V'), k(3, 6, 1, 'B'), k(3, 7, 1, 'N'),
    k(3, 8, 1, 'M'), k(3, 9, 1, ',', '<'), k(3, 10, 1, '.', '>'), k(3, 11, 1, '/', '?'), k(3, 12, 1.75, 'Shift'), k(3, 13, 1, '↑'),
    k(3, 14, 1, 'PgDn')],
  [k(4, 0, 1.25, 'Ctrl'), k(4, 1, 1.25, 'Win'), k(4, 2, 1.25, 'Alt'), k(4, 6, 6.25, ''), k(4, 9, 1, 'Alt'), k(4, 10, 1, 'Fn'),
    k(4, 11, 1, 'Ctrl'), k(4, 12, 1, '←'), k(4, 13, 1, '↓'), k(4, 14, 1, '→')],
];

export const SUTUN = 15;
export const TOPLAM = 75;
export const indeks = (s, c) => s * SUTUN + c;

// Her tuşa x/y (tuş birimi) yerleştir.
export const TUSLAR = [];
SATIRLAR.forEach((satir, y) => {
  let x = 0;
  for (const t of satir) {
    TUSLAR.push({ ...t, i: indeks(t.s, t.c), x, y, cx: x + t.g / 2, cy: y + 0.5 });
    x += t.g;
  }
});
export const GENISLIK = 16;
export const YUKSEKLIK = 5;
export const DOLU = new Set(TUSLAR.map((t) => t.i));
export const tusAdi = (i) => {
  const t = TUSLAR.find((x) => x.i === i);
  if (!t) return '—';
  return t.s === 4 && t.c === 6 ? 'Boşluk' : t.etiket;
};

// Hazır tuş grupları
const harfler = 'QWERTYUIOPASDFGHJKLZXCVBNM';
export const GRUPLAR = {
  'Tümü': [...DOLU],
  'WASD': ['W', 'A', 'S', 'D'].map((h) => TUSLAR.find((t) => t.etiket === h).i),
  'Harfler': TUSLAR.filter((t) => harfler.includes(t.etiket) && t.etiket.length === 1).map((t) => t.i),
  'Sayılar': TUSLAR.filter((t) => t.s === 0 && /^[0-9]$/.test(t.etiket)).map((t) => t.i),
  'Oklar': TUSLAR.filter((t) => '↑←↓→'.includes(t.etiket) && t.etiket).map((t) => t.i),
};

// --- HID tuş kodları (makro editörü ve atamalar için) -----------------------
const KODLAR = [];
const ekle = (kod, ad, grup) => KODLAR.push({ kod, ad, grup });
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((h, n) => ekle(0x04 + n, h, 'Harfler'));
'1234567890'.split('').forEach((h, n) => ekle(0x1e + n, h, 'Rakamlar'));
[[0x28, 'Enter'], [0x29, 'Esc'], [0x2a, 'Backspace'], [0x2b, 'Tab'], [0x2c, 'Boşluk'], [0x39, 'Caps Lock'], [0x46, 'Print Screen'],
  [0x47, 'Scroll Lock'], [0x48, 'Pause'], [0x65, 'Menü']].forEach(([a, b]) => ekle(a, b, 'Kontrol'));
[[0x2d, '-'], [0x2e, '='], [0x2f, '['], [0x30, ']'], [0x31, '\\'], [0x33, ';'], [0x34, "'"], [0x35, '`'], [0x36, ','], [0x37, '.'],
  [0x38, '/']].forEach(([a, b]) => ekle(a, b, 'Semboller'));
for (let n = 0; n < 12; n++) ekle(0x3a + n, 'F' + (n + 1), 'F tuşları');
for (let n = 0; n < 12; n++) ekle(0x68 + n, 'F' + (n + 13), 'F tuşları');
[[0x49, 'Insert'], [0x4a, 'Home'], [0x4b, 'Page Up'], [0x4c, 'Delete'], [0x4d, 'End'], [0x4e, 'Page Down'], [0x4f, 'Sağ ok'],
  [0x50, 'Sol ok'], [0x51, 'Aşağı ok'], [0x52, 'Yukarı ok']].forEach(([a, b]) => ekle(a, b, 'Gezinme'));
[[0xe0, 'Sol Ctrl'], [0xe1, 'Sol Shift'], [0xe2, 'Sol Alt'], [0xe3, 'Sol Win'], [0xe4, 'Sağ Ctrl'], [0xe5, 'Sağ Shift'],
  [0xe6, 'Sağ Alt (AltGr)'], [0xe7, 'Sağ Win']].forEach(([a, b]) => ekle(a, b, 'Değiştiriciler'));
[[0xa8, 'Sessiz'], [0xa9, 'Ses +'], [0xaa, 'Ses −'], [0xab, 'Sonraki parça'], [0xac, 'Önceki parça'], [0xad, 'Durdur'],
  [0xae, 'Oynat / Duraklat']].forEach(([a, b]) => ekle(a, b, 'Medya'));
[[0x53, 'Num Lock'], [0x54, 'Num /'], [0x55, 'Num *'], [0x56, 'Num −'], [0x57, 'Num +'], [0x58, 'Num Enter'], [0x59, 'Num 1'],
  [0x5a, 'Num 2'], [0x5b, 'Num 3'], [0x5c, 'Num 4'], [0x5d, 'Num 5'], [0x5e, 'Num 6'], [0x5f, 'Num 7'], [0x60, 'Num 8'],
  [0x61, 'Num 9'], [0x62, 'Num 0'], [0x63, 'Num .']].forEach(([a, b]) => ekle(a, b, 'Sayı takımı'));
export { KODLAR };

const OZEL = {
  0x0000: 'Boş', 0x0001: 'Alttaki katman', 0x5221: 'Fn (Win)', 0x5223: 'Fn (Mac)',
  0x7e01: 'WASD ↔ oklar', 0x7e02: 'Win/Mac', 0x7e03: 'Win kilidi', 0x7e04: '6KRO/NKRO',
  0x7820: 'Işık aç/kapa', 0x7821: 'Sonraki efekt', 0x7822: 'Önceki efekt', 0x7823: 'Renk +', 0x7824: 'Renk −',
  0x7827: 'Parlaklık +', 0x7828: 'Parlaklık −', 0x7825: 'Doygunluk +', 0x7826: 'Doygunluk −',
};
export function kodAdi(kod) {
  if (OZEL[kod]) return OZEL[kod];
  if (kod >= 0x7700 && kod <= 0x770f) return 'Makro M' + (kod - 0x7700 + 1);
  if (kod >= 0x5220 && kod <= 0x523f) return 'Katman ' + (kod - 0x5220 + 1) + ' (basılı)';
  const k2 = KODLAR.find((x) => x.kod === kod);
  return k2 ? k2.ad : '0x' + kod.toString(16).padStart(4, '0');
}

// KeyboardEvent.code -> HID kodu (makro kaydı için)
export const OLAY_HID = {};
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((h, n) => { OLAY_HID['Key' + h] = 0x04 + n; });
'1234567890'.split('').forEach((h, n) => { OLAY_HID['Digit' + h] = 0x1e + n; });
Object.assign(OLAY_HID, {
  Enter: 0x28, Escape: 0x29, Backspace: 0x2a, Tab: 0x2b, Space: 0x2c, Minus: 0x2d, Equal: 0x2e, BracketLeft: 0x2f,
  BracketRight: 0x30, Backslash: 0x31, IntlBackslash: 0x64, Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36,
  Period: 0x37, Slash: 0x38, CapsLock: 0x39, PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48, Insert: 0x49, Home: 0x4a,
  PageUp: 0x4b, Delete: 0x4c, End: 0x4d, PageDown: 0x4e, ArrowRight: 0x4f, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
  ControlLeft: 0xe0, ShiftLeft: 0xe1, AltLeft: 0xe2, MetaLeft: 0xe3, ControlRight: 0xe4, ShiftRight: 0xe5, AltRight: 0xe6,
  MetaRight: 0xe7, ContextMenu: 0x65,
});
for (let n = 1; n <= 12; n++) OLAY_HID['F' + n] = 0x39 + n;
