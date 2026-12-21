import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gqlQuery, PRODUCT_SEARCH_QUERY } from '../graphql'
import { ProductGridSkeleton } from './Skeleton'

const PAGE_SIZE = 12
const EMPTY = { search: '', category: '', minPrice: '', maxPrice: '', sort: '' }

export default function ProductList () {
  const [filters, setFilters] = useState(EMPTY)
  const [applied, setApplied] = useState(EMPTY)
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, totalPages: 0 })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    const variables = { page, pageSize: PAGE_SIZE }
    if (applied.search.trim()) variables.search = applied.search.trim()
    if (applied.category.trim()) variables.category = applied.category.trim()
    if (applied.minPrice !== '') variables.minPrice = Number(applied.minPrice)
    if (applied.maxPrice !== '') variables.maxPrice = Number(applied.maxPrice)
    if (applied.sort) variables.sort = applied.sort

    gqlQuery(PRODUCT_SEARCH_QUERY, variables)
      .then((res) => { if (!cancelled) setData(res.products) })
      .catch((e) => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [applied, page])

  const update = (e) => setFilters({ ...filters, [e.target.name]: e.target.value })

  function apply (next) {
    setPage(1)
    setApplied(next)
  }

  function changeSort (e) {
    const next = { ...filters, sort: e.target.value }
    setFilters(next)
    apply(next)
  }

  function reset () {
    setFilters(EMPTY)
    apply(EMPTY)
  }

  return (
    <div>
      <h1>Products</h1>
      <form
        className='filters'
        role='search'
        onSubmit={(e) => { e.preventDefault(); apply(filters) }}
      >
        <div className='field'>
          <label htmlFor='search'>Search</label>
          <input id='search' name='search' placeholder='Product name' value={filters.search} onChange={update} />
        </div>
        <div className='field'>
          <label htmlFor='category'>Category</label>
          <input id='category' name='category' value={filters.category} onChange={update} />
        </div>
        <div className='field'>
          <label htmlFor='minPrice'>Min price</label>
          <input id='minPrice' name='minPrice' type='number' min='0' value={filters.minPrice} onChange={update} />
        </div>
        <div className='field'>
          <label htmlFor='maxPrice'>Max price</label>
          <input id='maxPrice' name='maxPrice' type='number' min='0' value={filters.maxPrice} onChange={update} />
        </div>
        <div className='field'>
          <label htmlFor='sort'>Sort by</label>
          <select id='sort' name='sort' value={filters.sort} onChange={changeSort}>
            <option value=''>Default</option>
            <option value='PRICE_ASC'>Price: low to high</option>
            <option value='PRICE_DESC'>Price: high to low</option>
            <option value='NAME_ASC'>Name: A-Z</option>
            <option value='NAME_DESC'>Name: Z-A</option>
            <option value='NEWEST'>Newest</option>
          </select>
        </div>
        <button type='submit' className='primary'>Apply</button>
        <button type='button' onClick={reset}>Reset</button>
      </form>

      <div role='status'>
        {error && <p className='error'>{error}</p>}
        {!loading && !error && data.items.length === 0 && <p>No products found.</p>}
      </div>

      {loading
        ? <ProductGridSkeleton count={PAGE_SIZE} />
        : (
          <ul className='grid'>
            {data.items.map((p, i) => (
              <li key={p.id}>
                <Link to={`/products/${p.slug || p.id}`} className='card'>
                  {p.image && (
                    <img
                      src={p.image}
                      alt=''
                      width='200'
                      height='140'
                      loading={i < 4 ? 'eager' : 'lazy'}
                      decoding='async'
                      onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
                    />
                  )}
                  <h2 className='card-title'>{p.name}</h2>
                  <div className='muted'>{p.category}</div>
                  <strong>${Number(p.price).toFixed(2)}</strong>
                </Link>
              </li>
            ))}
          </ul>
          )}

      {data.totalPages > 1 && (
        <nav className='pager' aria-label='Pagination'>
          <button type='button' disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {data.totalPages} ({data.total} products)</span>
          <button type='button' disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  )
}
