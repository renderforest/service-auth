import crypto from 'crypto'

import { Request, Response, NextFunction } from '../types/express'

import CommonUtil from '../util/common'
import { ServiceAuthError } from '../util/errors'

const getHeader = (req: Request, header: string): string => {
  const value = req.headers[header.toLowerCase()]
  if (Array.isArray(value)) {
    return value.join(',')
  }
  return value || ''
}

const VERIFY_SIGN_KEYS_ENV_NAMES = ['MICRO_SERVICES_VERIFY_SIGN_KEYS', 'WORKERS_MICRO_SERVICES_VERIFY_SIGN_KEYS']

const parseKeys = (value: string | undefined): string[] => {
  return (value ?? '').split(';').map((key) => key.trim()).filter(Boolean)
}

const getAcceptedKeys = (signKey: string): string[] => {
  const keyLists = VERIFY_SIGN_KEYS_ENV_NAMES.map((name) => parseKeys(process.env[name]))

  return keyLists.find((keys) => keys.includes(signKey)) ?? [signKey]
}

const isSameHash = (hash: string, authHash: string | undefined): boolean => {
  const hashBuffer = Buffer.from(hash)
  const authHashBuffer = Buffer.from(authHash ?? '')

  return hashBuffer.length === authHashBuffer.length && crypto.timingSafeEqual(hashBuffer, authHashBuffer)
}

export function authorize (req: Request, res: Response, next: NextFunction): void {
  if (!req.__signKey) {
    next(new ServiceAuthError('The `signKey` is not found.'))
    return
  }

  const clientId = getHeader(req, 'clientid')
  const nonce = getHeader(req, 'nonce')
  const timestamp = getHeader(req, 'timestamp')
  const base = 'https://renderforest.com' // Use a base URL for URL parsing
  const url = req.originalUrl
  const parsedUrl = URL.canParse(url, base) ? new URL(url, base) : null
  const qs = parsedUrl?.search.slice(1) || ''
  const path = `${parsedUrl?.pathname || ''}${parsedUrl?.search || ''}`
  const body = req.body || {}

  const hashOptions = {
    clientId,
    // Ensure the path includes a trailing question mark if it's present in the URL
    path: path + (url.endsWith('?') && !path.includes('?') ? '?' : ''),
    qs: qs || '',
    body: JSON.stringify(body),
    nonce,
    timestamp
  }

  const authHash = req.headers.authorization
  const acceptedKeys = getAcceptedKeys(req.__signKey)
  const isValid = acceptedKeys.some((key) => isSameHash(CommonUtil.generateHash(hashOptions, key), authHash))

  if (!isValid) {
    next(new ServiceAuthError('Invalid authorization key.'))
    return
  }

  next()
}
