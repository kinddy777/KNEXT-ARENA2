// Turnamen Free Fire, multi event. Node.js 18+, tanpa library. Jam memakai WIB.
// jgn lupa: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

// ganti2 disini kalo nomor / ig berubah
const SITE = 'KNextking Arena';
const WA = '081990489205', IG = 'KNextking';
const SALURAN = ''; // tempel link Saluran WhatsApp di sini
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;
const DB = path.join(__dirname, 'events.json'), PW = path.join(__dirname, 'password.txt');
if (!process.env.ADMIN_PASSWORD && !fs.existsSync(PW)) fs.writeFileSync(PW, crypto.randomBytes(9).toString('base64url'));
const PASSWORD = process.env.ADMIN_PASSWORD || fs.readFileSync(PW, 'utf8').trim();
// data event disimpen di json aja, ga pake database
let events = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, 'utf8')) : [];
const save = () => { fs.writeFileSync(DB + '.tmp', JSON.stringify(events)); fs.renameSync(DB + '.tmp', DB); };

const SET = path.join(__dirname, 'settings.json');
const setting = { qris: '', lapor: '', penipu: [], mitra: [], ...(fs.existsSync(SET) ? JSON.parse(fs.readFileSync(SET, 'utf8')) : {}) };
const simpanSetting = () => fs.writeFileSync(SET, JSON.stringify(setting));
const ROLES = ['Kapten', 'Pemain 2', 'Pemain 3', 'Pemain 4', 'Cadangan'];
const FIELDS = [['nama', 'Nama singkat'], ['nick', 'Nick Free Fire'], ['id', 'ID Free Fire'], ['domisili', 'Domisili']];
const STATUS = ['Menunggu', 'Berhasil', 'Ditolak'];
const BUKTI = path.join(__dirname, 'bukti'); fs.mkdirSync(BUKTI, { recursive: true });
for (const e of events) for (const t of e.teams) if (t.status === 'Diterima') t.status = 'Berhasil';
const KET = { Menunggu: 'Pembayaran sedang dicek admin.', Berhasil: 'Pembayaran sudah masuk. Tim kamu resmi terdaftar.', Ditolak: 'Pendaftaran ditolak. Hubungi admin lewat WhatsApp.' };
// cek gratis apa bayar
const free = e => /^\s*(gratis|free|0|rp\s*0)\s*$/i.test(e.fee);
// cek isi file beneran gambar, bukan cuma namanya
const imageType = b => b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg' : b.subarray(0, 4).toString('hex') === '89504e47' ? 'png'
  : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : '';


// ---- penyelenggara & cek penipu ----
const ORG = [['nama', 'Nama penyelenggara'], ['ig', 'Instagram (username atau link)'], ['wa', 'Nomor WhatsApp'],
  ['tiktok', 'TikTok (username atau link)'], ['web', 'Website / link lain (https://)'], ['lain', 'Keterangan lain']];
const bacaOrg = v => Object.fromEntries(ORG.map(([k]) => [k, String(v.get('org_' + k) || '').trim().slice(0, 120)]));

// samakan bentuk link/nomor supaya bisa dicocokkan persis
const alamat = x => String(x || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^(www|m)\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
const kunciNomor = x => { const d = String(x || '').replace(/\D/g, '').replace(/^62/, '0'); return d.length >= 6 ? 'no:' + d : ''; };
const kunciAkun = (x, asal = '') => {
  const a = alamat(x), m = a.match(/^(instagram|tiktok)\.com\/@?([^/]+)/);
  if (m) return m[1] + ':' + m[2];
  const nama = a.replace(/^@/, '');
  return !nama ? '' : nama.includes('/') ? 'web:' + nama : (asal ? asal + ':' : 'akun:') + nama;
};
const kunciLink = x => { const a = alamat(x); return /^wa\.me\//.test(a) ? kunciNomor(a) : /^(instagram|tiktok)\.com\//.test(a) ? kunciAkun(a) : a ? 'web:' + a : ''; };
const kunciPenipu = p => {
  const x = p.kontak, a = alamat(x);
  if (/^wa\.me\//.test(a) || /^\+?[\d\s().-]{6,}$/.test(a)) return [kunciNomor(x)];
  if (/^(instagram|tiktok)\.com\//.test(a)) return [kunciAkun(a)];
  if (p.jenis === 'Website' || a.includes('/')) return [kunciLink(x)];
  const k = kunciAkun(x); // username polos: cocokkan ke IG dan TikTok
  return k ? [k.replace('akun:', 'instagram:'), k.replace('akun:', 'tiktok:')] : [];
};
// hanya link/nomor/rekening yang dicocokkan. nama TIDAK, karena clone suka pakai nama asli
const cekPenipu = e => {
  const o = e.org || {};
  const punya = new Set([kunciAkun(o.ig, 'instagram'), kunciNomor(o.wa), kunciAkun(o.tiktok, 'tiktok'), kunciLink(o.web), kunciLink(e.grup),
    ...(String(e.pay || '').match(/\d[\d -]{4,}\d/g) || []).map(kunciNomor)].filter(Boolean));
  return setting.penipu.find(p => kunciPenipu(p).some(k => punya.has(k)));
};
const segel = (cls = '') => `<svg class="segel ${cls}" viewBox="0 0 120 120" role="img" aria-label="Cap penipu">
<g fill="none" stroke="#e11d2e"><circle cx="60" cy="60" r="55" stroke-width="5"/><circle cx="60" cy="60" r="46" stroke-width="2" stroke-dasharray="4 4"/></g>
<g fill="#e11d2e" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900"><text x="60" y="34" font-size="13">AWAS</text><text x="60" y="97" font-size="13">TERSEGEL</text>
<rect x="2" y="45" width="116" height="30" rx="4"/><text x="60" y="68" font-size="23" fill="#fff">PENIPU</text></g></svg>`;
const peringatan = p => `<div class="card vonis">${segel()}<div><b>Jangan daftar dan jangan transfer.</b><p>Kontak penyelenggara ini cocok dengan laporan penipu / clone: ${esc(p.kontak)}</p><a href="/penipu">Lihat daftar penipu</a></div></div>`;
const tampilOrg = e => {
  const o = e.org;
  if (!o?.nama) return '';
  const sosmed = (teks, asal) => { const k = kunciAkun(teks, asal); return k.startsWith(asal + ':') ? `https://${asal}.com/${asal === 'tiktok' ? '@' : ''}${encodeURIComponent(k.slice(asal.length + 1))}` : ''; };
  const baris = (ikonNama, label, href) => `<li>${ikon(ikonNama)}${href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>` : `<span>${esc(label)}</span>`}</li>`;
  return `<div class="card org"><b>Penyelenggara: ${esc(o.nama)}</b><ul>${[
    o.ig && baris('ig', 'Instagram: ' + o.ig, sosmed(o.ig, 'instagram')),
    o.wa && baris('nomor', 'WhatsApp: ' + o.wa, kunciNomor(o.wa) && 'https://wa.me/' + kunciNomor(o.wa).slice(3).replace(/^0/, '62')),
    o.tiktok && baris('event', 'TikTok: ' + o.tiktok, sosmed(o.tiktok, 'tiktok')),
    o.web && baris('cek', o.web, linkOk(o.web)),
    o.lain && baris('tentang', o.lain, ''),
  ].filter(Boolean).join('')}</ul></div>`;
};
const orgInput = (o = {}) => `<fieldset><legend>Penyelenggara</legend>${ORG.map(([k, l]) => `<label>${l}<input name="org_${k}" maxlength="120" value="${esc(o[k])}" ${k === 'nama' ? 'required' : ''}></label>`).join('')}</fieldset>`;

// ---- bantuan2 kecil ----
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const active = e => e.teams.filter(t => t.status !== 'Ditolak');
const state = e => e.bracket || Date.now() > Date.parse(e.close) ? 'Ditutup' : active(e).length >= e.slot ? 'Penuh' : 'Buka';
const date = s => new Date(s).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB';

const pose = (n, k = '') => `<img class="pose ${k}" src="/img/${n}.webp?v=20" alt="">`;
const waLink = 'https://wa.me/62' + WA.slice(1), igLink = 'https://instagram.com/' + IG;
const link = (href, label, cls = '') => `<a class="${cls}" href="${href}">${label}</a>`;
const tiles = () => `<div class="tiles">${link('/sosmed', `${ikon('bagi')}<small>Ikut kami</small>Sosmed &amp; Saluran WA`, 'card')}${link('/resmi', `${ikon('aman')}<small>Cek dulu sebelum transfer</small>Nomor Admin Asli`, 'card')}</div>`;
const juara = e => e.bracket?.rounds.at(-1)[0].w;
// titik status di banner jalan. sisa 2 slot = kedip merah
const labelBanner = e => {
  if (cekPenipu(e)) return '<small class="st penuh"><i></i>PENIPU</small>';
  if (e.bracket || Date.now() >= Date.parse(e.start)) return '<small>Berjalan</small>';
  if (state(e) === 'Penuh') return '<small class="st penuh"><i></i>FULL SLOT</small>';
  if (state(e) !== 'Buka') return '<small>Ditutup</small>';
  const sisa = e.slot - active(e).length;
  return `<small class="st ${sisa <= 2 && active(e).length ? 'hampir' : ''}"><i></i>OPEN</small>`;
};
const posters = () => {
  const list = events.filter(e => !juara(e) && (state(e) !== 'Ditutup' || e.bracket || Date.now() < Date.parse(e.start) + 864e5));
  return `<div class="geser">${list.map(e => `<a href="/e/${e.id}">${e.banner ? `<img src="/banner/${e.banner}" alt="">` : ''}<span>${labelBanner(e)}${esc(e.name)}</span></a>`).join('') || `<a href="/"><span class="kosong">${ikon('trofi')}Belum ada turnamen</span></a>`}</div>`;
};
const gambarQris = e => e.qris ? `<p>Atau scan QRIS event ini:</p><img class="qris" src="/banner/${e.qris}" alt="QRIS pembayaran"><p><a href="/banner/${e.qris}" download>Simpan gambar QRIS</a></p>` : '';
// input file qris
const qrisInput = '<input type="file" name="qris" accept="image/jpeg,image/png,image/webp">';
const IKON = { syarat: '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>', aman: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4"/>', event: '<path d="M4 6h16v15H4zM8 3v5M16 3v5M12 12v6M9 15h6"/>', beranda: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>', cek: '<path d="M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5"/>',
  penipu: '<path d="M12 3 2 20h20zM12 10v4M12 17v.5"/>', admin: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>', lapor: '<path d="M4 4h16v12H9l-5 4zM8 9h8M8 12h5"/>',
  daftar: '<circle cx="9" cy="8" r="4"/><path d="M2 21c1-5 13-5 14 0M19 8v6M16 11h6"/>',
  nomor: '<path d="M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C10 21 3 14 3 5c0-1 1-2 2-2z"/>',
  tentang: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  privasi: '<path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
  user: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5c0 4 5 4 5-1a9 9 0 1 0-4 7.5"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z"/>',
  rekening: '<path d="M3 6h18v13H3zM3 10h18M7 15h4"/>',
  qris: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 19v1"/>',
  data: '<path d="M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"/>',
  mata: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  bagi: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M9 11l6-4M9 13l6 4"/>',
  jam: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
  baru: '<path d="M20 11a8 8 0 0 0-14-5L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4"/>',
  kerja: '<path d="M3 8h18v12H3zM8 8V5h8v3M3 13h18M12 12v3"/>',
  megafon: '<path d="M3 10v4h4l10 5V5L7 10zM7 14l2 6h3l-2-5M20 9v6"/>',
  trofi: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 14v4M8 20h8"/>',
  ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7v.1"/>' };
const ikon = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${IKON[n]}</svg>`;
const dok = () => `<div class="dok">${[['/', 'beranda', 'Beranda'], ['/cek', 'cek', 'Cek status'], ['/penipu', 'penipu', 'Penipu'], ['/admin', 'admin', 'Admin'], ['/lapor', 'lapor', 'Lapor']].map(([h, i, l]) => `<a href="${h}" class="${i}">${ikon(i)}<span>${l}</span></a>`).join('')}</div>`;
const tombol = (h, i, l, cls = '') => `<a class="tombol ${cls}" href="${h}">${ikon(i)}<span>${l}</span></a>`;
const menu = () => `<div class="menu">${tombol('/syarat', 'syarat', 'Syarat &amp; ketentuan')}${tombol('/aman', 'aman', 'Aman bertransaksi')}${tombol('/kerjasama', 'kerja', 'Kerja sama &amp; jasa post turnamen', 'lebar')}</div>`;
const teks = n => setting[n] || (fs.existsSync(path.join(__dirname, n + '.txt')) ? fs.readFileSync(path.join(__dirname, n + '.txt'), 'utf8') : '');
const blok = n => teks(n).replace(/\r/g, '').split(/\n\s*\n/).filter(x => x.trim()).map((x, i) => { const [h, ...r] = x.trim().split('\n'); return `<details class="card" ${i ? '' : 'open'}><summary>${esc(h)}</summary><pre>${esc(r.join('\n\n'))}</pre></details>`; }).join('');
const ticker = () => {
  const list = events.flatMap(e => active(e).map(t => ({ e, t }))).sort((a, b) => (b.t.at || 0) - (a.t.at || 0)).slice(0, 30);
  return list.length ? `<div class="jalan">${list.map(({ e, t }, i) => `<a href="/e/${e.id}" class="${i ? '' : 'on'}"><i class="${t.status}"></i><b>${esc(t.tim)}</b> ${t.status === 'Berhasil' ? 'sudah bayar' : 'menunggu cek'}<small>${esc(e.name)}</small></a>`).join('')}</div>` : '';
};
// ---- footer ----
const FOOTER = [
  ['Turnamen', [['/', 'event', 'Semua event'], ['/cek', 'cek', 'Cek status']]],
  ['Bantuan', [['/cara', 'daftar', 'Cara daftar'], ['/sosmed', 'lapor', 'Kontak'], ['/resmi', 'nomor', 'Nomor resmi'], ['/kerjasama', 'kerja', 'Kerja sama']]],
  ['Tentang', [['/tentang', 'tentang', 'Tentang'], ['/privasi', 'privasi', 'Privasi'], ['/syarat', 'syarat', 'Syarat'], ['/aman', 'aman', 'Aman transaksi']]],
];
const itemFooter = ([href, nama, label]) => `<a href="${href}">${ikon(nama)}<span>${label}</span></a>`;
const footer = () => `<footer>
<div class="merek"><img src="/img/logo.webp" alt="${SITE}"><p>Bertarung, menang, bertakhta.</p></div>
<div class="cols">${FOOTER.map(([judul, isi]) => `<div><b>${judul}</b>${isi.map(itemFooter).join('')}</div>`).join('')}</div>
<p class="akun">Akun resmi kami</p>
<nav><a href="${igLink}">${ikon('ig')}<span>Instagram @${IG}</span></a><a href="${waLink}">${ikon('nomor')}<span>WhatsApp ${WA}</span></a></nav>
</footer>`;

// ---- kebijakan privasi (isi ada di privasi.txt) ----
// antar poin dipisah baris berisi ---, baris pertama jadi judul
const bagianPrivasi = () => teks('privasi').replace(/\r/g, '').split(/^---$/m).filter(x => x.trim())
  .map(x => { const [judul, ...isi] = x.trim().split('\n'); return [judul, isi.join('\n')]; });
const IKON_PRIVASI = ['web', 'data', 'cek', 'mata', 'bagi', 'aman', 'jam', 'admin', 'daftar', 'baru', 'nomor'];
const halamanPrivasi = () => `<h1>Kebijakan Privasi</h1>
<p>Terakhir diperbarui: 25 Desember 2026. Berlaku untuk peserta, kapten tim, dan pengunjung situs.</p>
<p>Dengan mendaftar, mengunggah bukti transaksi, atau memakai layanan situs ini, kamu menyatakan sudah membaca, memahami, dan menyetujui kebijakan berikut. Tekan tiap poin untuk membukanya.</p>
${bagianPrivasi().map(([judul, isi], i) => `<details class="poin"><summary>${ikon(IKON_PRIVASI[i] || 'tentang')}<span>${i + 1}. ${esc(judul)}</span></summary><pre>${esc(isi)}</pre></details>`).join('')}`;

// ---- kerja sama & jasa post ----
const PAKET = [
  { judul: 'Kerja sama', ikon: 'kerja', intro: 'Untuk penyelenggara yang ingin menjalankan turnamen bersama KNextking Arena dengan nama kami ikut terpasang. Karena membawa nama kami, syaratnya lebih ketat.',
    poin: ['Data penyelenggara wajib lengkap dan asli: nama, Instagram, dan WhatsApp aktif.',
      'Jadwal, biaya daftar, hadiah, dan aturan disepakati sebelum turnamen diumumkan. Perubahan harus diberitahukan ke kami lebih dulu.',
      'Hadiah wajib dibayarkan penuh kepada pemenang sesuai pengumuman dan tepat waktu.',
      'Uang pendaftaran hanya diterima lewat QRIS atau rekening yang tertera di halaman event.',
      'Data peserta hanya dipakai untuk turnamen tersebut, tidak boleh dijual atau disebarkan.',
      'Nama dan logo KNextking Arena hanya dipakai untuk event yang sudah disepakati.',
      'Jika turnamen batal, biaya pendaftaran peserta wajib dikembalikan.'],
    akhir: 'Kerja sama akan DIBLACKLIST jika penyelenggara menipu, menahan atau mengurangi hadiah, membawa kabur uang pendaftaran, memalsukan bukti, mencatut nama kami, atau melanggar kesepakatan. Penyelenggara yang diblacklist tidak bisa bekerja sama lagi, dan datanya dapat dimasukkan ke daftar penipu disertai bukti.' },
  { judul: 'Jasa post turnamen', ikon: 'megafon', intro: 'Layanan promosi saja: kami membantu memposting informasi turnamen milik kamu. Kami bukan panitia, bukan penyelenggara, dan tidak memegang uang pendaftaran maupun hadiah.',
    poin: ['Kamu mengirim poster, jadwal, biaya daftar, hadiah, dan kontak penyelenggara.',
      'Isi dan kebenaran informasi sepenuhnya tanggung jawab penyelenggara.',
      'Pelaksanaan turnamen, pembayaran, dan pembagian hadiah diurus langsung antara penyelenggara dan peserta.',
      'Posting dari kami bukan jaminan bahwa turnamen tersebut aman. Peserta tetap wajib mengecek sebelum transfer.'],
    akhir: 'KNextking Arena TIDAK bertanggung jawab atas cloning atau penipuan yang terkait turnamen jasa post. Bantuan kami hanya membagikan pelaku ke daftar penipu, dan pelapor wajib membawa bukti, misalnya tangkapan layar chat, bukti transfer, dan link akun pelaku.' },
];
const halamanKerja = () => {
  const tombolWa = judul => setting.kerjasama
    ? `<a class="btn hot" href="https://wa.me/${setting.kerjasama}?text=${encodeURIComponent('Halo, saya tertarik dengan ' + judul + ' ' + SITE)}">Hubungi untuk ${judul.toLowerCase()}</a>`
    : '<p><i>Nomor kontak segera tersedia.</i></p>';
  return `<h1>Kerja sama &amp; jasa post</h1><p>Dua layanan ini berbeda. Baca dulu sebelum menghubungi kami.</p>
${PAKET.map(p => `<section class="card"><h2 class="berikon">${ikon(p.ikon)}${p.judul}</h2><p>${p.intro}</p><ul>${p.poin.map(x => `<li>${x}</li>`).join('')}</ul><p class="tegas">${p.akhir}</p>${tombolWa(p.judul)}</section>`).join('')}
${daftarMitra()}
<a class="tombol" href="/lapor">${ikon('lapor')}<span>Laporkan penipuan beserta buktinya</span></a>`;
};

// ---- mitra kerja sama & jasa post (diisi admin) ----
const MITRA = { kerja: ['Kerja sama', 'kerja'], post: ['Jasa post turnamen', 'megafon'] };
const cekMitra = m => cekPenipu({ org: { ig: m.ig, wa: m.wa } });
const fotoMitra = m => m.foto ? `<img class="pp" src="/banner/${m.foto}" alt="Logo ${esc(m.nama)}">` : `<span class="pp">${ikon(MITRA[m.jenis][1])}</span>`;
const kartuMitra = m => {
  const vonis = cekMitra(m), ig = kunciAkun(m.ig, 'instagram'), wa = kunciNomor(m.wa).slice(3);
  return `<div class="card mitra ${vonis ? 'tersegel' : ''}">${fotoMitra(m)}<div><span class="lencana">${ikon(MITRA[m.jenis][1])}${MITRA[m.jenis][0]}</span><b>${esc(m.nama)}</b><br>${esc(m.region)}
<p>${m.ig ? (!vonis && ig.startsWith('instagram:') ? `<a href="https://instagram.com/${encodeURIComponent(ig.slice(10))}" target="_blank" rel="noopener">Instagram: ${esc(m.ig)}</a>` : `Instagram: ${esc(m.ig)}`) : ''}<br>
${!vonis && wa ? `<a href="https://wa.me/${wa.replace(/^0/, '62')}" target="_blank" rel="noopener">WhatsApp: ${esc(m.wa)}</a>` : `WhatsApp: ${esc(m.wa)}`}</p></div>${vonis ? `${segel()}<p class="tegas">Cocok dengan laporan penipu. Jangan transfer.</p>` : ''}</div>`;
};
const daftarMitra = () => Object.entries(MITRA).map(([jenis, [judul, ik]]) => `<h2 class="berikon">${ikon(ik)}Daftar ${judul.toLowerCase()}</h2>${setting.mitra.filter(m => m.jenis === jenis).map(kartuMitra).join('') || '<p class="card">Belum ada.</p>'}`).join('');

const unggahFoto = (aksi, label, extra = '') => `<form method="post" action="/admin/${aksi}" enctype="multipart/form-data">${extra}<label>${label}<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" required></label><button>Upload</button></form>`;
const mitraForm = () => `<form method="post" action="/admin/mitra" enctype="multipart/form-data" class="card"><h2>Tambah mitra</h2><p>Data ini tampil ke publik. Pastikan pemiliknya sudah setuju.</p>
<label>Jenis<select name="jenis">${Object.entries(MITRA).map(([k, [j]]) => `<option value="${k}">${j}</option>`).join('')}</select></label>
<label>Nama asli<input name="nama" maxlength="80" required></label><label>Nomor WhatsApp<input type="tel" name="wa" pattern="[0-9+ -]{9,20}" required></label>
<label>Instagram (username atau link)<input name="ig" maxlength="120"></label><label>Region / kota<input name="region" maxlength="80" required></label>
<label>Foto profil / logo (opsional, maks. 3 MB)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp"></label><button>Tambahkan</button></form>
${setting.mitra.map(m => `<div class="card">${kartuMitra(m)}${unggahFoto('mitra-foto', 'Ganti foto / logo', `<input type="hidden" name="id" value="${m.id}">`)}<form method="post" action="/admin/mitra-hapus" onsubmit="return confirm('Hapus mitra ini?')"><button name="id" value="${m.id}">Hapus</button></form></div>`).join('')}
<form method="post" action="/admin/nomor-kerjasama" class="card"><label>Nomor WhatsApp untuk tombol hubungi di halaman kerja sama<input type="tel" name="nomor" value="${esc(setting.kerjasama)}" placeholder="08..."></label><button>Simpan nomor</button></form>`;

// halaman statis
const PAGES = {
  sosmed: ['Sosmed &amp; Saluran WA', `<p>${link(igLink, 'Instagram @' + IG, 'card')}${link(waLink, 'WhatsApp admin: ' + WA, 'card')}${SALURAN ? link(SALURAN, 'Saluran WhatsApp', 'card') : ''}</p>`],
  cara: ['Cara daftar', '<ol><li>Pilih event yang masih buka.</li><li>Isi data kapten, 3 pemain, dan 1 cadangan.</li><li>Kirim data, lalu bayar di halaman pembayaran dan upload bukti transaksi.</li><li>Simpan kode pendaftaran.</li><li>Cek status timmu di menu Cek status. Bukti pembayaran juga bisa diganti di sana selama belum disetujui.</li></ol>'],
  tentang: ['Tentang', `<img class="banner" src="/img/arena.webp" alt="${SITE}"><p>${SITE} adalah tempat daftar turnamen Free Fire mode Clash Squad.</p>`],

};
const CSS = `.percikan{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:7}
.percikan i{position:absolute;bottom:-10px;aspect-ratio:1;border-radius:50%;background:#ffb020;box-shadow:0 0 6px 2px #ff6a00;opacity:0;animation:percik linear infinite}
@keyframes percik{15%{opacity:.4}60%{opacity:.22}to{transform:translate(var(--geser),-85vh) scale(.3);opacity:0}}
@media(prefers-reduced-motion){.percikan{display:none}}
.menu .tombol:last-child:nth-child(odd){grid-column:1/-1}
.card.mitra{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}.mitra>div{flex:1;min-width:170px;overflow-wrap:anywhere}
.pp{width:72px;height:72px;flex:none;border-radius:50%;object-fit:cover;border:2px solid #ffb020;display:flex;align-items:center;justify-content:center;color:#ffb020}.pp svg{width:34px;height:34px}
.card.mitra>.segel{width:84px;height:84px}
.lencana{display:flex;align-items:center;gap:6px;color:#ffb020;font-size:.8rem;font-weight:700}.lencana svg{width:16px;height:16px}
.bukti{display:block;max-width:100%;max-height:320px;margin-top:10px;border-radius:10px}
.menu .lebar{grid-column:1/-1;justify-content:center}.tiles .card>svg{width:44px;height:44px;padding:9px;margin-bottom:auto;border-radius:12px;color:#ffb020;background:#ff6a001f;border:1px solid #ff6a0055}
.berikon{display:flex;align-items:center;gap:10px}.berikon svg{flex:none;color:#ffb020}.geser .kosong{display:flex;align-items:center;gap:8px}
.tegas{padding:12px;border-radius:10px;border:1px solid #e11d2e;background:#2a0d12;font-weight:600}
.pilihan span svg{display:block;margin:0 auto 4px}
@media(max-width:480px){.pilihan label{flex:1 0 40%}}
.resmi .judul,.resmi a,.resmi p{display:flex;align-items:center;gap:10px;margin:8px 0}.resmi svg{flex:none;width:34px;height:34px;padding:7px;border-radius:10px;color:#22d37a;background:#22d37a1f;border:1px solid #22d37a55}
.poin{margin:10px 0}.poin summary{display:flex;align-items:center;gap:12px;list-style:none;padding:14px;border-radius:14px;background:#211c29;border:1px solid #ff6a0066;box-shadow:0 4px 0 #7a2e0a}
.poin summary::-webkit-details-marker{display:none}.poin summary svg{flex:none;color:#ffb020}.poin summary::after{content:'+';margin-left:auto;font-size:1.4rem;color:#ffb020}
.poin[open] summary{background:linear-gradient(135deg,#ff6a00,#c4123a)}.poin[open] summary svg,.poin[open] summary::after{color:#fff}.poin[open] summary::after{content:'−'}
.poin pre{margin:10px 0 0;padding:14px;border-radius:14px;background:#17131a;overflow-wrap:anywhere}
.segel{width:120px;height:120px;flex:none;transform:rotate(-14deg)}
.card.vonis{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:16px;border-color:#e11d2e;background:#2a0d12}.vonis p{margin:6px 0;overflow-wrap:anywhere}
.card.tersegel{position:relative;border-color:#e11d2e}.tersegel>.segel{position:absolute;right:10px;top:10px;z-index:1;pointer-events:none;background:#fffd;border-radius:50%}
.org ul{list-style:none;padding:0;margin:8px 0 0}.org li{display:flex;align-items:center;gap:10px;padding:4px 0;overflow-wrap:anywhere}.org svg{flex:none;color:#ffb020}
fieldset{margin:12px 0;border:1px solid #ff6a0066;border-radius:12px}legend{color:#ffb020;font-weight:700}
.bracket{display:flex;gap:18px;overflow-x:auto;padding:10px 0}.round{display:flex;flex-direction:column;justify-content:space-around;gap:10px;min-width:190px}
.match{border:1px solid #ff6a0066;border-radius:10px;background:#17131a}.side{display:flex;justify-content:space-between;gap:8px;padding:8px 10px}.side+.side{border-top:1px solid #ffffff1f}.side.win{color:#ffb020;font-weight:800}input.skor{width:70px}
.cal .head{display:flex;justify-content:space-between;align-items:center}.days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:8px 0;text-align:center}
.days button{padding:8px 0;border-radius:8px;background:#1b1922}.days button.on{background:#ff6a00}
header img{height:64px;max-width:100%;object-fit:contain}.banner{display:block;width:100%;height:auto;border-radius:14px;margin:12px 0;border:1px solid #ff6a0066}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tiles .card{margin:0;min-height:130px;display:flex;flex-direction:column;justify-content:flex-end;font-weight:800;font-size:1.2rem;text-transform:uppercase}
.tiles small{font-size:.75rem;text-transform:none;color:#ffb020}footer{margin-top:28px;padding:18px;border-radius:18px;background:#17131a;border:1px solid #ffffff1f}
.merek{display:flex;flex-direction:column;align-items:center;text-align:center;padding-bottom:12px;border-bottom:1px solid #ffffff1f}
.merek img{width:220px;max-width:100%}.merek p{margin:6px 0 0}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:14px 0;border-bottom:1px solid #ffffff1f}.cols b{color:#ffb020;display:block;margin-bottom:8px}
.cols a{display:flex;align-items:center;gap:10px;color:#ddd;text-decoration:none;padding:5px 0;font-size:.95rem}
.cols svg{flex:none;width:34px;height:34px;padding:7px;border-radius:10px;color:#ffb020;background:#ff6a001f;border:1px solid #ff6a0055}
.cols a:hover{color:#fff}.cols a:hover svg{background:#ff6a00;color:#fff}
.akun{text-align:center}footer nav{justify-content:center}footer nav a{display:inline-flex;align-items:center;gap:8px}
@media(max-width:560px){.cols{grid-template-columns:1fr}.cols>div{display:grid;grid-template-columns:1fr 1fr;column-gap:10px}.cols b{grid-column:1/-1}}
.pose{display:block;height:200px;max-width:100%;object-fit:contain;margin:8px auto;filter:drop-shadow(0 0 6px #ff7a00aa) drop-shadow(0 0 20px #ff6a0066)}
.hero{display:flex;align-items:center;gap:12px;border-radius:18px;padding:12px 16px 0;margin-top:12px;background:linear-gradient(120deg,#c4123a,#ff6a00 60%,#1b1922)}
.hero div{flex:1}.hero h1{margin:0 0 8px;font-size:clamp(1.6rem,7vw,2.8rem)}.hero img{height:clamp(150px,40vw,260px);margin:0;animation:naik 3s ease-in-out infinite alternate}
@keyframes naik{to{transform:translateY(-8px)}}@media(prefers-reduced-motion){.hero img{animation:none}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;color:#fff;font:16px/1.5 system-ui,sans-serif;
background:radial-gradient(circle at 0 10%,#7a2e0a,transparent 40%),radial-gradient(circle at 100% 80%,#3b1d6e,transparent 40%),#0c0b10}
main{max-width:760px;margin:auto;padding:16px}a{color:#ffb020}h1{font-style:italic;line-height:1.1}
nav{display:flex;gap:8px;flex-wrap:wrap}nav a,.btn,button{padding:9px 16px;border-radius:99px;border:1px solid #ffffff26;background:#1b1922;color:#fff;text-decoration:none;font:600 .95rem system-ui;cursor:pointer;display:inline-block}
.hot,button{background:linear-gradient(135deg,#ff6a00,#c4123a)}.card{display:block;color:#fff;text-decoration:none;background:linear-gradient(135deg,#1b1922,#2a2330);border:1px solid #ffffff1f;border-radius:14px;padding:16px;margin:12px 0}
a.card:hover{border-color:#ffb020}.tag{float:right;padding:2px 10px;border-radius:99px;background:#555;font-size:.8rem}.Buka,.Berhasil{background:#127a45}.Penuh,.Ditolak{background:#a3152f}
.bar{height:8px;background:#000;border-radius:9px;overflow:hidden}.bar i{display:block;height:100%;background:#ffb020}
label{display:block;margin:8px 0}input,textarea,select{width:100%;padding:10px;border-radius:8px;border:1px solid #ffffff33;background:#0c0b10;color:#fff;font:inherit}
.cd{font:800 1.6rem system-ui;color:#ffb020}pre{white-space:pre-wrap;font:inherit}.scroll{overflow-x:auto}td,th{padding:6px 10px;border-bottom:1px solid #ffffff26;text-align:left;white-space:nowrap}
nav a,.btn,button{position:relative;overflow:hidden;transition:transform .15s,filter .15s}
nav a:hover,.btn:hover,button:hover{filter:brightness(1.2);transform:translateY(-2px)}
nav a:active,.btn:active,button:active,a.card:active{transform:scale(.94)}
a.card{transition:transform .15s,border-color .15s}
.riak{position:absolute;border-radius:50%;background:#fff6;pointer-events:none;transform:scale(0);animation:riak .5s ease-out forwards}
@keyframes riak{to{transform:scale(1);opacity:0}}
.muncul{animation:muncul .6s ease-out backwards}.tunggu{opacity:0}
@keyframes muncul{from{opacity:0;transform:translateY(32px)}}
.progres{position:fixed;top:0;left:0;height:4px;width:100%;background:#ffb020;transform-origin:0 0;transform:scaleX(0);z-index:9}
@media(prefers-reduced-motion){.riak{display:none}.muncul{animation:none}nav a,.btn,button,a.card{transition:none}}
@view-transition{navigation:auto}
::view-transition-old(root){animation:.3s ease both pudar}
::view-transition-new(root){animation:.4s ease both pudar reverse}
@keyframes pudar{to{opacity:0;filter:blur(8px)}}
.intro{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:#0c0b10;pointer-events:none;animation:tutup .5s 1.3s ease-in forwards}
.intro img{width:min(70vw,360px);animation:zoom .9s cubic-bezier(.2,.8,.2,1) backwards}
@keyframes zoom{from{transform:scale(.7);opacity:0}}
@keyframes tutup{to{opacity:0;visibility:hidden}}
.atas{display:grid;grid-template-columns:1.3fr 1fr;gap:10px}.atas .tiles{grid-template-columns:1fr}
.geser{position:relative;overflow:hidden;touch-action:pan-y;border-radius:14px;background:#17131a;border:1px solid #ff6a0066;min-width:0;min-height:270px}
.geser a{position:absolute;inset:0;display:flex;align-items:flex-end;color:#fff;text-decoration:none;opacity:0;visibility:hidden;transform:translateX(24px);transition:opacity .8s ease,transform .8s ease,visibility .8s}
.geser a.on{opacity:1;visibility:visible;transform:none}
.geser img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;-webkit-user-drag:none}
.geser span{position:relative;width:100%;padding:10px;font-weight:800;background:linear-gradient(transparent,#000d)}
.geser small{display:block;color:#ffb020}
.jalan{position:relative;height:44px;margin-top:12px;border-radius:12px;background:#17131a;border:1px solid #ffffff1f}
.jalan a{position:absolute;inset:0;display:flex;align-items:center;gap:8px;padding:0 14px;color:#fff;text-decoration:none;white-space:nowrap;overflow:hidden;opacity:0;visibility:hidden;filter:blur(8px);transition:opacity .6s,filter .6s,visibility .6s}
.jalan a.on{opacity:1;visibility:visible;filter:none}.jalan b{color:#ffb020;overflow:hidden;text-overflow:ellipsis}.jalan small{margin-left:auto;overflow:hidden;text-overflow:ellipsis}
.jalan i{flex:none;width:10px;height:10px;border-radius:50%;background:#ffb020}.jalan i.Berhasil{background:#22d37a}
.awas{display:flex;justify-content:center;align-items:center;position:relative;margin:12px 0;padding:18px 48px 14px;border-radius:14px;color:#fff;font-weight:800;text-decoration:none;background:repeating-linear-gradient(135deg,#f5c400 0 12px,#111 12px 24px) top/100% 5px no-repeat,linear-gradient(90deg,#17131a 60%,#5a1018)}
.awas i{position:absolute;right:14px;width:28px;height:28px;border-radius:50%;background:#e11d2e;border:2px solid #fff;text-align:center;line-height:24px;font-style:normal}
.qris{display:block;width:min(100%,320px);margin:auto;border-radius:12px;background:#fff;padding:8px}
.dok{position:fixed;z-index:8;left:8px;right:8px;bottom:8px;display:flex;justify-content:space-around;gap:4px;padding:6px;border-radius:20px;background:#17131af2;border:1px solid #ffffff1f}
.dok a{flex:1;display:flex;flex-direction:column;align-items:center;padding:7px 2px;border-radius:14px;color:#ddd;text-decoration:none;font-size:.72rem;font-weight:700;transition:transform .15s,background .3s}
.dok a.on,.dok a.lapor{background:linear-gradient(135deg,#ff8a00,#e85d00);color:#fff}.dok a:active{transform:scale(.92)}
body{padding-bottom:84px}
@media(min-width:1000px){.dok{left:calc(50% - 480px);right:auto;bottom:auto;top:50%;transform:translateY(-50%);flex-direction:column;width:84px}body{padding-bottom:0}}
.btn,button,nav a{border-radius:12px;border-color:#ffffff40;box-shadow:0 3px 0 #0009}
.menu{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}
.tombol{display:flex;align-items:center;gap:10px;padding:14px;border-radius:14px;color:#fff;text-decoration:none;font-weight:700;background:#211c29;border:1px solid #ff6a0066;box-shadow:0 4px 0 #7a2e0a}
.tombol svg{flex:none;color:#ffb020}.tombol.aktif{background:linear-gradient(135deg,#ff6a00,#c4123a)}.tombol.aktif svg{color:#fff}.tombol:active{transform:translateY(3px);box-shadow:none}
.kilau{position:relative;overflow:hidden}.kilau::after{content:'';position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;background:radial-gradient(100px circle at var(--x,50%) var(--y,50%),#ffffff40,transparent 70%)}.kilau:hover::after,.kilau:active::after{opacity:1}
.pose.kecil{height:110px;margin:0}.hero .pose.kecil{height:130px}
.bahaya{display:flex;gap:8px;align-items:center;padding:14px;border-radius:16px;background:repeating-linear-gradient(135deg,#f5c400 0 12px,#111 12px 24px) top/100% 6px no-repeat,linear-gradient(120deg,#4a0b14,#1b0a0d)}.bahaya>div:first-child{flex:1}
.pilihan{display:flex;flex-wrap:wrap;gap:6px}.pilihan label{flex:1;margin:6px 0}.pilihan input{position:absolute;opacity:0}.pilihan span{display:block;text-align:center;padding:8px;border-radius:10px;background:#0c0b10}.pilihan :checked+span{background:#ffb020;color:#111;font-weight:700}.pilihan :focus-visible+span{outline:2px solid #fff}
.resmi{border-color:#22d37a66;background:#10231a}.lapor-besar{background:linear-gradient(135deg,#ff8a00,#e85d00)}summary{cursor:pointer;font-weight:700}
/* titik status */
.st i{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:50%;background:#22d37a;box-shadow:0 0 8px #22d37a}
.st.penuh i,.st.hampir i{background:#ff2b2b;box-shadow:0 0 8px #ff2b2b}.st.hampir i{animation:kedip 2s ease-in-out infinite}
@keyframes kedip{50%{opacity:.15}}
@media(prefers-reduced-motion){.st.hampir i{animation:none}}
@media(prefers-reduced-motion){@view-transition{navigation:none}.intro{display:none}.geser a,.jalan a{transition:none}}`;
const FX = `document.addEventListener('pointerdown',e=>{const el=e.target.closest('nav a,.btn,button');if(!el)return;
const r=el.getBoundingClientRect(),d=Math.max(r.width,r.height)*2,i=document.createElement('span');i.className='riak';
i.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
el.append(i);setTimeout(()=>i.remove(),500)});
if('IntersectionObserver' in window){const io=new IntersectionObserver(list=>list.forEach(x=>{if(!x.isIntersecting)return;
x.target.classList.replace('tunggu','muncul');io.unobserve(x.target)}));
document.querySelectorAll('main .card,main h2,main footer').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add('tunggu');io.observe(el)}})}
const p=document.createElement('div');p.className='progres';document.body.append(p);
const geser=()=>{const h=document.documentElement.scrollHeight-innerHeight;p.style.transform='scaleX('+(h>0?scrollY/h:0)+')'};
addEventListener('scroll',geser,{passive:true});geser();
if(location.pathname==='/'){let sudah=false;try{sudah=sessionStorage.getItem('intro');sessionStorage.setItem('intro','1')}catch(e){}
if(!sudah){const o=document.createElement('div');o.className='intro';const g=new Image();g.src='/img/logo.webp';g.alt='';o.append(g);document.body.append(o);setTimeout(()=>o.remove(),1900)}}
const KILAU='.tombol,.btn,button:not(.days button),.dok a';
document.querySelectorAll(KILAU).forEach(el=>el.classList.add('kilau'));
['pointerdown','pointermove'].forEach(n=>document.addEventListener(n,e=>{const el=e.target.closest('.kilau');if(!el)return;const r=el.getBoundingClientRect();
el.style.setProperty('--x',e.clientX-r.left+'px');el.style.setProperty('--y',e.clientY-r.top+'px')},{passive:true}));
const diam=matchMedia('(prefers-reduced-motion: reduce)').matches,akar=document.documentElement;

document.querySelectorAll('.dok a').forEach(a=>{if(a.pathname===location.pathname)a.classList.add('on')});
document.querySelectorAll('.geser,.jalan').forEach(g=>{const l=g.children;let n=0,tahan=0,x=null,geserkan=false;if(!l.length)return;l[0].classList.add('on');if(l.length<2)return;
const ke=k=>{l[n].classList.remove('on');n=(k+l.length)%l.length;l[n].classList.add('on')};
setInterval(()=>{if(!diam&&!document.hidden&&Date.now()-tahan>4000)ke(n+1)},3000);
if(!g.classList.contains('geser'))return;
g.addEventListener('pointerdown',e=>{x=e.clientX;tahan=Date.now();geserkan=false});
g.addEventListener('pointerup',e=>{if(x===null)return;const d=e.clientX-x;x=null;if(Math.abs(d)>40){geserkan=true;ke(n+(d<0?1:-1))}});
g.addEventListener('click',e=>{if(geserkan)e.preventDefault()},true);
g.addEventListener('dragstart',e=>e.preventDefault())})`;
const CAL = `document.querySelectorAll('[data-cal]').forEach(box=>{
const out=box.querySelector('input[type=hidden]'),time=box.querySelector('input[type=time]'),grid=box.querySelector('.days'),
title=box.querySelector('.head b'),info=box.querySelector('.pilih'),view=new Date();view.setDate(1);let day='';
const two=n=>String(n).padStart(2,'0');
const set=()=>{out.value=day&&time.value?day+'T'+time.value:'';info.textContent=day?'Dipilih: '+day.split('-').reverse().join('-')+' jam '+time.value:'Belum pilih tanggal'};
const draw=()=>{const y=view.getFullYear(),m=view.getMonth();title.textContent=view.toLocaleDateString('id-ID',{month:'long',year:'numeric'});grid.textContent='';
['Min','Sen','Sel','Rab','Kam','Jum','Sab'].forEach(h=>{const x=document.createElement('small');x.textContent=h;grid.append(x)});
for(let i=0;i<view.getDay();i++)grid.append(document.createElement('span'));
for(let d=1;d<=new Date(y,m+1,0).getDate();d++){const b=document.createElement('button'),val=y+'-'+two(m+1)+'-'+two(d);b.type='button';b.textContent=d;
if(val===day)b.className='on';b.onclick=()=>{day=val;set();draw()};grid.append(b)}};
box.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{view.setMonth(view.getMonth()+Number(b.dataset.step));draw()});
time.onchange=set;
box.closest('form').addEventListener('submit',e=>{if(!out.value){e.preventDefault();alert('Pilih tanggal dan jam: '+box.dataset.label)}});
draw()});`;
const JS = `document.querySelectorAll('[data-end]').forEach(el=>{const t=()=>{let s=Math.max(0,(Date.parse(el.dataset.end)-Date.now())/1000|0);
el.textContent=s?(s/86400|0)+' hari '+(s/3600%24|0)+' jam '+(s/60%60|0)+' mnt '+s%60+' dtk':'Pendaftaran ditutup'};t();setInterval(t,1000)})`;



//// kirim html ke browser
function send(res, body, code = 200, headers = {}) {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(SITE)}</title><style>${CSS}</style><main>
<header><a href="/"><img src="/img/logo.webp" alt="${SITE}"></a></header>${body}${footer()}</main>${dok()}<script>${JS};${CAL};${FX}</script></html>`);
}
const go = (res, to) => { res.writeHead(303, { Location: to }); res.end(); };
const tag = s => `<span class="tag ${s}">${s}</span>`;
const bar = e => `<div class="bar"><i style="width:${Math.min(100, active(e).length / e.slot * 100)}%"></i></div><small>${active(e).length}/${e.slot} slot terisi</small>`;
const linkOk = x => /^https:\/\/\S+$/i.test(x = String(x || '').trim()) ? x : '';
const grupBtn = e => e.grup && !cekPenipu(e) ? `<p><a class="btn hot" href="${esc(e.grup)}" target="_blank" rel="noopener">Gabung grup info turnamen</a></p>` : '';
const grupInput = (val = '') => `<label>Link grup info turnamen (opsional, diawali https://)<input type="url" name="grup" value="${esc(val)}" placeholder="https://chat.whatsapp.com/..."></label>`;
const info = e => `Clash Squad | Main: ${date(e.start)}<br>Biaya: ${esc(e.fee)}<br>Hadiah:<br>${esc(e.prize).replace(/\r?\n/g, '<br>')}`;
const input = (name, label, v, extra = '', type = 'text') => `<label>${esc(label)}<input type="${type}" name="${name}" value="${esc(v.get(name))}" required maxlength="80" ${extra}></label>`;

const proofInput = () => `<label>Upload bukti transaksi (JPG, PNG, atau WEBP, maks. 3 MB)<input type="file" name="bukti" accept="image/jpeg,image/png,image/webp" required
onchange="this.setCustomValidity(this.files[0] && this.files[0].size > 3145728 ? 'Ukuran maksimal 3 MB' : '')"></label>`;

// halaman bayar
function halamanBayar(e, t) {
  const vonis = cekPenipu(e);
  if (vonis) return `<h1>Pembayaran diblokir</h1>${peringatan(vonis)}`;
  const form = canUpload(e, t) ? `<form method="post" action="/cek" enctype="multipart/form-data" class="card"><input type="hidden" name="code" value="${t.code}">${proofInput()}<button>Kirim bukti</button></form>` : `<p class="card">Bukti untuk tim ini sudah tidak bisa diubah. <a href="/cek?code=${t.code}">Cek status</a></p>`;
  return `<h1>Pembayaran</h1><div class="card"><p>Tim <b>${esc(t.tim)}</b><br>${esc(e.name)}</p><p>Simpan kode ini:</p><div class="cd">${t.code}</div></div>
<div class="card"><p>Biaya: ${esc(e.fee)}<br>Bayar ke: ${esc(e.pay || 'tanyakan admin via WhatsApp ' + WA)}</p>${gambarQris(e)}</div>${form}`;
}

// halaman player (form daftar ada disini)
function halamanEvent(e, v = new URLSearchParams(), error = '') {
  const vonis = cekPenipu(e);
  const form = vonis ? '' : state(e) !== 'Buka' ? `<div class="card">${pose('santai')}<p style="text-align:center">Pendaftaran ${state(e).toLowerCase()}.</p></div>` : `<h2>Formulir pendaftaran</h2>${error && `<p class="card Ditolak">${esc(error)}</p>`}
<form method="post" enctype="multipart/form-data"><div class="card"><b>Nama tim</b>${input('tim', 'Tulis nama tim', v, 'placeholder="Contoh: Raja Arena"')}</div><div class="card">${input('wa', 'WhatsApp kapten', v, 'pattern="[0-9]{9,15}"', 'tel')}
${e.extra.map((q, i) => input('x' + i, q, v)).join('')}</div>
<div class="card"><b>Rekening hadiah (jika tim menang)</b>${input('bank', 'Nama bank atau e-wallet', v)}${input('rek', 'Nomor rekening atau e-wallet', v, 'inputmode="numeric" pattern="[0-9]{6,20}"')}${input('an', 'Atas nama', v)}</div>
${ROLES.map((r, i) => `<div class="card"><b>${r}</b>${FIELDS.map(([k, l]) => input(k + i, l, v, k === 'id' ? 'inputmode="numeric" pattern="[0-9]{6,15}"' : '')).join('')}</div>`).join('')}
<p>Biaya: ${esc(e.fee)}</p><button>Kirim pendaftaran</button></form>`;
  return `${vonis ? peringatan(vonis) : ''}${tampilBanner(e)}<a class="btn hot" href="/bagan/${e.id}">Lihat bagan &amp; skor</a><div class="card">${tag(state(e))}<h1>${esc(e.name)}</h1><p>${info(e)}</p><div class="cd" data-end="${e.close}"></div>${bar(e)}${grupBtn(e)}</div>
${tampilOrg(e)}
<div class="card">${pose('tegas')}<b>Aturan</b><pre>${esc(e.rules)}</pre></div>
<div class="card"><b>Tim terdaftar</b>${active(e).map(t => `<div>${esc(t.tim)} (${t.status})</div>`).join('') || '<div>Belum ada. Jadilah yang pertama.</div>'}</div>${form}`;
}

const proofType = b => b && b.length <= 3145728 ? imageType(b) : '';
function simpenBukti(t, proof, ext) {
  const old = t.bukti;
  t.bukti = crypto.randomBytes(8).toString('hex') + '.' + ext;
  fs.writeFileSync(path.join(BUKTI, t.bukti), proof);
  if (old) fs.rmSync(path.join(BUKTI, old), { force: true });
}
// Tim Ditolak hanya boleh kirim ulang kalau slot masih ada dan nama/ID belum dipakai tim lain.
const canUpload = (e, t) => !cekPenipu(e) && (t.status === 'Menunggu' || (t.status === 'Ditolak' && state(e) === 'Buka'
  && !active(e).some(o => o.tim.toLowerCase() === t.tim.toLowerCase() || o.players.some(p => t.players.some(q => q.id === p.id)))));
function reupload(e, t, proof) {
  if (!canUpload(e, t)) return 'Bukti untuk tim ini tidak bisa diubah. Hubungi admin.';
  const ext = proofType(proof);
  if (!ext) return 'Upload bukti transaksi berupa gambar, maksimal 3 MB.';
  simpenBukti(t, proof, ext);
  t.status = 'Menunggu'; save();
  return '';
}

// proses daftar tim
function daftarin(e, v) {
  if (cekPenipu(e)) return { error: 'Pendaftaran diblokir: penyelenggara cocok dengan laporan penipu.' };
  if (state(e) !== 'Buka') return { error: 'Pendaftaran sudah tidak dibuka.' };
  const get = k => (v.get(k) || '').trim().slice(0, 80);
  const t = { code: crypto.randomBytes(4).toString('hex').toUpperCase(), status: 'Menunggu', tim: get('tim'), wa: get('wa'), bank: get('bank'), rek: get('rek'), an: get('an'),
    extra: e.extra.map((_, i) => get('x' + i)), players: ROLES.map((_, i) => Object.fromEntries(FIELDS.map(([k]) => [k, get(k + i)]))) };
  if (!t.tim || !t.wa || t.extra.includes('') || t.players.some(p => FIELDS.some(([k]) => !p[k]))) return { error: 'Semua kolom wajib diisi.' };
  if (!t.bank || !t.an || !/^\d{6,20}$/.test(t.rek)) return { error: 'Lengkapi rekening hadiah. Nomornya angka 6-20 digit.' };
  const ids = t.players.map(p => p.id);
  if (ids.some(id => !/^\d{6,15}$/.test(id)) || new Set(ids).size < ids.length) return { error: 'ID harus angka 6-15 digit dan tidak boleh sama.' };
  if (active(e).some(o => o.tim.toLowerCase() === t.tim.toLowerCase() || o.players.some(p => ids.includes(p.id)))) return { error: 'Nama tim atau ID sudah terdaftar di event ini.' };
  t.at = Date.now();
  e.teams.push(t); save();
  return { t };
}

const calendar = (name, label, time) => `<div class="cal" data-cal data-label="${label}"><p><b>${label}</b></p><input type="hidden" name="${name}">
<div class="head"><button type="button" data-step="-1" aria-label="Bulan sebelumnya">&lt;</button><b></b><button type="button" data-step="1" aria-label="Bulan berikutnya">&gt;</button></div>
<div class="days"></div><label>Jam<input type="time" value="${time}" required></label><p class="pilih">Belum pilih tanggal</p></div>`;

// folder gambar banner + qris. JANGAN DIHAPUS
const BANNER = path.join(__dirname, 'banner'); fs.mkdirSync(BANNER, { recursive: true });
async function simpenGambar(file, folder = BANNER) {
  if (!file || !file.size) return '';
  const buf = Buffer.from(await file.arrayBuffer()), ext = buf.length <= 3145728 ? imageType(buf) : '';
  if (!ext) throw new Error('Banner tidak valid');
  const name = crypto.randomBytes(8).toString('hex') + '.' + ext;
  fs.writeFileSync(path.join(folder, name), buf);
  return name;
}
if (setting.qris) { // QRIS lama disalin ke tiap event berbayar
  for (const e of events) if (!e.qris && !free(e)) try { const n = crypto.randomBytes(8).toString('hex') + path.extname(setting.qris); fs.copyFileSync(path.join(BANNER, setting.qris), path.join(BANNER, n)); e.qris = n; } catch (x) { console.error(x); }
  setting.qris = ''; save(); simpanSetting();
}
const tampilBanner = e => e.banner ? `<img class="banner" src="/banner/${e.banner}" alt="">` : '';
const fileInput = '<input type="file" name="banner" accept="image/jpeg,image/png,image/webp">';
const real = c => c && c !== 'BYE';
const teamName = (e, c) => c === 'BYE' ? 'Bye' : e.teams.find(t => t.code === c)?.tim || 'Menunggu';
const roundName = (r, n) => ['Final', 'Semifinal', 'Perempat final'][n - 1 - r] || 'Babak ' + (r + 1);


/* ===== BAGAN ===== */
function place(br, r, i, code) { const next = br.rounds[r + 1]?.[i >> 1]; if (next) next[i % 2 ? 'b' : 'a'] = code; }
function clear(br, r, i) {
  const m = br.rounds[r][i];
  m.sa = m.sb = null;
  if (!m.w) return;
  m.w = '';
  if (br.rounds[r + 1]) { place(br, r, i, ''); clear(br, r + 1, i >> 1); }
}
const played = br => br.rounds.some(r => r.some(m => m.sa != null));
// acak tim
function draw(e) {
  const list = e.teams.filter(t => t.status === 'Berhasil').map(t => t.code);
  if (list.length < 2 || (e.bracket && played(e.bracket))) return;
  for (let i = list.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  let order = [1];
  while (order.length < list.length) order = order.flatMap(n => [n, order.length * 2 + 1 - n]);
  const rounds = [];
  for (let n = order.length / 2; n >= 1; n /= 2) rounds.push(Array.from({ length: n }, () => ({ a: '', b: '', w: '', sa: null, sb: null })));
  const br = { at: new Date().toISOString(), no: (e.bracket?.no || 0) + 1, rounds };
  rounds[0].forEach((m, i) => {
    [m.a, m.b] = [order[2 * i], order[2 * i + 1]].map(n => list[n - 1] || 'BYE');
    if (m.a === 'BYE' || m.b === 'BYE') { m.w = m.a === 'BYE' ? m.b : m.a; place(br, 0, i, m.w); }
  });
  e.bracket = br;
}
function setScore(e, r, i, sa, sb) {
  const m = e.bracket?.rounds[r]?.[i];
  if (!m || !real(m.a) || !real(m.b) || !(sa >= 0 && sb >= 0 && sa <= 99 && sb <= 99) || sa === sb) return;
  clear(e.bracket, r, i);
  Object.assign(m, { sa, sb, w: sa > sb ? m.a : m.b });
  place(e.bracket, r, i, m.w);
}
function bracketPage(e) {
  const br = e.bracket;
  if (!br) return `<h1>Bagan ${esc(e.name)}</h1><p class="card">Bagan belum diundi.</p>`;
  const champ = br.rounds.at(-1)[0].w;
  const side = (m, c, score) => `<div class="side ${m.w && m.w === c ? 'win' : ''}"><span>${esc(teamName(e, c))}</span><b>${score ?? '-'}</b></div>`;
  return `<h1>Bagan ${esc(e.name)}</h1><p>Diundi acak oleh sistem pada ${date(br.at)} (undian ke-${br.no}).</p>${champ ? `<div class="card"><div class="cd">Juara: ${esc(teamName(e, champ))}</div>${pose('takhta')}</div>` : ''}
<div class="bracket">${br.rounds.map((r, i) => `<div class="round"><b>${roundName(i, br.rounds.length)}</b>${r.map(m => `<div class="match">${side(m, m.a, m.sa)}${side(m, m.b, m.sb)}</div>`).join('')}</div>`).join('')}</div>`;
}
const cekQris = e => !e.qris ? 'gambar QRIS belum di-upload.' : !fs.existsSync(path.join(BANNER, e.qris)) ? 'file gambarnya hilang dari folder banner, upload ulang.'
  : free(e) ? `biaya event tertulis "${esc(e.fee)}" (gratis).` : state(e) !== 'Buka' ? `pendaftaran ${state(e).toLowerCase()} (cek tanggal tutup, slot, dan bagan).` : '';
function adminBagan(e) {
  const hidden = `<input type="hidden" name="id" value="${e.id}">`;
  const matches = (e.bracket?.rounds || []).flatMap((r, ri) => r.map((m, i) => !real(m.a) || !real(m.b) ? '' : `<form method="post" action="/admin/score">${hidden}<input type="hidden" name="r" value="${ri}"><input type="hidden" name="i" value="${i}">
<p>${roundName(ri, e.bracket.rounds.length)}: ${esc(teamName(e, m.a))} <input class="skor" type="number" name="sa" min="0" max="99" value="${m.sa ?? ''}" required> vs <input class="skor" type="number" name="sb" min="0" max="99" value="${m.sb ?? ''}" required> ${esc(teamName(e, m.b))} <button>Simpan skor</button></p></form>`)).join('');
  const champ = e.teams.find(t => t.code === e.bracket?.rounds.at(-1)[0].w);
  return `<h3>Bagan</h3>${e.bracket && played(e.bracket) ? '<p>Undian dikunci karena skor sudah ada.</p>' : `<form method="post" action="/admin/draw" onsubmit="return confirm('Undi bagan? Pendaftaran akan ditutup.')">${hidden}<button>${e.bracket ? 'Acak ulang' : 'Acak bagan'}</button></form><small>Hanya tim berstatus Berhasil (minimal 2).</small>`}
<p><a href="/bagan/${e.id}">Lihat bagan</a></p>${matches}${champ ? `<p class="card Berhasil">Juara: ${esc(champ.tim)}. Kirim hadiah ke ${esc(champ.bank)} ${esc(champ.rek)} a.n. ${esc(champ.an)}</p>` : ''}
${cekPenipu(e) ? peringatan(cekPenipu(e)) : ''}
<form method="post" action="/admin/penyelenggara">${hidden}${orgInput(e.org)}<button>Simpan penyelenggara</button></form>
<form method="post" action="/admin/edit" enctype="multipart/form-data">${hidden}<label>Hadiah<textarea name="prize" rows="5" required>${esc(e.prize)}</textarea></label>${grupInput(e.grup)}<button>Simpan hadiah &amp; link grup</button></form>
<form method="post" action="/admin/gambar" enctype="multipart/form-data">${hidden}<p><b>Banner &amp; QRIS event</b></p>
${e.banner ? tampilBanner(e) : '<p>Banner belum ada.</p>'}<label>Ganti banner event (maks. 3 MB)${fileInput}</label>
${gambarQris(e) || '<p>QRIS belum ada.</p>'}<p class="card ${cekQris(e) ? 'Ditolak' : 'Berhasil'}">${cekQris(e) ? 'QRIS TIDAK tampil ke player: ' + cekQris(e) : 'QRIS tampil ke player.'}</p><label>Ganti QRIS event ini (maks. 3 MB)${qrisInput}</label><button>Simpan banner &amp; QRIS</button></form>`;
}
const JENIS = ['Username', 'Nomor', 'Website', 'Rekening'];
// percikan api tipis, hanya di halaman admin
const percikan = () => `<div class="percikan" aria-hidden="true">${Array.from({ length: 22 }, (_, i) =>
  `<i style="left:${(i * 37) % 100}%;width:${3 + i % 3}px;animation-duration:${7 + i % 6}s;animation-delay:-${(i * 1.7) % 11}s;--geser:${(i % 5 - 2) * 18}px"></i>`).join('')}</div>`;
const adminMenu = m => `${percikan()}<div class="hero"><div><h1>Admin</h1></div>${pose('takhta', 'kecil')}</div><div class="menu">${[['daftar', 'cek', 'Pendaftar &amp; bagan'], ['event', 'event', 'Buat event'], ['penipu', 'penipu', 'Laporan penipu / clone'], ['syarat', 'syarat', 'Edit syarat'], ['mitra', 'kerja', 'Kerja sama &amp; jasa post']].map(([k, i, l]) => tombol('/admin?m=' + k, i, l, k === m ? 'aktif' : '')).join('')}</div>`;
const penipuForm = () => `<form method="post" action="/admin/penipu" enctype="multipart/form-data" class="card"><h2>Tambah penipu / clone</h2><p>Cek buktinya dulu. Data ini tampil ke publik, kecuali foto KTP / KK.</p><label>Jenis<select name="jenis">${JENIS.map(j => `<option>${j}</option>`).join('')}</select></label><label>Nama atau akun<input name="nama" required></label><label>Username, nomor, website, atau rekening<input name="kontak" required></label><label>Keterangan<textarea name="ket"></textarea></label><label>Foto bukti, TAMPIL KE PUBLIK (screenshot chat, bukti transfer, profil pelaku; sensor data orang lain)<input type="file" name="bukti_publik" accept="image/jpeg,image/png,image/webp"></label><label>Foto KTP / KK, HANYA ADMIN yang bisa lihat<input type="file" name="identitas" accept="image/jpeg,image/png,image/webp"></label><button>Tambahkan</button></form>
${setting.penipu.map(p => `<form method="post" action="/admin/penipu-hapus" class="card"><b>${esc(p.nama)}</b> ${esc(p.kontak)} ${p.identitas ? `<a href="/admin/bukti/${p.identitas}" target="_blank">Lihat KTP / KK</a>` : ''} <button name="id" value="${p.id}">Hapus</button></form>`).join('')}
<form method="post" action="/admin/nomor" class="card"><label>Nomor WhatsApp penerima laporan<input type="tel" name="nomor" value="${esc(setting.lapor)}" placeholder="08..."></label><button>Simpan nomor</button></form>`;
const syaratForm = () => `<form method="post" action="/admin/syarat" class="card"><p>Pisahkan tiap bagian dengan satu baris kosong. Baris pertama jadi judul.</p><label>Syarat &amp; ketentuan<textarea name="syarat" rows="14">${esc(teks('syarat'))}</textarea></label><label>Peserta &amp; pengelola saat bertransaksi<textarea name="aman" rows="10">${esc(teks('aman'))}</textarea></label><button>Simpan syarat</button></form>`;
const newForm = () => { const v = new URLSearchParams(); return `<h2>Buat event</h2><form method="post" action="/admin/new" enctype="multipart/form-data" class="card"><label>Banner event (maks. 3 MB)${fileInput}</label>
${input('name', 'Nama event', v)}
${grupInput()}
${orgInput()}
${calendar('close', 'Pendaftaran ditutup (WIB)', '23:59')}${calendar('start', 'Jadwal main (WIB)', '19:00')}
${input('slot', 'Jumlah slot tim', v, 'min="1"', 'number')}<label>Hadiah (boleh banyak, satu per baris)<textarea name="prize" rows="5" required></textarea></label>${input('fee', 'Biaya daftar (tulis Gratis jika tanpa biaya)', v)}<label>Tujuan pembayaran (bank atau e-wallet, nomor, atas nama)<input name="pay" maxlength="120"></label>
<label>QRIS event ini (maks. 3 MB)${qrisInput}</label>
<label>Aturan<textarea name="rules" rows="4"></textarea></label><label>Pertanyaan tambahan khusus event ini (opsional, satu per baris)<textarea name="extra"></textarea></label><button>Buat event</button></form>`; };


// buat export csv
const rows = e => [['Kode', 'Status', 'Tim', 'WA', 'Bank/E-wallet', 'No. rekening', 'Atas nama', ...e.extra, 'Posisi', ...FIELDS.map(f => f[1])],
  ...e.teams.flatMap(t => t.players.map((p, i) => [t.code, t.status, t.tim, t.wa, t.bank || '', t.rek || '', t.an || '', ...t.extra, ROLES[i], ...FIELDS.map(([k]) => p[k])]))];
const csv = x => '"' + String(x).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""') + '"';
const readBody = req => new Promise((ok, fail) => { let d = '';
  req.on('data', c => { d += c; if (d.length > 30000) { fail(new Error('Terlalu besar')); req.destroy(); } });
  req.on('end', () => ok(new URLSearchParams(d))); req.on('error', fail); });
async function bacaUpload(req, max = 4e6) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw new Error('Terlalu besar'); chunks.push(c); }
  return new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type'] } }).formData();
}
const hash = s => crypto.createHash('sha256').update(s).digest();
const isAdmin = req => crypto.timingSafeEqual(hash(Buffer.from((req.headers.authorization || '').split(' ')[1] || '', 'base64').toString()), hash('admin:' + PASSWORD));

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), [, a = '', b = '', c = ''] = url.pathname.split('/'), post = req.method === 'POST';
    if (a === 'img') {
      if (!['logo', 'banner', 'arena', 'sorak', 'santai', 'tegas', 'peace', 'pikir', 'jempol', 'tanya', 'kaget', 'takhta', 'bendera', 'laptop', 'marah', 'warning'].some(n => b === n + '.webp')) return send(res, 'Tidak ada.', 404);
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=86400' });
      return res.end(fs.readFileSync(path.join(__dirname, 'img', b)));
    }
    if (!a) {
      const list = events;
      return send(res, `${ticker()}<img class="banner" src="/img/banner.webp" alt="${SITE}, Instagram ${IG}, WhatsApp ${WA}"><div class="atas">${posters()}${tiles()}</div>${menu()}<a class="awas" href="/penipu">LIST PENIPU &amp; CLONE <i>!</i></a><h2 class="berikon">${ikon('trofi')}Event turnamen</h2>${list.map(e => `<a class="card ${cekPenipu(e) ? 'tersegel' : ''}" href="/e/${e.id}">${cekPenipu(e) ? segel() : ''}${tampilBanner(e)}${tag(state(e))}<h2>${esc(e.name)}</h2><p>${info(e)}</p>${bar(e)}</a>`).join('') || `<div class="card">${pose('santai')}<p style="text-align:center">Belum ada event. Tunggu ya!</p></div>`}`);
    }
    if (a === 'penipu') {
      const t = JENIS.includes(url.searchParams.get('t')) ? url.searchParams.get('t') : 'Username', q = (url.searchParams.get('q') || '').slice(0, 80);
      const norm = x => /Nomor|Rekening/.test(t) ? String(x).replace(/\D/g, '').replace(/^62/, '0') : String(x).toLowerCase().replace(/^https?:\/\/|^www\.|^@|\/$|\s/g, '');
      const hit = q && setting.penipu.filter(p => (!p.jenis || p.jenis === t) && norm(q) && [p.kontak, p.nama].some(x => norm(x) === norm(q)));
      const kartu = p => `<div class="card vonis">${segel()}<div><span class="tag Ditolak">${esc(p.jenis || 'Penipu')}</span><b>${esc(p.nama)}</b><br>${esc(p.kontak)}<pre>${esc(p.ket)}</pre>${p.identitas ? '<p><b>Identitas pelaku sudah diterima admin.</b></p>' : ''}${p.foto ? `<a href="/banner/${p.foto}" target="_blank"><img class="bukti" src="/banner/${p.foto}" alt="Foto bukti laporan"></a>` : ''}</div></div>`;
      return send(res, `<div class="bahaya"><div><h1>Cek dulu sebelum transfer</h1><p>Penipu bisa mengaku sebagai admin ${SITE}.</p><b>${setting.penipu.length}</b> laporan aktif, <b>${setting.penipu.filter(p => p.at > Date.now() - 6048e5).length}</b> minggu ini</div><div>${pose('warning', 'kecil')}</div></div>
<form class="card"><b>Cek nomor, akun, atau website</b><div class="pilihan">${JENIS.map(j => `<label><input type="radio" name="t" value="${j}" ${j === t ? 'checked' : ''}><span>${ikon({ Username: 'user', Nomor: 'nomor', Website: 'web', Rekening: 'rekening' }[j])}${j}</span></label>`).join('')}</div><label>Data yang mau dicek<input name="q" value="${esc(q)}" required></label><button>Cek</button></form>
${q ? (hit.length ? `<p class="card Ditolak">Tercatat di daftar penipu. Jangan transfer.</p>${hit.map(kartu).join('')}` : '<p class="card">Belum ada laporan. Ini belum tentu aman, tetap cocokkan dengan kanal resmi.</p>') : ''}
<div class="card resmi"><b class="judul">${ikon('aman')}Kanal resmi ${SITE}</b>
<a href="${waLink}">${ikon('nomor')}<span>WhatsApp ${WA}</span></a>
<a href="${igLink}">${ikon('ig')}<span>Instagram @${IG}</span></a>
<p>${ikon('qris')}<span>Bayar hanya ke QRIS atau rekening di halaman event.</span></p></div>
<a class="lapor-besar tombol" href="/lapor">${pose('marah', 'kecil')}<span>Kena tipu atau dihubungi penipu?<br><b>Laporkan sekarang</b></span></a>${setting.penipu.length ? `<h2>Daftar laporan</h2>${setting.penipu.map(kartu).join('')}` : ''}`);
    }
    if (a === 'lapor') {
      const isi = (url.searchParams.get('isi') || '').slice(0, 1000);
      if (isi && setting.lapor) return go(res, 'https://wa.me/' + setting.lapor + '?text=' + encodeURIComponent('LAPORAN ' + SITE + '\n' + isi));
      return send(res, `<h1>Lapor ke admin</h1>${setting.lapor ? '<form action="/lapor" class="card"><label>Ceritakan kejadiannya (nama, nomor, atau akun pelaku)<textarea name="isi" rows="6" maxlength="1000" required></textarea></label><p>Laporan dikirim lewat WhatsApp. Lampirkan foto bukti di chat.</p><button>Kirim lewat WhatsApp</button></form>' : '<div class="card">Nomor laporan belum tersedia.</div>'}`);
    }
    if (a === 'syarat') return send(res, `${pose('tanya')}<h1>Syarat &amp; ketentuan</h1>${blok('syarat')}${menu()}`);
    if (a === 'aman') return send(res, `${pose('laptop')}<h1>Aman bertransaksi</h1>${blok('aman')}${menu()}`);
    if (a === 'kerjasama') return send(res, halamanKerja());
    if (a === 'privasi') return send(res, halamanPrivasi());
    if (Object.hasOwn(PAGES, a)) return send(res, `<h1>${PAGES[a][0]}</h1>${PAGES[a][1]}`);
    if (a === 'resmi') {
      const no = (url.searchParams.get('no') || '').replace(/\D/g, '').replace(/^62/, '0');
      return send(res, `<h1>Nomor Admin Asli</h1><p class="card">${link(waLink, WA)}<br>Selain nomor ini, anggap bukan admin kami.</p>
<form><label>Cek nomor<input name="no" type="tel" required></label><button>Cek</button></form>${no ? `<p class="card ${no === WA ? 'Berhasil' : 'Ditolak'}">${esc(no)}: ${no === WA ? 'nomor resmi' : 'BUKAN nomor resmi'}</p>` : ''}`);
    }
    if (a === 'bagan') {
      const e = events.find(x => x.id === b);
      return e ? send(res, bracketPage(e)) : send(res, '<h1>Event tidak ditemukan</h1>', 404);
    }
    // ini buat nampilin gambar (banner sm qris)
    if (a === 'banner') {
      const f = path.join(BANNER, b);
      if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(b) || !fs.existsSync(f)) return send(res, 'Tidak ada.', 404);
      res.writeHead(200, { 'Content-Type': 'image/' + b.split('.')[1].replace('jpg', 'jpeg'), 'X-Content-Type-Options': 'nosniff' });
      return res.end(fs.readFileSync(f));
    }
    if (a === 'e') {
      const e = events.find(x => x.id === b);
      if (!e) return send(res, '<h1>Event tidak ditemukan</h1>', 404);
      if (!post) return send(res, halamanEvent(e));
      const v = await bacaUpload(req);
      const { t, error } = daftarin(e, v);
      if (error) return send(res, halamanEvent(e, v, error));
      // berbayar langsung dilempar ke halaman bayar
      if (!free(e)) return go(res, '/bayar/' + t.code);
      return send(res, `<div class="card">${pose('jempol')}<h1>Pendaftaran terkirim</h1><p>Tim <b>${esc(t.tim)}</b> menunggu dicek admin.</p><p>Simpan kode ini untuk cek status:</p><div class="cd">${t.code}</div><p><a href="/cek?code=${t.code}">Cek status</a></p>${grupBtn(e)}</div>`);
    }
    // halaman pembayaran, qris cuma ada disini
    if (a === 'bayar') {
      const e = events.find(x => x.teams.some(t => t.code === b)), t = e?.teams.find(t => t.code === b);
      if (!t || free(e)) return send(res, '<h1>Halaman pembayaran tidak ditemukan</h1>', 404);
      return send(res, halamanBayar(e, t));
    }
    if (a === 'cek') {
      const v = post ? await bacaUpload(req) : url.searchParams;
      const code = String(v.get('code') || '').trim().toUpperCase();
      const e = events.find(x => x.teams.some(t => t.code === code)), t = e?.teams.find(t => t.code === code);
      let note = '';
      if (post && t) {
        const file = v.get('bukti');
        const error = reupload(e, t, file && file.size ? Buffer.from(await file.arrayBuffer()) : null);
        note = `<p class="card ${error ? 'Ditolak' : 'Berhasil'}">${error || 'Bukti terkirim. Tunggu dicek admin.'}</p>`;
      }
      const upload = t && !free(e) && canUpload(e, t) ? `<p><a class="btn hot" href="/bayar/${t.code}">${t.bukti ? 'Ganti bukti pembayaran' : 'Bayar &amp; upload bukti'}</a></p>` : '';
      const hit = t ? `<div class="card">${tag(t.status)}<b>${esc(t.tim)}</b><br>${esc(e.name)}<p>${!t.bukti && t.status === 'Menunggu' ? 'Bukti pembayaran belum diupload.' : KET[t.status]}</p><small>${t.bukti ? 'Bukti sudah diterima sistem.' : 'Belum ada bukti.'}</small>${t.status === 'Ditolak' ? '' : grupBtn(e)}</div>${upload}` : '';
      return send(res, `${pose('pikir')}<h1>Cek status</h1>${note}<form action="/cek"><label>Kode pendaftaran<input name="code" required></label><button>Cek</button></form>${hit || (code && '<p>Kode tidak ditemukan.</p>')}`);
    }
    if (a !== 'admin') return send(res, '<h1>Halaman tidak ditemukan</h1>', 404);
    if (!isAdmin(req)) return send(res, '<p>Perlu login admin.</p>', 401, { 'WWW-Authenticate': 'Basic realm="Admin"' });
    if (post) {
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return send(res, 'Ditolak.', 403);
      const v = (req.headers['content-type'] || '').startsWith('multipart') ? await bacaUpload(req, 7e6) : await readBody(req), e = events.find(x => x.id === v.get('id'));
      if(b=='draw' && e){
          draw(e);
      }
      if(b=='score' && e){
          setScore(e, Number(v.get('r')), Number(v.get('i')), parseInt(v.get('sa'), 10), parseInt(v.get('sb'), 10));
      }
      if (b === 'edit' && e) { e.prize = v.get('prize') || e.prize; e.grup = linkOk(v.get('grup')); }

      if (b === 'penyelenggara' && e) e.org = bacaOrg(v);

      // simpan syarat
      if(b === 'syarat'){ setting.syarat = v.get('syarat') || ''; setting.aman = v.get('aman') || ''; simpanSetting(); }
      if (b === 'nomor') { setting.lapor = String(v.get('nomor') || '').replace(/\D/g, '').replace(/^0/, '62'); simpanSetting(); }
      if (b === 'nomor-kerjasama') { setting.kerjasama = String(v.get('nomor') || '').replace(/\D/g, '').replace(/^0/, '62'); simpanSetting(); }
      if (b === 'penipu' && v.get('nama')) {
        const foto = await simpenGambar(v.get('bukti_publik'));
        const identitas = await simpenGambar(v.get('identitas'), BUKTI); // folder privat
        setting.penipu.unshift({ foto, identitas, id: crypto.randomBytes(5).toString('hex'), at: Date.now(), jenis: JENIS.includes(v.get('jenis')) ? v.get('jenis') : '', nama: v.get('nama'), kontak: v.get('kontak') || '', ket: v.get('ket') || '' }); simpanSetting();
      }
      if (b === 'penipu-hapus') {
        const p = setting.penipu.find(p => p.id === v.get('id'));
        if (p?.foto) fs.rmSync(path.join(BANNER, p.foto), { force: true });
        if (p?.identitas) fs.rmSync(path.join(BUKTI, p.identitas), { force: true });
        setting.penipu = setting.penipu.filter(x => x !== p); simpanSetting();
      }
      if (b === 'mitra' && v.get('nama') && Object.hasOwn(MITRA, v.get('jenis'))) {
        const data = Object.fromEntries(['jenis', 'nama', 'wa', 'ig', 'region'].map(k => [k, String(v.get(k) || '').trim().slice(0, 120)]));
        setting.mitra.unshift({ ...data, id: crypto.randomBytes(5).toString('hex'), foto: await simpenGambar(v.get('foto')) }); simpanSetting();
      }
      if (b === 'mitra-foto' || b === 'mitra-hapus') {
        const m = setting.mitra.find(m => m.id === v.get('id'));
        if (m) {
          const lama = m.foto;
          if (b === 'mitra-hapus') setting.mitra = setting.mitra.filter(x => x !== m);
          else m.foto = await simpenGambar(v.get('foto')) || lama;
          if (lama && (b === 'mitra-hapus' || m.foto !== lama)) fs.rmSync(path.join(BANNER, lama), { force: true });
          simpanSetting();
        }
      }
      if (b === 'gambar' && e) { // banner dan QRIS disimpan sekaligus, yang kosong tidak diubah
        const baru = { banner: await simpenGambar(v.get('banner')), qris: await simpenGambar(v.get('qris')) };
        for (const [k, n] of Object.entries(baru)) if (n) { if (e[k]) fs.rmSync(path.join(BANNER, e[k]), { force: true }); e[k] = n; }
      }
      const banner = b === 'new' ? await simpenGambar(v.get('banner')) : '';
      if (b === 'new') {
        const wib = k => new Date(v.get(k) + '+07:00').toISOString();
        const qris = await simpenGambar(v.get('qris'));
        events.unshift({ org: bacaOrg(v), qris, id: crypto.randomBytes(5).toString('hex'), name: v.get('name'), banner, close: wib('close'), start: wib('start'),
          slot: Math.max(1, parseInt(v.get('slot'), 10) || 1), prize: v.get('prize'), grup: linkOk(v.get('grup')), fee: v.get('fee'), pay: v.get('pay') || '', rules: v.get('rules') || '',
          extra: (v.get('extra') || '').split('\n').map(s => s.trim()).filter(Boolean), teams: [] });
      }
      if (b === 'status' && e && STATUS.includes(v.get('status'))) { const t = e.teams.find(t => t.code === v.get('code')); if (t) t.status = v.get('status'); }


      // hapus event, filenya ikut kehapus
      if (b === 'hapus' && e)
      {
        for (const t of e.teams) if (t.bukti) fs.rmSync(path.join(BUKTI, t.bukti), { force: true });
        for (const f of [e.banner, e.qris]) if (f) fs.rmSync(path.join(BANNER, f), { force: true });
        events = events.filter(x => x !== e);
      }
      save(); return go(res, '/admin?m=' + (/mitra|nomor-kerjasama/.test(b) ? 'mitra' : /penipu|nomor/.test(b) ? 'penipu' : b === 'syarat' ? 'syarat' : 'daftar'));
    }
    if (b === 'bukti') {
      const f = path.join(BUKTI, c);
      if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(c) || !fs.existsSync(f)) return send(res, 'Tidak ada.', 404);
      res.writeHead(200, { 'Content-Type': 'image/' + c.split('.')[1].replace('jpg', 'jpeg'), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(f));
    }
    if (b === 'csv') {
      const e = events.find(x => x.id === c);
      if (!e) return send(res, 'Tidak ada.', 404);
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="pendaftar.csv"' });
      return res.end('\ufeff' + rows(e).map(r => r.map(csv).join(',')).join('\r\n'));
    }
    const m = url.searchParams.get('m') || 'daftar';
    send(res, `${adminMenu(m)}${m === 'event' ? newForm() : m === 'penipu' ? penipuForm() : m === 'syarat' ? syaratForm() : m === 'mitra' ? mitraForm() : events.map(e => `<div class="card">${tag(state(e))}<h2>${esc(e.name)}</h2><a href="/admin/csv/${e.id}">Unduh CSV</a>${adminBagan(e)}
<div class="scroll"><table>${rows(e).map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></div>
${e.teams.map(t => `<form method="post" action="/admin/status"><input type="hidden" name="id" value="${e.id}"><input type="hidden" name="code" value="${t.code}"><p><b>${esc(t.tim)}</b> (${t.code}) ${tag(t.status)}<br>${t.bukti ? `<a href="/admin/bukti/${t.bukti}" target="_blank">Lihat bukti transaksi</a>. Cocokkan dengan mutasi rekening/e-wallet.` : 'Tanpa bukti transaksi.'}</p>
${STATUS.map(s => `<button name="status" value="${s}">${{ Menunggu: 'Belum dicek', Berhasil: 'Uang sudah masuk', Ditolak: 'Tolak' }[s]}</button>`).join(' ')} <a href="https://wa.me/${esc(t.wa.replace(/^0/, '62'))}">Chat WA</a></form>`).join('')}
<form method="post" action="/admin/hapus" onsubmit="return confirm('Hapus event beserta pendaftarnya?')"><p><button name="id" value="${e.id}">Hapus event</button></p></form></div>`).join('') || '<div class="card">Belum ada event. Tekan Buat event.</div>'}`);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, '<p>Permintaan tidak bisa diproses.</p>', 400);
  }
}).listen(PORT, '0.0.0.0', () => console.log(`Jalan di http://localhost:${PORT} | admin / ${PASSWORD}`));
