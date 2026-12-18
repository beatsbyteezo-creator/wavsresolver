const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { downloadFolder } = require('../download-folders.cjs');

test('avulsas e packs diferentes do mesmo produtor compartilham uma pasta', t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'wavs-folders-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const details = { producer: 'Oliver Zoega', genre: 'Soul', pack: 'Noches', mode: 'producer' };
  for (const [file, pack] of [['um','A'], ['dois','B'], ['tres','Noches'], ['quatro','Noches']]) {
    fs.writeFileSync(path.join(downloadFolder(base, { ...details, pack }), file + '.mp3'), '');
  }
  assert.deepEqual(fs.readdirSync(base), ['Oliver Zoega']);
  assert.equal(fs.readdirSync(path.join(base, 'Oliver Zoega')).length, 4);
  for (const [mode, folder] of Object.entries({ flat: '', pack: 'Noches', genre: 'Soul', 'producer-pack': 'Oliver Zoega/Noches' })) {
    assert.equal(downloadFolder(base, { ...details, mode }), path.join(base, folder));
  }
  for (const producer of ['Wolves', 'NUL', '..', '../outside', 'a/b', '']) {
    const dir = downloadFolder(base, { ...details, producer });
    assert.equal(path.dirname(dir), base);
    assert.notEqual(path.basename(dir), details.producer);
  }
});
