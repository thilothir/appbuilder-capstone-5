import { graphqlRequest } from './api'

// Fragment reused by every query so product fields are defined once
export const PRODUCT_FIELDS = `
  fragment ProductFields on Product {
    id
    slug
    name
    category
    price
    image
  }
`

export const PRODUCT_SEARCH_QUERY = `
  ${PRODUCT_FIELDS}
  query ProductSearch(
    $search: String
    $category: String
    $minPrice: Float
    $maxPrice: Float
    $sort: ProductSort
    $page: Int
    $pageSize: Int
  ) {
    products(
      search: $search
      category: $category
      minPrice: $minPrice
      maxPrice: $maxPrice
      sort: $sort
      page: $page
      pageSize: $pageSize
    ) {
      total
      page
      totalPages
      items { ...ProductFields }
    }
  }
`

export const PRODUCT_DETAILS_QUERY = `
  ${PRODUCT_FIELDS}
  query ProductDetails($id: ID, $slug: String) {
    product(id: $id, slug: $slug) {
      ...ProductFields
      description
      stock
    }
  }
`

export async function gqlQuery (query, variables = {}, options = {}) {
  const res = await graphqlRequest(query, variables, options)
  if (res.errors && res.errors.length) {
    throw new Error(res.errors[0].message)
  }
  return res.data
}
