const { graphql, buildSchema } = require('graphql');
const connectDB = require('../db');
const { authenticate, AuthenticationError, unauthorized } = require('../auth');

const schema = buildSchema(`
  enum ProductSort {
    PRICE_ASC
    PRICE_DESC
    NAME_ASC
    NAME_DESC
    NEWEST
  }

  type Product {
    id: ID!
    slug: String
    name: String!
    description: String
    price: Float!
    category: String!
    image: String
    stock: Int
    isActive: Boolean
  }

  type ProductPage {
    items: [Product!]!
    total: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
  }

  type Query {
    products(
      search: String
      category: String
      minPrice: Float
      maxPrice: Float
      sort: ProductSort
      page: Int = 1
      pageSize: Int = 12
    ): ProductPage!
    product(id: ID, slug: String): Product
  }
`);

const SORTS = {
  PRICE_ASC: { price: 1, _id: 1 },
  PRICE_DESC: { price: -1, _id: 1 },
  NAME_ASC: { name: 1, _id: 1 },
  NAME_DESC: { name: -1, _id: 1 },
  NEWEST: { createdAt: -1, _id: 1 }
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toProduct = (doc) => ({
  id: String(doc._id),
  slug: doc.slug,
  name: doc.name,
  description: doc.description,
  price: doc.price,
  category: doc.category,
  image: doc.image,
  stock: doc.stock,
  isActive: doc.isActive
});

async function findOne(collection, filter) {
  try {
    return await collection.findOne(filter);
  } catch (error) {
    if (/not found/i.test(error.message)) return null;
    throw error;
  }
}

const rootValue = {
  async products(args, { products }) {
    const pageSize = Math.min(Math.max(args.pageSize || 12, 1), 100);
    const page = Math.max(args.page || 1, 1);

    const query = { isActive: { $ne: false } };
    if (args.search && args.search.trim()) {
      query.name = { $regex: escapeRegex(args.search.trim()), $options: 'i' };
    }
    if (args.category && args.category.trim()) {
      query.category = { $regex: escapeRegex(args.category.trim()), $options: 'i' };
    }

    const price = {};
    if (args.minPrice != null) price.$gte = args.minPrice;
    if (args.maxPrice != null) price.$lte = args.maxPrice;
    if (Object.keys(price).length) query.price = price;

    let cursor = products.find(query);
    if (SORTS[args.sort]) cursor = cursor.sort(SORTS[args.sort]);
    const [total, docs] = await Promise.all([
      products.countDocuments(query),
      cursor.skip((page - 1) * pageSize).limit(pageSize).toArray()
    ]);

    return {
      items: docs.map(toProduct),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    };
  },

  async product({ id, slug }, { products }) {
    if (slug && slug.trim()) {
      const doc = await findOne(products, {
        slug: slug.trim().toLowerCase(),
        isActive: { $ne: false }
      });
      return doc ? toProduct(doc) : null;
    }

    if (!id) return null;
    const trimmed = id.trim();
    let doc = null;

    // _id is stored as an ObjectId, so try the extended-JSON form first
    if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
      doc = await findOne(products, { _id: { $oid: trimmed } });
    }
    if (!doc) {
      doc = await findOne(products, { _id: trimmed });
    }
    return doc ? toProduct(doc) : null;
  }
};

async function main(params) {
  let client;

  try {
    authenticate(params);
    const { query, variables, operationName } = params;

    if (typeof query !== 'string' || !query.trim() || query.length > 10000) {
      return {
        statusCode: 400,
        body: { errors: [{ message: 'A GraphQL "query" string is required' }] }
      };
    }

    client = await connectDB(params);
    const products = await client.collection('products');

    const result = await graphql({
      schema,
      source: query,
      rootValue,
      contextValue: { products },
      variableValues: variables || {},
      operationName
    });

    return { statusCode: 200, body: result };
  } catch (error) {
    if (error instanceof AuthenticationError) return unauthorized(error);
    console.error('GraphQL action error:', error.message);

    return {
      statusCode: 500,
      body: { errors: [{ message: 'Unable to process GraphQL request' }] }
    };
  } finally {
    if (client) {
      await client.close();
    }
  }
}

exports.main = main;
