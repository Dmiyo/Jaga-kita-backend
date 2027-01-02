import { readFileSync } from 'node:fs'

// Indeks ringkas dibuat sekali dari CSV WFP, lalu dibaca saat backend mulai.
export const pasarWfp = JSON.parse(readFileSync(new URL('../data/hargaPasarWfp.json', import.meta.url), 'utf8'))
