import React, { Component, Suspense, lazy, useEffect, useState } from 'react'
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import ProtectedRoute from './ProtectedRoute'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import { PageSkeleton } from './Skeleton'
import { getUser, clearSession, SESSION_CLEARED_EVENT } from '../api'

const Login = lazy(() => import('./Login'))
const ProductList = lazy(() => import('./ProductList'))
const ProductDetails = lazy(() => import('./ProductDetails'))
const ActionsForm = lazy(() => import('./ActionsForm'))

class ErrorBoundary extends Component {
  constructor (props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError (error) {
    return { error }
  }

  render () {
    if (this.state.error) {
      return (
        <main className='container'>
          <h1>Something went wrong</h1>
          <p>{this.state.error.message}</p>
        </main>
      )
    }
    return this.props.children
  }
}

export default function App () {
  const [user, setUser] = useState(getUser)

  useEffect(() => {
    const onSessionCleared = () => setUser(null)
    window.addEventListener(SESSION_CLEARED_EVENT, onSessionCleared)
    return () => window.removeEventListener(SESSION_CLEARED_EVENT, onSessionCleared)
  }, [])

  const logout = () => {
    clearSession()
    setUser(null)
  }
  const guard = (page) => (
    user
      ? <ProtectedRoute onInvalid={() => setUser(null)}>{page}</ProtectedRoute>
      : <Navigate to='/login' replace />
  )

  return (
    <ErrorBoundary>
      <Router>
        {user && <SiteHeader user={user} onLogout={logout} />}
        <main className='container'>
          <Suspense fallback={<PageSkeleton />}>
            <Routes>
              <Route path='/' element={<Navigate to='/products' replace />} />
              <Route path='/login' element={<Login onAuth={setUser} />} />
              <Route path='/actions' element={<ActionsForm />} />
              <Route path='/products' element={guard(<ProductList />)} />
              <Route path='/products/:slug' element={guard(<ProductDetails />)} />
              <Route path='*' element={<Navigate to='/products' replace />} />
            </Routes>
          </Suspense>
        </main>
        {user && <SiteFooter user={user} />}
      </Router>
    </ErrorBoundary>
  )
}
