jest.mock('../actions/db', () => jest.fn())

const connectDB = require('../actions/db')
const bcrypt = require('bcryptjs')
const { main } = require('../actions/sign-up')

const validParams = {
  name: ' Asha ',
  email: 'Asha@Example.com',
  password: 'a-long-password-1'
}

let users
let client

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  users = {
    findOne: jest.fn().mockResolvedValue(null),
    insertOne: jest.fn().mockResolvedValue({ insertedId: 'abc123' })
  }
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
  ['missing name', { name: '' }],
  ['invalid email', { email: 'not-an-email' }],
  ['password shorter than 12 characters', { password: 'short' }],
  ['password longer than 72 characters', { password: 'x'.repeat(73) }]
])('rejects %s with 400 and never touches the database', async (_label, override) => {
  const response = await main({ ...validParams, ...override })

  expect(response.statusCode).toBe(400)
  expect(response.body.success).toBe(false)
  expect(connectDB).not.toHaveBeenCalled()
})

test('creates the user with a normalised email and a hashed password', async () => {
  const response = await main(validParams)

  expect(response.statusCode).toBe(201)
  expect(response.body).toMatchObject({ success: true, userId: 'abc123' })
  expect(users.findOne).toHaveBeenCalledWith({ email: 'asha@example.com' })

  const saved = users.insertOne.mock.calls[0][0]
  expect(saved.name).toBe('Asha')
  expect(saved.email).toBe('asha@example.com')
  expect(saved.password).toBeUndefined()
  expect(await bcrypt.compare(validParams.password, saved.passwordHash)).toBe(true)
  expect(client.close).toHaveBeenCalled()
})

test('returns 409 when the email is already registered', async () => {
  users.findOne.mockResolvedValue({ _id: '1' })

  const response = await main(validParams)

  expect(response.statusCode).toBe(409)
  expect(users.insertOne).not.toHaveBeenCalled()
  expect(client.close).toHaveBeenCalled()
})

test('treats a "not found" database error as no existing user', async () => {
  users.findOne.mockRejectedValue(new Error('Collection not found'))

  const response = await main(validParams)

  expect(response.statusCode).toBe(201)
})

test('returns a generic 500 and still closes the connection on failure', async () => {
  users.insertOne.mockRejectedValue(new Error('db exploded'))

  const response = await main(validParams)

  expect(response.statusCode).toBe(500)
  expect(response.body.message).toBe('Registration failed')
  expect(client.close).toHaveBeenCalled()
})
