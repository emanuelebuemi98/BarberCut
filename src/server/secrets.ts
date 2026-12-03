import 'server-only'
import { createHash, randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(derive)
export const secret = () => randomBytes(32).toString('base64url')
export const digest = (value: string) => createHash('sha256').update(value).digest('hex')
export const opaque = (value?: string): value is string => !!value && /^[A-Za-z0-9_-]{43}$/.test(value)
export async function hashCode(code: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${((await scrypt(code, salt, 64)) as Buffer).toString('hex')}`
}
export async function checkCode(code: string, hash?: string) {
  const [salt, value] = (hash ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':')
  const computed = (await scrypt(code, salt, 64)) as Buffer
  return timingSafeEqual(computed, Buffer.from(value, 'hex')) && !!hash
}
