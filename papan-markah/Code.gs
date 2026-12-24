/**
 * Pacu Kebun: papan markah bersama (Google Apps Script + Google Sheets)
 *
 * Pasang:
 * 1. Buat Google Sheet baharu, kemudian Extensions > Apps Script.
 * 2. Gantikan semua kod dengan fail ini, kemudian Save.
 * 3. Deploy > New deployment > Web app.
 *    Execute as: Me.  Who has access: Anyone.
 * 4. Salin URL yang berakhir dengan /exec.
 *
 * Skor datang dari telefon pemain, jadi ia boleh dipalsukan.
 * Untuk padam skor pelik, padam sahaja barisnya dalam Sheet.
 */
const HELAIAN = 'Markah';
const TAJUK = ['id', 'tempat', 'nama', 'jarak', 'kereta', 'masa'];
const JARAK_MAKS = 50000;
const KERETA = ['oren', 'kumbang', 'lori', 'cili', 'traktor'];

function doGet() {
  return jawab_({ ok: true, mesej: 'Papan markah Pacu Kebun hidup.' });
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const tempat = Number(d.tempat);
    if (!Number.isInteger(tempat) || tempat < 0 || tempat > 3) throw new Error('tempat');
    if (!/^[a-z0-9]{16}$/.test(String(d.id))) throw new Error('id');
    if (d.buat === 'hantar') return hantar_(d, tempat);
    if (d.buat === 'senarai') return jawab_({ ok: true, senarai: senarai_(tempat, d.id) });
    throw new Error('buat');
  } catch (err) {
    return jawab_({ ok: false, ralat: 'Permintaan tidak sah' });
  }
}

function hantar_(d, tempat) {
  // Buang aksara kawalan, dan = + - @ di depan supaya nama tidak menjadi formula.
  const nama = String(d.nama || '').replace(/[\u0000-\u001f<>]/g, '').replace(/^[=+\-@'\s]+/, '').trim().slice(0, 14);
  const jarak = Number(d.jarak);
  if (!nama || !Number.isInteger(jarak) || jarak < 1 || jarak > JARAK_MAKS) throw new Error('data');
  const kereta = KERETA.indexOf(d.kereta) >= 0 ? d.kereta : '';

  const kunci = LockService.getScriptLock();
  kunci.waitLock(10000);
  try {
    const h = helaian_();
    const v = h.getDataRange().getValues();
    let baris = -1;
    for (let i = 1; i < v.length; i++) {
      if (String(v[i][0]) === d.id && Number(v[i][1]) === tempat) { baris = i; break; }
    }
    if (baris < 0) {
      if (v.length > 5000) throw new Error('penuh');
      tulis_(h, v.length + 1, [d.id, tempat, nama, jarak, kereta, new Date()]);
    } else {
      const lama = Number(v[baris][3]);
      const baik = jarak > lama;
      tulis_(h, baris + 1, [d.id, tempat, nama, baik ? jarak : lama, baik ? kereta : v[baris][4], baik ? new Date() : v[baris][5]]);
    }
    SpreadsheetApp.flush();
  } finally {
    kunci.releaseLock();
  }
  return jawab_({ ok: true });
}

function tulis_(h, baris, data) {
  h.getRange(baris, 1, 1, 1).setNumberFormat('@');
  h.getRange(baris, 3, 1, 1).setNumberFormat('@');
  h.getRange(baris, 1, 1, TAJUK.length).setValues([data]);
}

function senarai_(tempat, id) {
  // id pemain tidak dihantar keluar, supaya orang lain tidak boleh menggunakannya.
  return helaian_().getDataRange().getValues().slice(1)
    .filter(function (r) { return Number(r[1]) === tempat && Number(r[3]) > 0; })
    .sort(function (a, b) { return Number(b[3]) - Number(a[3]); })
    .slice(0, 50)
    .map(function (r) { return { nama: String(r[2]), jarak: Number(r[3]), saya: String(r[0]) === String(id) }; });
}

function helaian_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName(HELAIAN);
  if (!h) { h = ss.insertSheet(HELAIAN); h.appendRow(TAJUK); h.setFrozenRows(1); }
  return h;
}

function jawab_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
