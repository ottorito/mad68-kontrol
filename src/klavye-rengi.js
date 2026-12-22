'use strict';
// Klavyenin renk modeli: yazılan renk LED'lere nasıl gider, istenen ışık için ne
// yazılmalı. Firmware rengi 8 bitlik ton, doygunluk ve parlaklığa çevirir,
// parlaklığı CIE 1931 algı eğrisinden geçirir (155 yazılınca 74, 210 yazılınca
// 156 okunur) ve ara kanalları hep aşağı keser.

const CIE = Array.from({ length: 256 }, (_, v) => {
  const L = (v * 100) / 255;
  return Math.ceil((L <= 8 ? L / 903.3 : ((L + 16) / 116) ** 3) * 255); // klavye yukarı tamamlar
});
// okunan parlaklık -> o okumayı veren yazma değeri
const TERS = Array.from({ length: 256 }, (_, y) => {
  let en = 0;
  for (let v = 1; v < 256; v++) if (Math.abs(CIE[v] - y) < Math.abs(CIE[en] - y)) en = v;
  return en;
});

// Yazılan rengin klavyeden nasıl okunacağı. Firmware'in tamsayı işlemleri aynı
// sırayla yapılır (ölçülen 30 değerin hepsi birebir tutuyor). Parlaklık verilirse genel ışık rengidir: rengin yalnız tonu ve
// doygunluğu alınır, parlaklık ayrı ayardan gelir. Doğrulamada PAY kadar izin verilir.
const PAY = 12;
function beklenen([r, g, b], parlaklik) {
  const M = Math.max(r, g, b); const d = M - Math.min(r, g, b);
  if (!M) return [0, 0, 0];
  const v = CIE[parlaklik === undefined ? M : parlaklik]; const s = Math.trunc((255 * d) / M);
  if (!s) return [v, v, v];
  const h = (M === r ? Math.trunc((43 * (g - b)) / d) : M === g ? 85 + Math.trunc((43 * (b - r)) / d) : 171 + Math.trunc((43 * (r - g)) / d)) & 255;
  const bolge = Math.trunc((h * 6) / 255); const kalan = (h * 2 - bolge * 85) * 3;
  const p = (v * (255 - s)) >> 8; const q = (v * (255 - ((s * kalan) >> 8))) >> 8; const t = (v * (255 - ((s * (255 - kalan)) >> 8))) >> 8;
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][bolge % 6];
}

// Okunan renk -> yazılınca aynı okumayı verecek değer. Firmware tonu ve
// doygunluğu aşağı yuvarladığı için ilk kestirim bir ton adımı (3-4 birim)
// kayabilir; en yakın komşular denenerek aynı okumayı veren değer bulunur.
const ARAMA = [];
for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) ARAMA.push([a, b]);
ARAMA.sort((x, y) => x[0] ** 2 + x[1] ** 2 - (y[0] ** 2 + y[1] ** 2));
function tersRenk([r, g, b], parlaklik) {
  const c = [r, g, b]; const top = Math.max(r, g, b);
  if (!top) return [0, 0, 0];
  const tepe = parlaklik === undefined ? TERS[top] : 255; // genel ışıkta parlaklık renkten gelmez
  const ilk = c.map((x) => Math.round((x * tepe) / top));
  const [j, k] = [0, 1, 2].filter((x) => x !== c.indexOf(top));
  let en = ilk; let enFark = Infinity;
  for (const [dj, dk] of ARAMA) {
    const d = [...ilk]; d[j] += dj; d[k] += dk;
    if (d[j] < 0 || d[k] < 0 || d[j] > tepe || d[k] > tepe) continue;
    const o = beklenen(d, parlaklik); const fark = Math.max(Math.abs(o[0] - r), Math.abs(o[1] - g), Math.abs(o[2] - b));
    if (fark < enFark) { en = d; enFark = fark; if (!fark) break; }
  }
  return en;
}

// İstenen LED ışığı (kanal başına 0..V, kesirli olabilir) -> yazılınca ona en
// yakın ışığı veren renk. Firmware'in aşağı kesmesi ve 43 adımlı tonu önceden
// hesaba katılır; yoksa koyu tonlar yeşile, turuncu kırmızıya kayar.
// top: yazılacak rengin en parlak kanalı, V: klavyenin o parlaklıkta verdiği ışık.
const TON_KAYMASI = [[0, 0, 1], [0, 0, 0], [-1, 1, 0]]; // [en parlak kanal][ortanca kanal], ton adımı
function yazilacak(h, top, V = CIE[top]) {
  const c = [top, top, top];
  const u = h[0] >= h[1] && h[0] >= h[2] ? 0 : h[1] >= h[2] ? 1 : 2;
  const a = (u + 1) % 3; const b = (u + 2) % 3; const o = h[a] >= h[b] ? a : b; const k = o === a ? b : a;
  const enAz = Math.round(h[k]); const orta = Math.round(h[o]);
  if (!V || enAz >= V) return c; // gri
  // En sönük kanal doygunluğu belirler: kesilince enAz kalacak aralığın ortası.
  c[k] = enAz ? Math.round((top * (((enAz + 0.5) * 256) / V - 0.5)) / 255) : 0;
  const fark = top - c[k];
  if (fark <= 0) return [top, top, top];
  const s = Math.trunc((255 * fark) / top);
  // Ortanca kanal tonu belirler: istenen değere en yakın ton adımının ortası.
  let adim = orta <= (V * (255 - s)) >> 8 ? 0 : Math.round((255 - ((255.5 - ((orta + 0.5) * 256) / V) * 256) / s) / 6);
  c[o] = c[k];
  if (!adim && u !== 2) return c;
  // Firmware maviyi bir adım kırmızıya kaydırır (0,0,255 yazılınca 6,0,255
  // okunur); kırmızısız mavi için yeşil bir adım yükseltilir.
  adim += TON_KAYMASI[u][o];
  const j = adim < 0 ? k : o;
  c[j] = Math.min(top, Math.max(c[k], Math.round(c[k] + (fark * (Math.abs(adim) + 0.5)) / 43)));
  return c;
}

const yakin = (a, b, pay) => [0, 1, 2].every((j) => Math.abs(a[j] - b[j]) <= pay);

module.exports = { CIE, PAY, beklenen, tersRenk, yazilacak, yakin };
