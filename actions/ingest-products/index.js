const connectDB = require('../db');
const { uniqueSlug } = require('../slug');

const MAX_BATCH = 500;

async function loadProducts(collection) {
  try {
    return await collection.find({}).toArray();
  } catch (error) {
    if (/not found/i.test(error.message)) return [];
    throw error;
  }
}

function normalize(p) {
  if (!p || typeof p !== 'object') return null;
  const price = Number(p.price);
  const stock = p.stock === undefined ? 0 : Number(p.stock);

  if (
    typeof p.name !== 'string' || !p.name.trim() ||
    typeof p.category !== 'string' || !p.category.trim() ||
    isNaN(price) || price < 0 ||
    isNaN(stock) || stock < 0
  ) {
    return null;
  }

  const now = new Date().toISOString();
  return {
    name: p.name.trim(),
    description: typeof p.description === 'string' ? p.description : '',
    price,
    category: p.category.trim(),
    image: typeof p.image === 'string' ? p.image : '',
    stock,
    isActive: p.isActive !== false,
    createdAt: now,
    updatedAt: now
  };
}

async function main(params) {
  let client;

  try {
    if (params.updateImages !== undefined && typeof params.updateImages !== 'boolean') {
      return {
        statusCode: 400,
        body: { success: false, message: '"updateImages" must be a boolean' }
      };
    }

    if (params.backfillSlugs !== undefined && typeof params.backfillSlugs !== 'boolean') {
      return {
        statusCode: 400,
        body: { success: false, message: '"backfillSlugs" must be a boolean' }
      };
    }

    if (params.backfillSlugs) {
      client = await connectDB(params);
      const collection = await client.collection('products');
      const existing = await loadProducts(collection);
      const taken = new Set(existing.map((doc) => doc.slug).filter(Boolean));
      const missing = existing.filter((doc) => !doc.slug && typeof doc.name === 'string');

      if (missing.length) {
        await collection.bulkWrite(missing.map((doc) => ({
          updateMany: {
            filter: { _id: { $oid: String(doc._id) } },
            update: { $set: { slug: uniqueSlug(doc.name, taken) } },
            upsert: false
          }
        })));
      }
      return {
        statusCode: 200,
        body: { success: true, message: 'Product slugs updated', updatedCount: missing.length }
      };
    }

    let { products } = params;

    if (typeof products === 'string') {
      try {
        products = JSON.parse(products);
      } catch (e) {
        products = null;
      }
    }

    if (!Array.isArray(products) || !products.length || products.length > MAX_BATCH) {
      return {
        statusCode: 400,
        body: {
          success: false,
          message: `"products" must be an array of 1-${MAX_BATCH} items`
        }
      };
    }

    const docs = products.map(normalize);
    const invalid = docs.reduce((acc, d, i) => (d ? acc : acc.concat(i)), []);

    if (invalid.length) {
      return {
        statusCode: 400,
        body: {
          success: false,
          message: 'Each product needs name, category and a non-negative price',
          invalidIndexes: invalid
        }
      };
    }

    if (params.updateImages && docs.some((doc) => !/^https:\/\/\S+$/.test(doc.image))) {
      return {
        statusCode: 400,
        body: { success: false, message: 'Image updates require an HTTPS image URL for every product' }
      };
    }

    if (params.updateImages && products.some((product) =>
      product.previousImage !== undefined && !(
        typeof product.previousImage === 'string' &&
        /^https:\/\/\S+$/.test(product.previousImage)
      )
    )) {
      return {
        statusCode: 400,
        body: { success: false, message: '"previousImage" must be an HTTPS image URL when provided' }
      };
    }

    client = await connectDB(params);
    const collection = await client.collection('products');

    if (params.updateImages) {
      const result = await collection.bulkWrite(docs.map((doc, i) => ({
        updateMany: {
          filter: {
            name: doc.name,
            category: doc.category,
            image: { $ne: doc.image },
            $or: [
              { image: { $regex: '^https://picsum[.]photos/' } },
              ...(products[i].previousImage ? [{ image: products[i].previousImage }] : [])
            ]
          },
          update: { $set: { image: doc.image, updatedAt: doc.updatedAt } },
          upsert: false
        }
      })));
      return {
        statusCode: 200,
        body: {
          success: true,
          message: 'Product images updated',
          matchedCount: result.matchedCount,
          modifiedCount: result.modifiedCount
        }
      };
    }

    const taken = new Set((await loadProducts(collection)).map((doc) => doc.slug).filter(Boolean));
    docs.forEach((doc) => { doc.slug = uniqueSlug(doc.name, taken); });

    const result = await collection.insertMany(docs);

    return {
      statusCode: 201,
      body: {
        success: true,
        message: 'Products ingested successfully',
        insertedCount: result.insertedCount !== undefined ? result.insertedCount : docs.length
      }
    };
  } catch (error) {
    console.error('Ingest products error:', error.message);

    return {
      statusCode: 500,
      body: { success: false, message: 'Unable to ingest products' }
    };
  } finally {
    if (client) {
      await client.close();
    }
  }
}

exports.main = main;
