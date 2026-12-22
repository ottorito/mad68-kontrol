'use strict';
// Klavyeyle konuşan katman (Electron ana sürecinde çalışır).
// Her istek protokol.js'teki izin listesinden geçer; her yazma işleminden sonra
// değer klavyeden geri okunup karşılaştırılır.

const HID = require('node-hid');
const P = require('./protokol');
const { PAY, beklenen, yakin } = require('./klavye-rengi');

class KlavyeHatasi extends Error {}

function cihazBul() {
  const hepsi = HID.devices().filter((d) => d.vendorId === P.VID);
  const kanal = hepsi.find((d) => d.usagePage === P.USAGE_PAGE && d.usage === P.USAGE);
  return { kanal, hepsi };
}

class Klavye {
  constructor(bilgi) {
    this.bilgi = bilgi;
    this.h = new HID.HID(bilgi.path);
    this.protokol = null;
    this.yazilabilir = false;
    this.neden = '';
  }

  kapat() {
    try { this.h.close(); } catch { /* zaten kapalı */ }
  }

  // ---- alt seviye ----------------------------------------------------------
  _gonder(r) {
    const buf = new Array(P.RAPOR + 1).fill(0); // Windows: başta rapor kimliği 0
    for (let i = 0; i < P.RAPOR; i++) buf[i + 1] = r[i];
    this.h.write(buf);
  }

  _bosalt() {
    for (let n = 0; n < 64; n++) {
      const r = this.h.readTimeout(0);
      if (!r || !r.length) return;
    }
  }

  // Rapor gönder, ilk iki/üç baytı eşleşen yanıtı bekle.
  // kontrol: yanıtın gerçekten bu isteğe ait olduğunu doğrulayan ek koşul
  // (ör. ofset). Uymayan yanıtlar atlanır.
  iste(r, esles = 1, sure = 800, kontrol = null) {
    this._bosalt();
    this._gonder(r);
    const bitis = Date.now() + sure;
    while (Date.now() < bitis) {
      const y = this.h.readTimeout(Math.max(1, bitis - Date.now()));
      if (!y || !y.length) continue;
      let ok = true;
      for (let i = 0; i < esles; i++) if (y[i] !== r[i]) { ok = false; break; }
      if (ok && kontrol && !kontrol(y)) ok = false;
      if (ok) return Uint8Array.from(y.slice(0, P.RAPOR));
    }
    throw new KlavyeHatasi(`Klavye yanıt vermedi (komut ${P.hex(r.slice(0, 3))})`);
  }

  // Yanıt beklemeden gönder (canlı ışık akışı için).
  akit(r) {
    this._gonder(r);
  }
  akisBosalt() { this._bosalt(); }

  _yazmaKontrol(ne) {
    if (!this.yazilabilir) throw new KlavyeHatasi(`${ne} engellendi: ${this.neden}`);
  }

  // ---- kimlik --------------------------------------------------------------
  yokla() {
    const y = this.iste(P.rapor([P.KOMUT.PROTOKOL_SURUMU]));
    this.protokol = (y[1] << 8) | y[2];
    const nedenler = [];
    if (this.bilgi.productId !== P.PID) nedenler.push(`model ${this.bilgi.productId.toString(16)} doğrulanmadı`);
    if (this.protokol !== P.DOGRULANMIS_PROTOKOL) nedenler.push(`firmware protokolü ${this.protokol}, doğrulanan sürüm ${P.DOGRULANMIS_PROTOKOL}`);
    this.yazilabilir = nedenler.length === 0;
    this.neden = nedenler.join('; ');
    return this.protokol;
  }

  katmanSayisi() { return this.iste(P.rapor([P.KOMUT.KATMAN_SAYISI]))[1]; }
  makroSayisi() { return this.iste(P.rapor([P.KOMUT.MAKRO_SAYISI]))[1]; }
  makroBoyutu() { return P.oku16(this.iste(P.rapor([P.KOMUT.MAKRO_BOYUTU])), 1); }

  // ---- VIA tamponları ------------------------------------------------------
  tamponOku(komut, boyut) {
    const out = new Uint8Array(boyut);
    let n = 0;
    while (n < boyut) {
      const iste = Math.min(28, boyut - n);
      const y = this.iste(P.rapor([komut, ...P.u16(n), iste]), 3);
      if (y[3] < iste && y[3] !== 0) throw new KlavyeHatasi('Kısa tampon yanıtı');
      out.set(y.slice(4, 4 + iste), n);
      n += iste;
    }
    return out;
  }

  tamponYaz(komut, veri) {
    this._yazmaKontrol('Tampon yazma');
    for (let n = 0; n < veri.length; n += 28) {
      const parca = Array.from(veri.slice(n, n + 28));
      this.iste(P.rapor([komut, ...P.u16(n), parca.length, ...parca]), 3);
    }
  }

  // ---- tetikleme / rapid trigger ------------------------------------------
  tetiklemeOku() {
    const out = [];
    while (out.length < P.TOPLAM_TUS) {
      const adet = Math.min(12, P.TOPLAM_TUS - out.length);
      const y = this.iste(P.topluOkuma(P.ALT.TOPLU_TETIK, out.length, adet), 3);
      if (P.oku16(y, 5) !== out.length || y[7] !== adet) throw new KlavyeHatasi('Tetikleme yanıtı beklenen ofsette değil');
      for (let i = 0; i < adet; i++) out.push(P.hamMm(P.oku16(y, 8 + i * 2)));
    }
    return out;
  }

  rtOku() {
    const out = [];
    while (out.length < P.TOPLAM_TUS) {
      const adet = Math.min(4, P.TOPLAM_TUS - out.length);
      const y = this.iste(P.topluOkuma(P.ALT.TOPLU_RT, out.length, adet), 3);
      if (P.oku16(y, 5) !== out.length || y[7] !== adet) throw new KlavyeHatasi('Rapid Trigger yanıtı beklenen ofsette değil');
      for (let i = 0; i < adet; i++) {
        const o = 8 + i * 5;
        out.push({ acik: y[o] === 1, birakma: P.hamMm(P.oku16(y, o + 1)), basma: P.hamMm(P.oku16(y, o + 3)) });
      }
    }
    return out;
  }

  // Tablo yazımı. kalici=false: RAM'e (anında etkili, fişten çekince kaybolur).
  // kalici=true: üretici aracıyla aynı SİL/NORMAL/YAZ sırasıyla flash'a.
  _tabloYaz(alt, kayitBoyu, paketBasina, kayitlar, kalici) {
    const paketler = [];
    for (let i = 0; i < kayitlar.length; i += paketBasina) paketler.push(kayitlar.slice(i, i + paketBasina));
    const ops = kalici ? P.flashSirasi(paketler.length) : paketler.map(() => P.FLASH.NORMAL);
    let ofset = 0;
    paketler.forEach((p, n) => {
      const veri = p.flat();
      this.iste(P.topluYazma(alt, ofset, p.length, ops[n], veri), 3);
      if (kalici && (n === 0 || n === paketler.length - 1)) {
        const t = Date.now() + 60; while (Date.now() < t) { /* flash'ın oturması için kısa bekleme */ }
      }
      ofset += p.length;
    });
  }

  tetiklemeYaz(mmListe, kalici = false) {
    this._yazmaKontrol('Tetikleme noktası yazma');
    if (mmListe.length !== P.TOPLAM_TUS) throw new KlavyeHatasi('Tablo 75 tuş içermeli');
    this._tabloYaz(P.ALT.TOPLU_TETIK, 2, 11, mmListe.map((mm) => P.u16(P.mmHam(P.yolSinirla(mm)))), kalici);
    const geri = this.tetiklemeOku();
    const fark = geri.findIndex((v, i) => Math.abs(v - P.yolSinirla(mmListe[i])) > 0.005);
    if (fark >= 0) throw new KlavyeHatasi(`Doğrulama başarısız: ${fark}. tuşta ${geri[fark]} mm okundu`);
    return geri;
  }

  rtYaz(liste, kalici = false) {
    this._yazmaKontrol('Rapid Trigger yazma');
    if (liste.length !== P.TOPLAM_TUS) throw new KlavyeHatasi('Tablo 75 tuş içermeli');
    const kayit = liste.map((r) => [r.acik ? 1 : 0, ...P.u16(P.mmHam(P.yolSinirla(r.birakma))), ...P.u16(P.mmHam(P.yolSinirla(r.basma)))]);
    this._tabloYaz(P.ALT.TOPLU_RT, 5, 4, kayit, kalici);
    const geri = this.rtOku();
    const fark = geri.findIndex((g, i) => g.acik !== !!liste[i].acik
      || Math.abs(g.basma - P.yolSinirla(liste[i].basma)) > 0.005
      || Math.abs(g.birakma - P.yolSinirla(liste[i].birakma)) > 0.005);
    if (fark >= 0) throw new KlavyeHatasi(`Doğrulama başarısız: ${fark}. tuşun Rapid Trigger değeri tutmadı`);
    return geri;
  }

  // Canlı yol (0 = serbest, mm cinsinden basılma derinliği)
  // Canlı ışık akışı sürerken firmware arada bir isteği düşürebiliyor
  // (ölçümde ~%2). Bu yüzden kısa bekleme + aynı parçayı yeniden isteme
  // seçeneği var; yanıtın ofseti de denetlenir ki geç gelen eski bir yanıt
  // yanlış tuşlara yazılmasın. Okuma isteği yan etkisizdir, tekrar güvenlidir.
  _yolParca(ofset, sure, tekrar) {
    const adet = Math.min(12, P.TOPLAM_TUS - ofset);
    const kontrol = (y) => P.oku16(y, 5) === ofset && y[7] === adet;
    let y = null;
    for (let deneme = 0; !y; deneme++) {
      try { y = this.iste(P.topluOkuma(P.ALT.YOL_TAMPON, ofset, adet), 3, sure, kontrol); } catch (e) {
        if (deneme >= tekrar || !/yanıt vermedi/.test(e.message)) throw e;
      }
    }
    return Array.from({ length: adet }, (_, i) => P.hamMm(P.oku16(y, 8 + i * 2)));
  }
  yolOku({ sure = 400, tekrar = 0 } = {}) {
    const out = [];
    while (out.length < P.TOPLAM_TUS) out.push(...this._yolParca(out.length, sure, tekrar));
    return out;
  }
  // Tek tuşun o anki derinliği (mm). Bekleme kısadır: tuş olayını geciktirmesin.
  tusYoluOku(i) {
    const ofset = Math.floor(i / 12) * 12;
    return this._yolParca(ofset, 40, 1)[i - ofset];
  }

  // ---- tekil ayarlar -------------------------------------------------------
  _vendorOku(alt) { return this.iste(P.rapor([P.KOMUT.DEGER_OKU, P.KANAL, alt]), 3); }
  _vendorYaz(alt, veri) {
    this._yazmaKontrol('Ayar yazma');
    return this.iste(P.rapor([P.KOMUT.DEGER_YAZ, P.KANAL, alt, ...veri]), 3);
  }

  ozellikOku() { return P.ozellikCoz(this._vendorOku(P.ALT.OZELLIK)); }
  ozellikYaz(o) {
    this._vendorYaz(P.ALT.OZELLIK, [o.rgbAlan, o.wasd, o.mac, o.winKilit, o.nkro]);
    const g = this.ozellikOku();
    for (const k of ['wasd', 'mac', 'winKilit', 'nkro']) if (g[k] !== o[k]) throw new KlavyeHatasi(`Doğrulama başarısız: ${k}`);
    return g;
  }

  oluBolgeOku() {
    const y = this._vendorOku(P.ALT.OLU_BOLGE);
    return { ust: P.hamMm(P.oku16(y, 3)), alt: P.hamMm(P.oku16(y, 5)) };
  }
  oluBolgeYaz(ob) {
    const ust = Math.max(0, Math.min(0.5, ob.ust)); const alt = Math.max(0, Math.min(0.5, ob.alt));
    this._vendorYaz(P.ALT.OLU_BOLGE, [...P.u16(P.mmHam(ust)), ...P.u16(P.mmHam(alt))]);
    const g = this.oluBolgeOku();
    if (Math.abs(g.ust - ust) > 0.005 || Math.abs(g.alt - alt) > 0.005) throw new KlavyeHatasi('Doğrulama başarısız: ölü bölge');
    return g;
  }

  oyunModuOku() { return this._vendorOku(P.ALT.OYUN_MODU)[3]; }
  oyunModuYaz(v) {
    this._vendorYaz(P.ALT.OYUN_MODU, [v ? 1 : 0]);
    const g = this.oyunModuOku(); if (g !== (v ? 1 : 0)) throw new KlavyeHatasi('Doğrulama başarısız: oyun modu'); return g;
  }
  dipOku() { return this._vendorOku(P.ALT.DIP_OPTIMIZE)[3]; }
  dipYaz(v) {
    this._vendorYaz(P.ALT.DIP_OPTIMIZE, [v ? 1 : 0]);
    const g = this.dipOku(); if (g !== (v ? 1 : 0)) throw new KlavyeHatasi('Doğrulama başarısız: dip optimizasyonu'); return g;
  }

  // ---- aydınlatma ------------------------------------------------------------
  isikOku() { return P.isikCoz(this.iste(P.rapor([P.KOMUT.ISIK_OKU, P.ISIK.GENEL]), 2)); }

  isikYaz(i) {
    this._yazmaKontrol('Aydınlatma yazma');
    // Efekt "Kapalı" iken firmware renk/parlaklık değişikliğini yutar; önce
    // sabit renkte değerleri yerleştir, sonra kapat.
    if (i.efekt === 0) this.iste(P.isikYazma({ ...i, efekt: 2 }), 2);
    this.iste(P.isikYazma(i), 2);
    const g = this.isikOku();
    if (g.efekt !== i.efekt) throw new KlavyeHatasi(`Doğrulama başarısız: efekt ${g.efekt} okundu`);
    if (g.parlaklik !== Math.min(P.PARLAKLIK_MAX, i.parlaklik)) throw new KlavyeHatasi('Doğrulama başarısız: parlaklık');
    // Siyah seçilirse klavye rengi yok sayar; kapalıyken de renk karşılaştırılmaz.
    const renk = [i.r, i.g, i.b];
    if (i.efekt !== 0 && Math.max(...renk) && !yakin([g.r, g.g, g.b], beklenen(renk, g.parlaklik), PAY)) throw new KlavyeHatasi(`Doğrulama başarısız: renk ${g.r}, ${g.g}, ${g.b} okundu`);
    return g;
  }

  isikKaydet() {
    this._yazmaKontrol('Aydınlatmayı kaydetme');
    this.iste(P.rapor([P.KOMUT.DEGER_YAZ, P.KANAL, P.ALT.ISIK_KAYDET]), 3);
  }

  tusRenkleriOku() {
    const out = [];
    while (out.length < P.TOPLAM_TUS) {
      const [s, c] = P.konum(out.length);
      const adet = Math.min(P.PAKET_RENK, P.TOPLAM_TUS - out.length);
      const y = this.iste(P.tusRengiOkuma(s, c, adet), 2);
      if (y[2] !== s || y[3] !== c) throw new KlavyeHatasi('Renk yanıtı beklenen tuşta değil');
      for (let i = 0; i < adet; i++) out.push([y[5 + i * 3], y[6 + i * 3], y[7 + i * 3]]);
    }
    return out;
  }

  // Tüm tuş renklerini yaz (75 adet [r,g,b]). bekle=false ise yanıt beklenmez (akış).
  tusRenkleriYaz(renkler, { bekle = true, sadece = null } = {}) {
    this._yazmaKontrol('Tuş rengi yazma');
    for (let i = 0; i < P.TOPLAM_TUS; i += P.PAKET_RENK) {
      if (sadece && !sadece.has(i)) continue;
      const [s, c] = P.konum(i);
      const r = P.tusRengiYazma(s, c, renkler.slice(i, i + P.PAKET_RENK));
      if (bekle) this.iste(r, 2); else this.akit(r);
    }
  }

  // ---- keymap / makro --------------------------------------------------------
  keymapOku() {
    const b = this.tamponOku(P.KOMUT.KEYMAP_OKU, P.KEYMAP_BOYUT);
    const kod = [];
    for (let i = 0; i < b.length; i += 2) kod.push((b[i] << 8) | b[i + 1]);
    return kod; // [katman][satır][sütun] düzleştirilmiş
  }

  tusKoduOku(katman, s, c) {
    const y = this.iste(P.rapor([P.KOMUT.TUS_KODU_OKU, katman, s, c]), 4);
    return (y[4] << 8) | y[5];
  }

  tusKoduYaz(katman, s, c, kod) {
    this._yazmaKontrol('Tuş ataması');
    this.iste(P.rapor([P.KOMUT.TUS_KODU_YAZ, katman, s, c, ...P.u16(kod)]), 4);
    const g = this.tusKoduOku(katman, s, c);
    if (g !== kod) throw new KlavyeHatasi(`Doğrulama başarısız: tuşta 0x${g.toString(16)} okundu`);
    return g;
  }

  makroTamponOku() { return this.tamponOku(P.KOMUT.MAKRO_OKU, this.makroBoyutu()); }

  makroTamponYaz(veri) {
    this.tamponYaz(P.KOMUT.MAKRO_YAZ, veri);
    const geri = this.makroTamponOku();
    for (let i = 0; i < veri.length; i++) if (geri[i] !== veri[i]) throw new KlavyeHatasi(`Doğrulama başarısız: makro alanında ${i}. bayt tutmadı`);
    return geri;
  }

  // ---- gelişmiş tuşlar -------------------------------------------------------
  gelismisOku(no) { return P.gelismisCoz(this.iste(P.gelismisOkuma(no), 3)); }
  gelismisYaz(g) {
    this._yazmaKontrol('Gelişmiş tuş yazma');
    this.iste(P.gelismisYazma(g), 3);
    const geri = this.gelismisOku(g.no);
    if (geri.mod !== g.mod || (g.mod !== 0 && (geri.tus1[0] !== g.tus1[0] || geri.tus1[1] !== g.tus1[1]
      || geri.tus2[0] !== g.tus2[0] || geri.tus2[1] !== g.tus2[1]))) {
      throw new KlavyeHatasi('Doğrulama başarısız: gelişmiş tuş yuvası');
    }
    return geri;
  }

  dksOku(no) {
    const y = this.iste(P.rapor([P.KOMUT.DEGER_OKU, P.KANAL, P.ALT.DKS, 0, 0, 0x01, no]), 3);
    const eylemler = [];
    for (let i = 0; i < 4; i++) eylemler.push({ durum: P.oku16(y, 7 + i * 4), kod: P.oku16(y, 9 + i * 4) });
    return { no, eylemler };
  }

  modTapOku(no) {
    const y = this.iste(P.rapor([P.KOMUT.VIAL, 0x0d, 0x01, no]), 3);
    return { no: y[3], dokun: P.oku16(y, 4), basiliTut: P.oku16(y, 6), sure: P.oku16(y, 8) };
  }
}

module.exports = { Klavye, KlavyeHatasi, cihazBul };
