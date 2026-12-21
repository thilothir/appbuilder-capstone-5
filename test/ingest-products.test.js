jest.mock('../actions/db', () => jest.fn())

const connectDB = require('../actions/db')
const { main } = require('../actions/ingest-products')

const product = {
  name: 'Classic Coffee Maker',
  category: 'Home',
  price: 47,
  stock: 3,
  image: 'https://images.unsplash.com/photo-1608354580875-30bd4168b351'
}

let collection
let client

beforeEach(() => {
  jest.clearAllMocks()
  collection = {
    bulkWrite: jest.fn().mockResolvedValue({ matchedCount: 1, modifiedCount: 1 }),
    find: jest.fn(() => ({ toArray: async () => [] })),
    insertMany: jest.fn().mockResolvedValue({ insertedCount: 1 })
  }
  client = {
    collection: jest.fn().mockResolvedValue(collection),
    close: jest.fn().mockResolvedValue()
  }
  connectDB.mockResolvedValue(client)
})

test('repairs only matching placeholders without replacing product data or inserting duplicates', async () => {
  const response = await main({ products: [product], updateImages: true })

  expect(response.statusCode).toBe(200)
  expect(response.body).toMatchObject({ matchedCount: 1, modifiedCount: 1 })
  expect(collection.bulkWrite).toHaveBeenCalledWith([{
    updateMany: {
      filter: {
        name: product.name,
        category: product.category,
        image: { $ne: product.image },
        $or: [{ image: { $regex: '^https://picsum[.]photos/' } }]
      },
      update: { $set: { image: product.image, updatedAt: expect.any(String) } },
      upsert: false
    }
  }])
  expect(collection.insertMany).not.toHaveBeenCalled()
  expect(client.close).toHaveBeenCalledTimes(1)
})

test('reports zero changes when no placeholders remain', async () => {
  collection.bulkWrite.mockResolvedValue({ matchedCount: 0, modifiedCount: 0 })
  const response = await main({ products: [product], updateImages: true })

  expect(response.body).toMatchObject({ matchedCount: 0, modifiedCount: 0 })
  expect(collection.insertMany).not.toHaveBeenCalled()
})

test('replaces the expected shared photo but leaves custom and already-correct images untouched', async () => {
  const previousImage = 'https://images.unsplash.com/shared-photo'
  const response = await main({
    products: [{ ...product, previousImage }],
    updateImages: true
  })

  expect(response.statusCode).toBe(200)
  expect(collection.bulkWrite.mock.calls[0][0][0].updateMany.filter).toEqual({
    name: product.name,
    category: product.category,
    image: { $ne: product.image },
    $or: [
      { image: { $regex: '^https://picsum[.]photos/' } },
      { image: previousImage }
    ]
  })
  expect(collection.insertMany).not.toHaveBeenCalled()
})

test.each(['', null, 'http://example.com/old.jpg'])('rejects an invalid previous image: %s', async (previousImage) => {
  const response = await main({ products: [{ ...product, previousImage }], updateImages: true })

  expect(response.statusCode).toBe(400)
  expect(connectDB).not.toHaveBeenCalled()
})

test.each(['', 'http://example.com/image.jpg'])('rejects an invalid repair image: %s', async (image) => {
  const response = await main({ products: [{ ...product, image }], updateImages: true })

  expect(response.statusCode).toBe(400)
  expect(connectDB).not.toHaveBeenCalled()
})

test('rejects a string repair flag instead of accidentally inserting products', async () => {
  const response = await main({ products: [product], updateImages: 'true' })

  expect(response.statusCode).toBe(400)
  expect(connectDB).not.toHaveBeenCalled()
})

test('surfaces a failed image update and closes the connection', async () => {
  collection.bulkWrite.mockRejectedValue(new Error('Database update failed'))
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const response = await main({ products: [product], updateImages: true })

    expect(response.statusCode).toBe(500)
    expect(response.body.success).toBe(false)
    expect(log).toHaveBeenCalledWith('Ingest products error:', 'Database update failed')
    expect(client.close).toHaveBeenCalledTimes(1)
  } finally {
    log.mockRestore()
  }
})

test('keeps regular bulk ingestion available', async () => {
  const response = await main({ products: [product] })

  expect(response.statusCode).toBe(201)
  expect(collection.insertMany).toHaveBeenCalledWith([
    expect.objectContaining(product)
  ])
  expect(collection.bulkWrite).not.toHaveBeenCalled()
})

describe('product slugs', () => {
  beforeEach(() => {
    collection.find = jest.fn(() => ({ toArray: async () => [{ slug: 'classic-coffee-maker' }] }))
  })

  test('gives each inserted product a unique slug, avoiding existing ones', async () => {
    await main({ products: [product, product, { ...product, name: 'Desk Lamp (LED)' }] })

    const inserted = collection.insertMany.mock.calls[0][0]
    expect(inserted.map((doc) => doc.slug)).toEqual([
      'classic-coffee-maker-2',
      'classic-coffee-maker-3',
      'desk-lamp-led'
    ])
  })

  test('backfills slugs only for products that have none', async () => {
    collection.find = jest.fn(() => ({
      toArray: async () => [
        { _id: 'a1', name: 'Desk Lamp' },
        { _id: 'b2', name: 'Desk Lamp' },
        { _id: 'c3', name: 'Mug', slug: 'mug' }
      ]
    }))

    const response = await main({ backfillSlugs: true })

    expect(response.statusCode).toBe(200)
    expect(response.body.updatedCount).toBe(2)
    const operations = collection.bulkWrite.mock.calls[0][0]
    expect(operations.map((op) => op.updateMany.update.$set.slug)).toEqual(['desk-lamp', 'desk-lamp-2'])
    expect(operations[0].updateMany.filter).toEqual({ _id: { $oid: 'a1' } })
  })

  test('rejects a non-boolean backfillSlugs flag', async () => {
    const response = await main({ backfillSlugs: 'yes' })

    expect(response.statusCode).toBe(400)
  })
})
