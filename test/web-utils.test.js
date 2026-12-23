const path = require('path')
const vm = require('vm')
const babel = require('@babel/core')

const { code } = babel.transformFileSync(path.join(__dirname, '..', 'web-src', 'src', 'utils.js'), {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
})

let invoke
let fetch
let response

beforeEach(() => {
  response = { ok: true, status: 200, text: jest.fn().mockResolvedValue('{"success":true}') }
  fetch = jest.fn().mockResolvedValue(response)
  const compiledModule = { exports: {} }
  vm.runInNewContext(code, {
    module: compiledModule,
    exports: compiledModule.exports,
    fetch,
    window: { location: { hostname: 'localhost' } },
    URL
  })
  invoke = compiledModule.exports.default
})

test('forwards the cancellation signal without changing JSON requests or bearer headers', async () => {
  const signal = new AbortController().signal
  const params = { query: '{ products { total } }' }

  await expect(invoke('https://api.example.test/graphql', { Authorization: 'Bearer token' }, params, { signal }))
    .resolves.toEqual({ success: true })
  expect(fetch).toHaveBeenCalledWith('https://api.example.test/graphql', {
    method: 'POST',
    signal,
    body: JSON.stringify(params),
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer token',
      'x-ow-extra-logging': 'on'
    }
  })
})

test('exposes parsed server errors and HTTP status without rereading the response', async () => {
  response.ok = false
  response.status = 401
  response.text.mockResolvedValue('{"message":"Session expired"}')

  await expect(invoke('https://api.example.test/graphql')).rejects.toMatchObject({
    status: 401,
    body: { message: 'Session expired' }
  })
  expect(response.text).toHaveBeenCalledTimes(1)
})

test('preserves non-JSON responses and transport errors', async () => {
  response.text.mockResolvedValue('Plain response')
  await expect(invoke('https://api.example.test/action')).resolves.toBe('Plain response')

  response.ok = false
  response.status = 503
  await expect(invoke('https://api.example.test/action')).rejects.toMatchObject({
    status: 503,
    body: 'Plain response',
    message: "failed request to 'https://api.example.test/action' with status: 503 and message: Plain response"
  })
})

test('retains existing GET query parameters and omits the JSON request body', async () => {
  await invoke('https://api.example.test/products?category=Home', {}, { search: 'desk lamp' }, { method: 'GET' })

  const [url, options] = fetch.mock.calls[0]
  expect(url.searchParams.get('category')).toBe('Home')
  expect(url.searchParams.get('search')).toBe('desk lamp')
  expect(options.method).toBe('GET')
  expect(options.body).toBeUndefined()
})
