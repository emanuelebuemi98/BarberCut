import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { db } from '../src/server/db'
import { hashCode, secret } from '../src/server/secrets'

class CliError extends Error {}

async function readLocalCode() {
  const url = URL.parse(process.env.DATABASE_URL ?? '')
  if (!url || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.pathname !== '/barbercut' || process.env.NODE_ENV === 'production') {
    throw new CliError('Il codice a scelta è disponibile solo per il database locale barbercut.')
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new CliError('Apri un terminale interattivo per immettere il codice.')

  const silent = new Writable({ write(_chunk, _encoding, done) { done() } })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true, historySize: 0 })
  const controller = new AbortController()
  prompt.once('SIGINT', () => controller.abort())
  prompt.once('close', () => controller.abort())
  try {
    process.stdout.write('Codice di accesso (input nascosto): ')
    const code = await prompt.question('', { signal: controller.signal })
    if (code.length < 12 || code.length > 128 || code !== code.trim()) {
      throw new CliError('Usa un codice di 12–128 caratteri senza spazi all’inizio o alla fine.')
    }
    return code
  } catch (error) {
    if (controller.signal.aborted) throw new CliError('Creazione annullata.')
    throw error
  } finally {
    prompt.close()
    silent.end()
    process.stdout.write('\n')
  }
}

async function main() {
  const [rawNickname = '', flag, ...extra] = process.argv.slice(2)
  const nickname = rawNickname.trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(nickname) || (flag && flag !== '--codice-personale') || extra.length) {
    throw new CliError('Uso: npm run db:admin -- <nickname> [--codice-personale]. Il nickname ammette 3–32 lettere, numeri, _ o -.')
  }
  const database = db()
  const existingAdmin = () => database.staffAccount.findFirst({ where: { role: 'ADMIN' }, select: { id: true } })
  const adminExists = () => new CliError('Esiste già un amministratore. Non è stato creato un secondo account.')
  try {
    if (await existingAdmin()) throw adminExists()
    const code = flag ? await readLocalCode() : secret()
    try {
      await database.staffAccount.create({ data: { nickname, role: 'ADMIN', codeHash: await hashCode(code) } })
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002' && await existingAdmin()) throw adminExists()
      throw error
    }
    console.log(`Amministratore creato: ${nickname}`)
    if (!flag) console.log(`Codice da custodire, mostrato una sola volta: ${code}`)
  } finally { await database.$disconnect() }
}

main().catch((error: unknown) => {
  if (error instanceof CliError) console.error(error.message)
  else console.error('Impossibile creare l’amministratore. Verifica connessione, migrazioni e disponibilità del nickname.')
  process.exitCode = 1
})
