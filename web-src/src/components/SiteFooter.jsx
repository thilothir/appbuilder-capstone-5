import React from 'react'
import { Link } from 'react-router-dom'

export default function SiteFooter ({ user }) {
  return (
    <footer className='site-footer'>
      <div className='footer-columns'>
        <section>
          <h2 className='footer-brand'>Zynkart</h2>
          <p>Quality everyday essentials, delivered to your door.</p>
        </section>
        <section>
          <h2>Shop</h2>
          <ul>
            <li><Link to='/products'>All products</Link></li>
          </ul>
        </section>
        <section>
          <h2>Account</h2>
          <ul>
            <li>{user ? <Link to='/products'>Continue shopping</Link> : <Link to='/login'>Log in / Sign up</Link>}</li>
          </ul>
        </section>
        <section>
          <h2>Customer care</h2>
          <ul>
            <li>Free shipping over $50</li>
            <li>30-day easy returns</li>
            <li>Secure checkout</li>
          </ul>
        </section>
      </div>
      <p className='footer-copy'>&copy; {new Date().getFullYear()} Zynkart. All rights reserved.</p>
    </footer>
  )
}
