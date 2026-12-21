jest.mock('../actions/db', () => jest.fn())

const connectDB = require('../actions/db')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { main } = require('../actions/sign-in')

const JWT_SECRET = 'test-secret'
const password = 'a-long-password-1'

let users
let client
let storedUser

beforeAll(async () => {
  storedUser = {
    _id: 'user-1',
    name: 'Asha',
    email: 'asha@example.com',
    passwordHash: await bcrypt.hash(password, 4)
  }
})

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  users = { findOne: jest.fn().mockResolvedValue(storedUser) }
  client = {
    collection: jest.fn().mockResolvedValue(users),
    close: jest.fn().mockResolvedValue()
  }
  connectDB.mockResolvedValue(client)
})

afterEach(() => {
  console.error.mockRestore()
})

test.each([
  ['no email', { password }],
  ['blank email', { email: '  ', password }],
  ['no password', { email: 'asha@example.com' }]
])('rejects %s with 400', async (_label, params) => {
  const response = await main({ ...params, JWT_SECRET })

  expect(response.statusCode).toBe(400)
  expect(connectDB).not.toHaveBeenCalled()
})

test('returns a signed 1 hour token and the public user fields', async () => {
  const response = await main({ email: ' Asha@Example.com ', password, JWT_SECRET })

  expect(response.statusCode).toBe(200)
  expect(users.findOne).toHaveBeenCalledWith({ email: 'asha@example.com' })
  expect(response.body.user).toEqual({ id: 'user-1', name: 'Asha', email: 'asha@example.com' })
  expect(response.body).not.toHaveProperty('passwordHash')

  const payload = jwt.verify(response.body.token, JWT_SECRET, { algorithms: ['HS256'] })
  expect(payload.sub).toBe('user-1')
  expect(payload.exp - payload.iat).toBe(3600)
  expect(client.close).toHaveBeenCalled()
})

test('gives the same 401 for a wrong password and an unknown email', async () => {
  const wrongPassword = await main({ email: 'asha@example.com', password: 'wrong-password-1', JWT_SECRET })

  users.findOne.mockResolvedValue(null)
  const unknownEmail = await main({ email: 'nobody@example.com', password, JWT_SECRET })

  expect(wrongPassword.statusCode).toBe(401)
  expect(unknownEmail.statusCode).toBe(401)
  expect(wrongPassword.body).toEqual(unknownEmail.body)
})

test('fails safely when JWT_SECRET is not configured', async () => {
  const response = await main({ email: 'asha@example.com', password })

  expect(response.statusCode).toBe(500)
  expect(response.body.message).toBe('Unable to login')
})
