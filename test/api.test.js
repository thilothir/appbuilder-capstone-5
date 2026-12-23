const path = require('path')
const vm = require('vm')
const babel = require('@babel/core')

const { code } = babel.transformFileSync(path.join(__dirname, '..', 'web-src', 'src', 'api.js'), {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
})

let api
let invoke
let storage
let dispatchEvent

beforeEach(() => {
  storage = new Map([
    ['zynkart_access_token', 'stored-session-token'],
    ['zynkart_user', JSON.stringify({ id: 'user-1' })]
  ])
  invoke = jest.fn().mockResolvedValue({ success: true, valid: true })
  dispatchEvent = jest.fn()
  const compiledModule = { exports: {} }
  const config = {
    'sign-in': 'https://api.example.test/sign-in',
    'sign-up': 'https://api.example.test/sign-up',
    graphql: 'https://api.example.test/graphql',
    'validate-token': 'https://api.example.test/validate-token',
    'ingest-products': 'https://api.example.test/ingest-products'
  }
  vm.runInNewContext(code, {
    module: compiledModule,
    exports: compiledModule.exports,
    require: name => {
      if (name === './utils') return invoke
      if (name === './config.json') return config
      throw new Error(`Unexpected dependency: ${name}`)
    },
    localStorage: {
      getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    window: { dispatchEvent },
    Event
  })
  api = compiledModule.exports
})

test('adds the stored bearer token to GraphQL and validation requests', async () => {
  await api.graphqlRequest('{ products { total } }', {})
  await api.validateToken()

  expect(invoke.mock.calls.map(call => call[1])).toEqual([
    { Authorization: 'Bearer stored-session-token' },
    { Authorization: 'Bearer stored-session-token' }
  ])
})

test('does not attach the existing session to sign-in or sign-up', async () => {
  await api.signIn({ email: 'user@example.test', password: 'password' })
  await api.signUp({ name: 'User', email: 'user@example.test', password: 'password' })

  expect(invoke.mock.calls.map(call => call[1])).toEqual([{}, {}])
})

test('requires a session before making a protected request', async () => {
  storage.delete('zynkart_access_token')

  await expect(api.graphqlRequest('{}')).rejects.toMatchObject({ status: 401 })
  expect(invoke).not.toHaveBeenCalled()
  expect(storage.has('zynkart_user')).toBe(false)
})

test('clears an expired session and preserves the HTTP status and server message', async () => {
  invoke.mockRejectedValue(Object.assign(new Error('Request failed'), {
    status: 401,
    body: { message: 'Session expired' }
  }))

  await expect(api.graphqlRequest('{}')).rejects.toMatchObject({ status: 401, message: 'Session expired' })
  expect(storage.size).toBe(0)
  expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: api.SESSION_CLEARED_EVENT }))
})

test('does not clear a newer session when an older request returns 401', async () => {
  invoke.mockImplementation(async () => {
    storage.set('zynkart_access_token', 'new-session-token')
    throw Object.assign(new Error('Session expired'), { status: 401 })
  })

  await expect(api.graphqlRequest('{}')).rejects.toMatchObject({ status: 401 })
  expect(storage.get('zynkart_access_token')).toBe('new-session-token')
  expect(dispatchEvent).not.toHaveBeenCalled()
})

test('preserves an explicit bearer header without clearing a different stored session', async () => {
  invoke.mockRejectedValue(Object.assign(new Error('Invalid diagnostic token'), { status: 401 }))

  await expect(api.invokeAction('graphql', {}, { authorization: 'Bearer diagnostic-token' }))
    .rejects.toMatchObject({ status: 401 })
  expect(invoke).toHaveBeenCalledWith(
    'https://api.example.test/graphql',
    { authorization: 'Bearer diagnostic-token' },
    {},
    {}
  )
  expect(storage.get('zynkart_access_token')).toBe('stored-session-token')
})

test.each([401, 500])('does not clear the session for a public-action error: %s', async (status) => {
  invoke.mockRejectedValue(Object.assign(new Error('Request failed'), { status }))

  await expect(api.signIn({})).rejects.toMatchObject({ status })
  expect(storage.get('zynkart_access_token')).toBe('stored-session-token')
})

test('does not clear the session for a temporary protected API failure', async () => {
  invoke.mockRejectedValue(Object.assign(new Error('Unavailable'), { status: 503 }))

  await expect(api.validateToken()).rejects.toMatchObject({ status: 503 })
  expect(storage.get('zynkart_access_token')).toBe('stored-session-token')
})

test('does not accept an unsuccessful validation body as a valid session', async () => {
  invoke.mockResolvedValue({ success: false, valid: false })

  await expect(api.validateToken()).rejects.toThrow('Token validation returned an unexpected response')
})

test('requires an explicit IMS token for ingestion and preserves it', async () => {
  await expect(api.invokeAction('ingest-products', {})).rejects.toThrow('Adobe IMS Bearer token')
  expect(invoke).not.toHaveBeenCalled()

  await api.invokeAction('ingest-products', {}, { authorization: 'Bearer ims-token' })
  expect(invoke).toHaveBeenCalledWith(
    'https://api.example.test/ingest-products',
    { authorization: 'Bearer ims-token' },
    {},
    {}
  )
})

test('migrates the old keys without losing the user or bearer token', async () => {
  storage.clear()
  storage.set('capstone_token', 'legacy-session-token')
  storage.set('capstone_user', JSON.stringify({ id: 'legacy-user' }))

  expect(api.getUser()).toEqual({ id: 'legacy-user' })
  await api.graphqlRequest('{}')

  expect(invoke.mock.calls[0][1]).toEqual({ Authorization: 'Bearer legacy-session-token' })
  expect([...storage.keys()].sort()).toEqual(['zynkart_access_token', 'zynkart_user'])
})

test('keeps the current session when both old and new storage keys exist', () => {
  storage.set('capstone_token', 'stale-token')
  storage.set('capstone_user', JSON.stringify({ id: 'stale-user' }))

  expect(api.getToken()).toBe('stored-session-token')
  expect(api.getUser()).toEqual({ id: 'user-1' })
  expect(storage.has('capstone_token')).toBe(false)
  expect(storage.has('capstone_user')).toBe(false)
})

test('saving or clearing a session removes old keys so they cannot restore a signed-out session', () => {
  storage.set('capstone_token', 'stale-token')
  storage.set('capstone_user', JSON.stringify({ id: 'stale-user' }))
  api.saveSession('new-token', { id: 'new-user' })

  expect([...storage.keys()].sort()).toEqual(['zynkart_access_token', 'zynkart_user'])
  storage.set('capstone_token', 'stale-token')
  storage.set('capstone_user', JSON.stringify({ id: 'stale-user' }))
  api.clearSession()

  expect(api.getToken()).toBeNull()
  expect(api.getUser()).toBeNull()
  expect(storage.size).toBe(0)
})

test('shows GraphQL error messages without exposing the full transport error', async () => {
  invoke.mockRejectedValue(Object.assign(new Error('Request failed'), {
    status: 500,
    body: { errors: [{ message: 'Unable to process GraphQL request' }] }
  }))

  await expect(api.graphqlRequest('{}')).rejects.toMatchObject({
    status: 500,
    message: 'Unable to process GraphQL request'
  })
  expect(storage.get('zynkart_access_token')).toBe('stored-session-token')
})

test('forwards cancellation options to product and validation requests', async () => {
  const options = { signal: new AbortController().signal }

  await api.graphqlRequest('{}', {}, options)
  await api.validateToken(options)

  expect(invoke.mock.calls.map(call => call[3])).toEqual([options, options])
})

test('preserves cancellation errors without clearing the session', async () => {
  const error = Object.assign(new Error('Request aborted'), { name: 'AbortError' })
  invoke.mockRejectedValue(error)

  await expect(api.graphqlRequest('{}')).rejects.toBe(error)
  expect(storage.get('zynkart_access_token')).toBe('stored-session-token')
  expect(dispatchEvent).not.toHaveBeenCalled()
})
