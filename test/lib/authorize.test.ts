import { authorize } from '../../src'
import { Request, Response, NextFunction } from '../../src/types/express'
import CommonUtil from '../../src/util/common'
import { setAuthorization, RequestOptions } from '../../src/lib/set-authorization'

describe('Test authorize middleware: ', () => {
  describe('authorize(): ', () => {
    test('should return `The `signKey` is not found.`. In case of `signKey` option is missing from req object', () => {
      const req = {} as Request
      const res = {} as Response
      const next = jest.fn() as NextFunction

      authorize(req, res, next)

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        name: 'ServiceAuthError',
        message: 'The `signKey` is not found.'
      }))
    })

    test('should return `Invalid authorization key.`. In case of `hash` is not equal to `authHash`.', () => {
      const req = {
        headers: {
          authorization: 'mock-auth',
          clientid: 'mock-clientid',
          nonce: 'mock-nonce',
          timestamp: 'mock-timestamp'
        },
        __signKey: 'mock-signKey',
        originalUrl: '/path',
        body: 'mock-body'
      } as unknown as Request

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        name: 'ServiceAuthError',
        message: 'Invalid authorization key.'
      }))
    })

    test('should return `Invalid authorization key`. In case of `body` option is missing in `req` object.', () => {
      const req: Request = {
        headers: {
          authorization: 'mock-auth',
          clientid: 'mock-clientid',
          nonce: 'mock-nonce',
          timestamp: 'mock-timestamp'
        },
        __signKey: 'mock-signKey',
        originalUrl: '/path'
      } as unknown as Request

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        name: 'ServiceAuthError',
        message: 'Invalid authorization key.'
      }))
    })

    test('should be undefined. In case of `authHash` is equal to hash.', () => {
      const url = 'https://mock.com/path'
      const clientId = 'mock-clientid'
      const nonce = 'mock-nonce'
      const body = 'mock-body'
      const timestamp = 'mock-timestamp'
      const signKey = 'mock-signKey'

      const parsedUrl = new URL(url)
      const path = parsedUrl.pathname || ''
      const qs = parsedUrl.search.slice(1) || ''

      const hash = CommonUtil.generateHash({
        clientId,
        path,
        qs,
        body: JSON.stringify(body),
        nonce,
        timestamp
      }, signKey)

      const req: Request = {
        headers: {
          authorization: hash,
          clientid: clientId,
          nonce,
          timestamp
        },
        __signKey: signKey,
        originalUrl: new URL(url).pathname,
        body
      } as unknown as Request

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })

    test('should return undefined. In case of setAuthorization passes authorize middleware.', () => {
      const options: RequestOptions = {
        headers: {
          clientid: 'mock-clientid',
          nonce: 'mock-nonce',
          timestamp: 'mock-timestamp'
        },
        uri: 'https://mock.com/path',
        body: 'mock-body'
      }

      const signKey = 'mock-signKey'
      const clientId = 'mock-clientid'
      const finalOptions = setAuthorization(options, signKey, clientId) as unknown as Request

      finalOptions.__signKey = signKey
      finalOptions.originalUrl = options.uri.match(/https?:\/\/.+?(\/.+)/)?.[1] || ''

      const next = jest.fn() as NextFunction
      authorize(finalOptions, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })

    test('should return undefined. In case of setAuthorization passes authorize middleware (present query in uri).', () => {
      const options: RequestOptions = {
        headers: {
          clientid: 'mock-clientid',
          nonce: 'mock-nonce',
          timestamp: 'mock-timestamp'
        },
        uri: 'https://mock.com/path?mock=mock-value',
        body: 'mock-body'
      }

      const signKey = 'mock-signKey'
      const clientId = 'mock-clientid'
      const finalOptions = setAuthorization(options, signKey, clientId) as unknown as Request

      finalOptions.__signKey = signKey
      finalOptions.originalUrl = options.uri.match(/https?:\/\/.+?(\/.+)/)?.[1] || ''

      const next = jest.fn() as NextFunction
      authorize(finalOptions, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })
  })

  describe('authorize() with verify sign keys from env: ', () => {
    const MICRO_SERVICES_ENV = 'MICRO_SERVICES_VERIFY_SIGN_KEYS'
    const WORKERS_ENV = 'WORKERS_MICRO_SERVICES_VERIFY_SIGN_KEYS'

    const buildRequest = ({ signedWith, routeKey }: { signedWith: string, routeKey: string }): Request => {
      const options: RequestOptions = {
        headers: {},
        uri: 'https://mock.com/path?mock=mock-value',
        body: 'mock-body'
      }
      const req = setAuthorization(options, signedWith, 'mock-clientid') as unknown as Request

      req.__signKey = routeKey
      req.originalUrl = '/path?mock=mock-value'

      return req
    }

    const invalidKeyError: unknown = expect.objectContaining({
      name: 'ServiceAuthError',
      message: 'Invalid authorization key.'
    })

    afterEach(() => {
      delete process.env.MICRO_SERVICES_VERIFY_SIGN_KEYS
      delete process.env.WORKERS_MICRO_SERVICES_VERIFY_SIGN_KEYS
    })

    test('should pass a request signed with the old key. In case of the route key is the new key and both are listed.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      const req = buildRequest({ signedWith: 'old-key', routeKey: 'new-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })

    test('should return `Invalid authorization key.`. In case of the route key is not listed and the request is signed with a listed key.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      const req = buildRequest({ signedWith: 'old-key', routeKey: 'customer-api-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(invalidKeyError)
    })

    test('should return `Invalid authorization key.`. In case of the list has an empty entry and the request is signed with an empty key.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;;new-key;'
      const req = buildRequest({ signedWith: '', routeKey: 'old-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(invalidKeyError)
    })

    test('should pass a request signed with the old key. In case of the listed keys are surrounded by whitespace.', () => {
      process.env[MICRO_SERVICES_ENV] = ' old-key ; new-key '
      const req = buildRequest({ signedWith: 'old-key', routeKey: 'new-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })

    test('should pass a request signed with the old worker key. In case of the route key is the new worker key and both are listed.', () => {
      process.env[WORKERS_ENV] = 'worker-old-key;worker-new-key'
      const req = buildRequest({ signedWith: 'worker-old-key', routeKey: 'worker-new-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })

    test('should return `Invalid authorization key.`. In case of the route key is a micro-services key and the request is signed with a listed worker key.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      process.env[WORKERS_ENV] = 'worker-old-key;worker-new-key'
      const req = buildRequest({ signedWith: 'worker-old-key', routeKey: 'new-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(invalidKeyError)
    })

    test('should return `Invalid authorization key.`. In case of the route key is a worker key and the request is signed with a listed micro-services key.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      process.env[WORKERS_ENV] = 'worker-old-key;worker-new-key'
      const req = buildRequest({ signedWith: 'old-key', routeKey: 'worker-new-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(invalidKeyError)
    })

    test('should pass a request signed with the new key. In case of the route key is the old key and both are listed.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      const req = buildRequest({ signedWith: 'new-key', routeKey: 'old-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith()
    })

    test('should return `Invalid authorization key.`. In case of the request is signed with a key which is not listed.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      const req = buildRequest({ signedWith: 'unknown-key', routeKey: 'new-key' })

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(invalidKeyError)
    })

    test('should return `Invalid authorization key.`. In case of the `authorization` header is missing.', () => {
      process.env[MICRO_SERVICES_ENV] = 'old-key;new-key'
      const req = buildRequest({ signedWith: 'old-key', routeKey: 'new-key' })
      delete req.headers.authorization

      const next = jest.fn() as NextFunction
      authorize(req, {} as Response, next)

      expect(next).toHaveBeenCalledWith(invalidKeyError)
    })
  })
})
