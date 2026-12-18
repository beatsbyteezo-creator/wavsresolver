const path = require('node:path');
const fs = require('node:fs');

const modes = ['flat', 'producer', 'pack', 'producer-pack', 'genre'];

function segment(value, fallback) {
  const name = String(value || '').normalize('NFC').trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .slice(0, 80).replace(/[. ]+$/g, '') || fallback;
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? '_' + name : name;
}

function downloadFolder(base, details = {}) {
  const producer = segment(details.producer, 'Sem produtor');
  const pack = segment(details.pack, 'Sem pack');
  const parts = {
    flat: [], producer: [producer], pack: [pack],
    'producer-pack': [producer, pack], genre: [segment(details.genre, 'Sem gênero')]
  };
  let directory = path.resolve(base);
  for (const name of modes.includes(details.mode) ? parts[details.mode] : []) {
    const next = path.resolve(directory, name);
    if (path.dirname(next) !== directory) throw new Error('Nome de pasta inválido.');
    if (!fs.existsSync(next)) fs.mkdirSync(next);
    const info = fs.lstatSync(next);
    if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('Destino de download inválido.');
    directory = next;
  }
  return directory;
}
module.exports = { modes, downloadFolder };
