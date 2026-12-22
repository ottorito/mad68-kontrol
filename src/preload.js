'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('klavye', {
  durum: () => ipcRenderer.invoke('durum'),
  oku: () => ipcRenderer.invoke('oku'),
  yolOku: () => ipcRenderer.invoke('yolOku'),
  derinlik: () => ipcRenderer.invoke('derinlik'),
  sistem: () => ipcRenderer.invoke('sistem'),
  yaz: (islem, arg) => ipcRenderer.invoke('yaz', islem, arg),
  yedekAl: () => ipcRenderer.invoke('yedekAl'),
  yedekler: () => ipcRenderer.invoke('yedekler'),
  klasorAc: () => ipcRenderer.invoke('klasorAc'),
  gunluk: () => ipcRenderer.invoke('gunluk'),
  efektler: () => ipcRenderer.invoke('efektler'),
  akisBaslat: () => ipcRenderer.invoke('akisBaslat'),
  akisDurdur: () => ipcRenderer.invoke('akisDurdur'),
  akisDurumu: () => ipcRenderer.invoke('akisDurumu'),
  ekranKimligi: () => ipcRenderer.invoke('ekranKimligi'),
  akisKare: (kare) => ipcRenderer.send('akisKare', kare),
  renkAyari: (yeni) => ipcRenderer.invoke('renkAyari', yeni),
  kanca: (ac) => ipcRenderer.invoke('kanca', ac),
  arkaPlan: (ac) => ipcRenderer.send('arkaPlan', !!ac),
  baslangic: (ac) => ipcRenderer.invoke('baslangic', ac),
  dinle: (kanal, fn) => {
    const izinli = ['durum', 'gunluk', 'tus', 'akis', 'tepsi', 'pencere'];
    if (!izinli.includes(kanal)) return;
    ipcRenderer.on(kanal, (_e, veri) => fn(veri));
  },
});
