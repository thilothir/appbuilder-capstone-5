import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { gqlQuery, PRODUCT_DETAILS_QUERY } from '../graphql'
import { ProductDetailsSkeleton } from './Skeleton'
import ProductActions from './ProductActions'
import ProductImage from './ProductImage'
import { isObjectId } from '../slug'

export default function ProductDetails () {
  const { slug } = useParams()
  const [product, setProduct] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    setProduct(null)
    setError('')
    // old bookmarks use the product id, new links use the name slug
    const variables = isObjectId(slug) ? { id: slug } : { slug }
    gqlQuery(PRODUCT_DETAILS_QUERY, variables, { signal: controller.signal })
      .then((res) => {
        if (cancelled) return
        if (res.product) setProduct(res.product)
        else setError('Product not found')
      })
      .catch((e) => { if (!cancelled) setError(e.message) })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [slug])

  return (
    <div>
      <p><Link to='/products'>&larr; Back to products</Link></p>
      <div role='status'>
        {error && <p className='error'>{error}</p>}
      </div>
      {!product && !error && <ProductDetailsSkeleton />}
      {product && (
        <article className='detail'>
          {product.image && <ProductImage src={product.image} alt={product.name} width='320' height='240' loading='eager' />}
          <div>
            <h1>{product.name}</h1>
            <p className='muted'>{product.category}</p>
            <p><strong>${Number(product.price).toFixed(2)}</strong></p>
            <p>{product.description}</p>
            <p>{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</p>
            <ProductActions productName={product.name} />
            <p className='product-actions-note muted'>Cart and wishlist features are coming soon.</p>
          </div>
        </article>
      )}
    </div>
  )
}
