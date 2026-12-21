import React from 'react'

function Loading ({ label = 'Loading', children }) {
  return (
    <div role='status' aria-busy='true'>
      <span className='sr-only'>{label}</span>
      <div aria-hidden='true'>{children}</div>
    </div>
  )
}

export function ProductGridSkeleton ({ count = 8 }) {
  return (
    <Loading label='Loading products'>
      <ul className='grid'>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className='card skeleton-card'>
            <div className='skeleton skeleton-image' />
            <div className='skeleton skeleton-line' />
            <div className='skeleton skeleton-line short' />
            <div className='skeleton skeleton-line tiny' />
          </li>
        ))}
      </ul>
    </Loading>
  )
}

export function ProductDetailsSkeleton () {
  return (
    <Loading label='Loading product'>
      <div className='detail'>
        <div className='skeleton skeleton-detail-image' />
        <div className='skeleton-detail-text'>
          <div className='skeleton skeleton-title' />
          <div className='skeleton skeleton-line short' />
          <div className='skeleton skeleton-line tiny' />
          <div className='skeleton skeleton-line' />
          <div className='skeleton skeleton-line' />
          <div className='skeleton skeleton-line short' />
        </div>
      </div>
    </Loading>
  )
}

export function PageSkeleton () {
  return (
    <Loading label='Loading page'>
      <div className='skeleton skeleton-title' />
      <div className='skeleton skeleton-line' />
      <div className='skeleton skeleton-line short' />
    </Loading>
  )
}
