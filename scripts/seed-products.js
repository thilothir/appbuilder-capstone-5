// Usage: node scripts/seed-products.js <IMS_ACCESS_TOKEN> <IMS_ORG_ID>
// Calls the ingest-products action, which requires Adobe IMS auth.
const config = require('../web-src/src/config.json')
const productImages = require('./product-images.json')

const categories = ['Electronics', 'Clothing', 'Home', 'Books', 'Sports']
const adjectives = ['Classic', 'Modern', 'Premium']
const items = {
  Electronics: ['Headphones', 'Smart Speaker', 'Keyboard', 'Webcam'],
  Clothing: ['T-Shirt', 'Hoodie', 'Jacket', 'Sneakers'],
  Home: ['Desk Lamp', 'Coffee Maker', 'Throw Pillow', 'Wall Clock'],
  Books: ['Cookbook', 'Novel', 'Travel Guide', 'Notebook'],
  Sports: ['Yoga Mat', 'Water Bottle', 'Dumbbell Set', 'Running Belt']
}

const products = []
const imageUpdates = []
const imageURL = (image) => image.startsWith('https://burst.shopifycdn.com/')
  ? `${image}?width=640&format=pjpg`
  : `${image}?auto=format&fit=max&w=640&q=75`
categories.forEach((category, c) => {
  items[category].forEach((item, i) => {
    adjectives.forEach((adj, a) => {
      const photo = a === 0 ? productImages[item] : productImages[item].alternates[a - 1]
      const product = {
        name: `${adj} ${item}`,
        description: `${adj} ${item.toLowerCase()} from our ${category.toLowerCase()} range.`,
        category,
        price: Number((10 + c * 15 + i * 7 + a * 3.5).toFixed(2)),
        stock: (i + a) * 5 + 3,
        image: imageURL(photo.image)
      }
      products.push(product)
      imageUpdates.push({ ...product, previousImage: imageURL(productImages[item].image) })
    })
  })
})

async function main () {
  const args = process.argv.slice(2)
  const updateImages = args.includes('--update-images')
  const payload = updateImages
    ? { products: imageUpdates, updateImages: true }
    : { products }
  if (args.includes('--payload')) {
    console.log(JSON.stringify(payload))
    return
  }
  const [token, org] = args.filter((arg) => !arg.startsWith('--'))
  if (!token || !org) {
    throw new Error('Usage: node scripts/seed-products.js <IMS_ACCESS_TOKEN> <IMS_ORG_ID> [--update-images]')
  }

  const res = await fetch(config['ingest-products'], {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'x-gw-ims-org-id': org
    },
    body: JSON.stringify(payload)
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Ingest failed (${res.status}): ${text}`)
  console.log(res.status, text)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

module.exports = { products, imageUpdates }
