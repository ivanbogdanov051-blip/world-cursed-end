// Prints the numbers for js/arena/words.js from a private file of word beginnings (3 to 8 letters), separated by spaces or lines:
//   node tools/words.cjs path/to/list.txt
// A word starting with = only matches as a whole. The list itself stays out of the project on purpose.
const fs = require('node:fs')
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const words = fs.readFileSync(process.argv[2], 'utf8').split(/\s+/).filter(Boolean).map(w => w.toLowerCase().replace(/ё/g, 'е'))
for (const w of words) if (w[0] !== '=' && (w.length < 3 || w.length > 8)) throw new Error('3 to 8 letters, or start with =: ' + w.length)
console.log([...new Set(words.map(hash))].sort((a, b) => a - b).join(', '))
