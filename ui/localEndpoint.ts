import type { IncomingMessage, ServerResponse } from 'node:http'
import { serverMessagesFor, type ServerMessages } from './src/i18n/messages/server.ts'
import { LANGUAGE_HEADER, languageFromHeader, type UiLanguage } from './src/i18n/serverLanguage.ts'

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const TAILNET_HOSTNAME_SUFFIX = '.ts.net'
const TAILSCALE_USER_LOGIN_HEADER = 'tailscale-user-login'
const MAX_BODY_BYTES = 16 * 1024

export class RequestError extends Error {
  readonly statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.statusCode = statusCode
  }
}

export function requestLanguage(request: IncomingMessage): UiLanguage {
  return languageFromHeader(request.headers[LANGUAGE_HEADER.toLowerCase()])
}

export function requestMessages(request: IncomingMessage): ServerMessages {
  return serverMessagesFor(requestLanguage(request))
}

function hostnameOf(host: string): string | null {
  try {
    return new URL(`http://${host}`).hostname.toLowerCase()
  } catch {
    return null
  }
}

function isTailnetUserRequest(request: IncomingMessage, hostname: string): boolean {
  const login = request.headers[TAILSCALE_USER_LOGIN_HEADER]
  return hostname.endsWith(TAILNET_HOSTNAME_SUFFIX) && typeof login === 'string' && login.trim() !== ''
}

function isTrustedHostname(request: IncomingMessage, hostname: string): boolean {
  return LOCAL_HOSTNAMES.has(hostname) || isTailnetUserRequest(request, hostname)
}

export function assertTrustedRequest(request: IncomingMessage) {
  const notTrusted = requestMessages(request).request.notTrusted
  if (!LOOPBACK_ADDRESSES.has(request.socket.remoteAddress ?? '')) throw new RequestError(403, notTrusted)
  const host = request.headers.host ?? ''
  const hostname = hostnameOf(host)
  if (hostname === null || !isTrustedHostname(request, hostname)) throw new RequestError(403, notTrusted)
  const origin = request.headers.origin
  if (origin === undefined) return
  let originUrl: URL
  try {
    originUrl = new URL(origin)
  } catch {
    throw new RequestError(403, notTrusted)
  }
  if (originUrl.host.toLowerCase() !== host.toLowerCase()) throw new RequestError(403, notTrusted)
}

export function assertJsonRequest(request: IncomingMessage) {
  const contentType = (request.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') throw new RequestError(415, requestMessages(request).request.notJson)
}

export function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const messages = requestMessages(request).request
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    request.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new RequestError(413, messages.tooLarge))
        request.destroy()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new RequestError(400, messages.invalidJson))
      }
    })
    request.on('error', () => reject(new RequestError(400, messages.notRead)))
  })
}

export function sendJson(response: ServerResponse, statusCode: number, body: object) {
  response.statusCode = statusCode
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.end(JSON.stringify(body))
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function sendError(response: ServerResponse, error: unknown, fallbackMessage: string) {
  if (error instanceof RequestError) sendJson(response, error.statusCode, { ok: false, message: error.message })
  else sendJson(response, 500, { ok: false, message: fallbackMessage })
}
