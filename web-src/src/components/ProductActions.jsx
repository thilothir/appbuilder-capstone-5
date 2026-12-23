import React from 'react'

export default function ProductActions ({ productName }) {
  return (
    <div className='product-actions' role='group' aria-label={`Shopping actions for ${productName}`}>
      <button type='button' className='primary add-to-cart' disabled title='Add to cart is coming soon'>
        <svg aria-hidden='true' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
          <path d='M3 3h2l2.4 12h11.2l2-8H6' />
          <circle cx='9' cy='20' r='1' />
          <circle cx='18' cy='20' r='1' />
        </svg>
        <span>Add to cart</span>
      </button>
      <button type='button' className='add-to-wishlist' disabled aria-label='Add to wishlist' title='Wishlist is coming soon'>
        <svg aria-hidden='true' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>
          <path d='M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z' />
        </svg>
        <span className='wishlist-label'>Wishlist</span>
      </button>
    </div>
  )
}
