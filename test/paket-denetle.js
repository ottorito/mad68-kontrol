'use strict';
// Paketlenmiş uygulamanın kendi programıyla, src içinde require edilen her dış
// modülü gerçekten yükler. Kaynak klasöründe çalışan bir modül pakette eksik
// kalabilir; bu denetim "npm run paket" sonunda kendiliğinden çalışır.
const fs = require('fs');
const path = require('path');
const { builtinModules } = require('module');
const { spawnSync } = require('child_process');

const KOK = path.join(__dirname, '..');
const KLASOR = path.resolve(process.argv[2] || path.join(KOK, 'dist', 'MAD68 Kontrol-win32-x64'));

const moduller = new Set();
for (const ad of fs.readdirSync(path.join(KOK, 'src')).filter((x) => x.endsWith('.js'))) {
  const kod = fs.readFileSync(path.join(KOK, 'src', ad), 'utf8');
  for (const [, m] of kod.matchAll(/require\('([^.'][^']*)'\)/g)) if (m !== 'electron' && !builtinModules.includes(m)) moduller.add(m);
}

let hata = 0;
for (const m of moduller) {
  const yol = path.join(KLASOR, 'resources', 'app.asar', 'node_modules', m);
  const r = spawnSync(path.join(KLASOR, 'MAD68 Kontrol.exe'), ['-e', `require(${JSON.stringify(yol)}); process.exit(0)`],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8', timeout: 15000 });
  const ok = r.status === 0;
  if (!ok) hata++;
  console.log(`${ok ? 'yüklendi' : 'EKSİK   '} ${m}${ok ? '' : '  ' + ((r.stderr || '').match(/Error: [^\n]+/) || [r.error || 'bilinmeyen hata'])[0]}`);
}
if (hata) { console.error(`Paket bozuk: ${hata} modül yüklenemiyor.`); process.exit(1); }
