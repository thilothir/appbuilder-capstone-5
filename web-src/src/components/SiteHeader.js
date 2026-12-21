import React from 'react'
import { Link, NavLink } from 'react-router-dom'

export default function SiteHeader ({ user, onLogout }) {
  return (
    <header className='site-header'>
      <div className='promo-bar'>Free shipping on orders over $50 &middot; 30-day easy returns</div>
      <div className='header-main'>
        <Link to='/' className='brand'>Zynkart</Link>
        <nav aria-label='Main'>
          {user && <NavLink to='/products'>Shop</NavLink>}
          <NavLink to='/actions'>Actions</NavLink>
          {user
            ? <button type='button' className='link-button' onClick={onLogout}>Log out ({user.name})</button>
            : <NavLink to='/login'>Log in / Sign up</NavLink>}
        </nav>
      </div>
    </header>
  )
}
