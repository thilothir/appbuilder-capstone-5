jest.mock('../actions/db', () => jest.fn())

const connectDB = require('../actions/db')
const jwt = require('jsonwebtoken')
const { main: graphqlMain } = require('../actions/graphql')
const JWT_SECRET = 'graphql-test-secret'
const authorization = `Bearer ${jwt.sign({ sub: 'test-user' }, JWT_SECRET, { expiresIn: '1h' })}`
const main = params => graphqlMain({
  JWT_SECRET,
  __ow_headers: { authorization },
  ...params
})

const documents = [
  { _id: '1', name: 'Headphones', category: 'Electronics', price: 10 },
  { _id: '2', name: 'Keyboard', category: 'Electronics', price: 20 },
  { _id: '3', name: 'Lamp', category: 'Home', price: 30 },
  { _id: '4', name: 'Hidden product', category: 'Electronics', price: 40, isActive: false }
]

const query = `
  query CategorySearch($category: String, $page: Int, $pageSize: Int) {
    products(category: $category, page: $page, pageSize: $pageSize) {
      total
      totalPages
      items { id category }
    }
  }
`

let collection

beforeEach(() => {
  jest.clearAllMocks()
  const matching = (filter) => documents.filter((doc) =>
    doc.isActive !== false && (!filter.category ||
      new RegExp(filter.category.$regex, filter.category.$options).test(doc.category))
  )
  collection = {
    countDocuments: jest.fn(async (filter) => matching(filter).length),
    find: jest.fn((filter) => {
      let offset = 0
      let size = 12
      return {
        skip (value) { offset = value; return this },
        limit (value) { size = value; return this },
        async toArray () { return matching(filter).slice(offset, offset + size) }
      }
    })
  }
  connectDB.mockResolvedValue({
    collection: jest.fn().mockResolvedValue(collection),
    close: jest.fn().mockResolvedValue()
  })
})

test('requires a bearer token before opening the database', async () => {
  const response = await main({ query, __ow_headers: {} })

  expect(response.statusCode).toBe(401)
  expect(response.headers['WWW-Authenticate']).toBe('Bearer')
  expect(connectDB).not.toHaveBeenCalled()
})

test('rejects expired sessions before opening the database', async () => {
  const expired = jwt.sign({ sub: 'test-user' }, JWT_SECRET, { expiresIn: -1 })
  const response = await main({ query, __ow_headers: { authorization: `Bearer ${expired}` } })

  expect(response.statusCode).toBe(401)
  expect(connectDB).not.toHaveBeenCalled()
})

test.each(['electronics', 'Electronics', 'eLeCtRoNiCs', 'Electronic', ' elec '])(
  'finds Electronics using the category text %s',
  async (category) => {
    const response = await main({ query, variables: { category } })

    expect(response.body.errors).toBeUndefined()
    expect(response.body.data.products).toEqual({
      total: 2,
      totalPages: 1,
      items: [
        { id: '1', category: 'Electronics' },
        { id: '2', category: 'Electronics' }
      ]
    })
  }
)

test('uses the same category filter for pagination and total count', async () => {
  const response = await main({
    query,
    variables: { category: 'electronics', page: 2, pageSize: 1 }
  })

  expect(response.body.data.products).toEqual({
    total: 2,
    totalPages: 2,
    items: [{ id: '2', category: 'Electronics' }]
  })
  expect(collection.find).toHaveBeenCalledWith(collection.countDocuments.mock.calls[0][0])
})

test('treats category regex characters as literal search text', async () => {
  const response = await main({ query, variables: { category: '.*' } })

  expect(response.body.data.products.total).toBe(0)
  expect(response.body.data.products.items).toEqual([])
})

test('ignores a whitespace-only category filter', async () => {
  const response = await main({ query, variables: { category: '   ' } })

  expect(response.body.data.products.total).toBe(3)
})

describe('product lookup by slug', () => {
  const slugQuery = `
    query BySlug($slug: String) {
      product(slug: $slug) { id slug name }
    }
  `

  beforeEach(() => {
    collection.findOne = jest.fn(async (filter) =>
      documents.find((doc) => doc.slug === filter.slug && doc.isActive !== false) || null)
    documents[0].slug = 'headphones'
    documents[3].slug = 'hidden-product'
  })

  afterEach(() => {
    delete documents[0].slug
    delete documents[3].slug
  })

  test('finds a product by its stored slug, case-insensitively', async () => {
    const response = await main({ query: slugQuery, variables: { slug: ' Headphones ' } })

    expect(response.body.errors).toBeUndefined()
    expect(response.body.data.product).toEqual({ id: '1', slug: 'headphones', name: 'Headphones' })
    expect(collection.findOne).toHaveBeenCalledWith({ slug: 'headphones', isActive: { $ne: false } })
  })

  test('returns null for unknown, wildcard and inactive slugs', async () => {
    for (const slug of ['does-not-exist', '.*', 'hidden-product']) {
      const response = await main({ query: slugQuery, variables: { slug } })
      expect(response.body.data.product).toBeNull()
    }
  })
})
