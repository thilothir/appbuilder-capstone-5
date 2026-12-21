const { products, imageUpdates } = require('../scripts/seed-products')
const images = require('../scripts/product-images.json')

test('assigns a fixed photo for each seeded product type and variant', () => {
  for (const product of products) {
    const item = product.name.replace(/^(Classic|Modern|Premium) /, '')
    const variant = product.name.split(' ')[0]
    const photo = variant === 'Classic' ? images[item] : images[item].alternates[variant === 'Modern' ? 0 : 1]
    expect(new URL(product.image).pathname).toBe(new URL(photo.image).pathname)
    expect(product.image).not.toContain('picsum')
  }
})

test('uses a different source photograph for every product, not just different URL parameters', () => {
  const sources = products.map((product) => {
    const url = new URL(product.image)
    return url.origin + url.pathname
  })
  expect(new Set(sources).size).toBe(products.length)
})

test('repairs shared photos without sending repair metadata during normal ingestion', () => {
  for (const update of imageUpdates) {
    const item = update.name.replace(/^(Classic|Modern|Premium) /, '')
    expect(update.previousImage).toBe(`${images[item].image}?auto=format&fit=max&w=640&q=75`)
  }
  expect(products.every((product) => product.previousImage === undefined)).toBe(true)
})
