import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gqlQuery, PRODUCT_SEARCH_QUERY } from '../graphql'
import { ProductGridSkeleton } from './Skeleton'
import ProductActions from './ProductActions'
import ProductImage from './ProductImage'

const PAGE_SIZE = 12
const EMPTY = { search: '', category: '', minPrice: '', maxPrice: '', sort: '' }

export default function ProductList () {
  const [filters, setFilters] = useState(EMPTY)
  const [{ applied, page }, setQuery] = useState({ applied: EMPTY, page: 1 })
  const [{ data, error, loading }, setResult] = useState({
    data: { items: [], total: 0, totalPages: 0 },
    error: '',
    loading: true
  })
  const priceError = [filters.minPrice, filters.maxPrice].some(value =>
    value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0))
    ? 'Enter a valid, non-negative price.'
    : filters.minPrice !== '' && filters.maxPrice !== '' && Number(filters.minPrice) > Number(filters.maxPrice)
      ? 'Minimum price must not exceed maximum price.'
      : ''
  const activeFilters = [
    { key: 'search', label: `Search: ${filters.search.trim()}` },
    { key: 'category', label: `Category: ${filters.category.trim()}` },
    { key: 'minPrice', label: `Min: $${filters.minPrice}` },
    { key: 'maxPrice', label: `Max: $${filters.maxPrice}` }
  ].filter(({ key }) => filters[key].trim() !== '')

  useEffect(() => {
    if (priceError || filters === applied) return
    const timer = setTimeout(() => {
      setQuery({ applied: filters, page: 1 })
    }, 350)
    return () => clearTimeout(timer)
  }, [filters, applied, priceError])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    setResult(previous => ({ ...previous, loading: true, error: '' }))

    const variables = { page, pageSize: PAGE_SIZE }
    if (applied.search.trim()) variables.search = applied.search.trim()
    if (applied.category.trim()) variables.category = applied.category.trim()
    if (applied.minPrice !== '') variables.minPrice = Number(applied.minPrice)
    if (applied.maxPrice !== '') variables.maxPrice = Number(applied.maxPrice)
    if (applied.sort) variables.sort = applied.sort

    gqlQuery(PRODUCT_SEARCH_QUERY, variables, { signal: controller.signal })
      .then((res) => {
        if (!cancelled) setResult({ data: res.products, error: '', loading: false })
      })
      .catch((e) => {
        if (!cancelled) setResult(previous => ({ ...previous, error: e.message, loading: false }))
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [applied, page])

  const update = (e) => setFilters({ ...filters, [e.target.name]: e.target.value })

  function apply (next) {
    setQuery({ applied: next, page: 1 })
  }

  function changeSort (e) {
    const sort = e.target.value
    const next = { ...filters, sort }
    setFilters(next)
    apply(priceError ? { ...applied, sort } : next)
  }

  function reset () {
    setFilters(EMPTY)
    apply(EMPTY)
  }

  return (
    <div className='product-list'>
      <header className='catalog-heading'>
        <div>
          <h1>Products</h1>
          <p className='muted'>Find your next favourite. Explore, filter and discover.</p>
        </div>
      </header>
      <div className='catalog-layout'>
        <aside className='catalog-sidebar' aria-label='Product filters'>
          <form
            className='filters'
            role='search'
            aria-label='Filter products'
            onSubmit={(e) => { e.preventDefault(); if (!priceError) apply(filters) }}
          >
            <div className='filter-heading'>
              <span className='filter-title'>Filters {activeFilters.length > 0 && <span className='filter-count'>{activeFilters.length}</span>}</span>
              <button type='button' className='filter-clear' disabled={!activeFilters.length && !filters.sort} onClick={reset}>Clear all</button>
            </div>
            <div className='filter-fields'>
              <div className='field filter-search'>
                <label htmlFor='search'>Search products</label>
                <div className='search-control'>
                  <svg aria-hidden='true' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8'>
                    <circle cx='10.5' cy='10.5' r='6.5' />
                    <path d='m16 16 4 4' />
                  </svg>
                  <input id='search' name='search' type='search' placeholder='What are you looking for?' value={filters.search} onChange={update} />
                </div>
              </div>
              <div className='field'>
                <label htmlFor='category'>Category</label>
                <input id='category' name='category' placeholder='Search any category' value={filters.category} onChange={update} />
              </div>
              <fieldset className='price-filter' aria-describedby={priceError ? 'price-error' : undefined}>
                <legend>Price range</legend>
                <div className='price-inputs'>
                  <div className='price-control'>
                    <span aria-hidden='true'>$</span>
                    <label className='sr-only' htmlFor='minPrice'>Minimum price</label>
                    <input id='minPrice' name='minPrice' type='number' min='0' step='any' placeholder='Min' aria-invalid={Boolean(priceError)} value={filters.minPrice} onChange={update} />
                  </div>
                  <span className='muted' aria-hidden='true'>to</span>
                  <div className='price-control'>
                    <span aria-hidden='true'>$</span>
                    <label className='sr-only' htmlFor='maxPrice'>Maximum price</label>
                    <input id='maxPrice' name='maxPrice' type='number' min='0' step='any' placeholder='Max' aria-invalid={Boolean(priceError)} value={filters.maxPrice} onChange={update} />
                  </div>
                </div>
              </fieldset>
            </div>
            {priceError && <p id='price-error' className='error filter-error' role='alert'>{priceError}</p>}
            <p className='filter-hint muted'>Results update automatically as you refine your search.</p>
            {activeFilters.length > 0 && (
              <div className='filter-chips' aria-label='Selected filters'>
                {activeFilters.map(({ key, label }) => (
                  <button key={key} type='button' className='filter-chip' aria-label={`Remove ${label}`} onClick={() => setFilters({ ...filters, [key]: '' })}>
                    {label}<span aria-hidden='true'>&times;</span>
                  </button>
                ))}
              </div>
            )}
          </form>
        </aside>
        <section className='catalog-results' aria-label='Product results'>
          <div className='results-toolbar'>
            <p className='results-count' role='status'>
              {loading || (filters !== applied && !priceError)
                ? 'Updating products...'
                : error ? 'Products unavailable' : <><strong>{data.total}</strong> {data.total === 1 ? 'product' : 'products'} found</>}
            </p>
            <div className='sort-control'>
              <label htmlFor='sort'>Sort by</label>
              <select id='sort' name='sort' value={filters.sort} onChange={changeSort}>
                <option value=''>Recommended</option>
                <option value='PRICE_ASC'>Price: low to high</option>
                <option value='PRICE_DESC'>Price: high to low</option>
                <option value='NAME_ASC'>Name: A-Z</option>
                <option value='NAME_DESC'>Name: Z-A</option>
                <option value='NEWEST'>Newest arrivals</option>
              </select>
            </div>
          </div>

          <div role='status'>
            {error && <p className='error'>{error}</p>}
            {!loading && !error && data.items.length === 0 && (
              <div className='catalog-empty'>
                <h2>No products found</h2>
                <p className='muted'>Try another search or clear your filters to explore more products.</p>
                <button type='button' onClick={reset}>Clear all filters</button>
              </div>
            )}
          </div>

          {loading
            ? <ProductGridSkeleton count={PAGE_SIZE} />
            : !error && (
              <ul className='grid'>
                {data.items.map((p, i) => (
                  <li key={p.id} className='card product-card'>
                    <Link to={`/products/${p.slug || p.id}`} className='product-card-link'>
                      {p.image && (
                        <ProductImage
                          src={p.image}
                          alt=''
                          width='200'
                          height='140'
                          loading={i < 4 ? 'eager' : 'lazy'}
                        />
                      )}
                      <h2 className='card-title'>{p.name}</h2>
                      <div className='muted'>{p.category}</div>
                      <strong>${Number(p.price).toFixed(2)}</strong>
                    </Link>
                    <ProductActions productName={p.name} />
                  </li>
                ))}
              </ul>
              )}

          {!loading && !error && data.totalPages > 1 && (
            <nav className='pager' aria-label='Pagination'>
              <button type='button' disabled={page <= 1} onClick={() => setQuery({ applied, page: page - 1 })}>Previous</button>
              <span>Page {page} of {data.totalPages} ({data.total} products)</span>
              <button type='button' disabled={page >= data.totalPages} onClick={() => setQuery({ applied, page: page + 1 })}>Next</button>
            </nav>
          )}
        </section>
      </div>
    </div>
  )
}
