import React, { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getToken, validateToken, clearSession } from '../api'
import { PageSkeleton } from './Skeleton'

// Renders children only when the stored JWT is accepted by the validate-token action
export default function ProtectedRoute ({ children, onInvalid }) {
  const [status, setStatus] = useState(() => getToken() ? 'checking' : 'invalid')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const token = getToken()
    if (!token) {
      setStatus('invalid')
      return
    }
    let cancelled = false
    const controller = new AbortController()
    setStatus('checking')
    setError('')
    validateToken({ signal: controller.signal })
      .then(() => { if (!cancelled) setStatus('valid') })
      .catch((e) => {
        if (cancelled) return
        if (e.status === 401) {
          clearSession()
          if (onInvalid) onInvalid()
          setStatus('invalid')
        } else {
          setError(e.message)
          setStatus('error')
        }
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [attempt])

  if (status === 'checking') return <PageSkeleton />
  if (status === 'invalid') return <Navigate to='/login' replace />
  if (status === 'error') {
    return (
      <div role='alert'>
        <p className='error'>{error}</p>
        <button type='button' onClick={() => setAttempt(attempt + 1)}>Try again</button>
      </div>
    )
  }
  return children
}
