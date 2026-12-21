import React, { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getToken, validateToken, clearSession } from '../api'
import { PageSkeleton } from './Skeleton'

// Renders children only when the stored JWT is accepted by the validate-token action
export default function ProtectedRoute ({ children, onInvalid }) {
  const [status, setStatus] = useState(getToken() ? 'checking' : 'invalid')

  useEffect(() => {
    const token = getToken()
    if (!token) return
    let cancelled = false
    validateToken(token)
      .then(() => { if (!cancelled) setStatus('valid') })
      .catch(() => {
        if (cancelled) return
        clearSession()
        if (onInvalid) onInvalid()
        setStatus('invalid')
      })
    return () => { cancelled = true }
  }, [])

  if (status === 'checking') return <PageSkeleton />
  if (status === 'invalid') return <Navigate to='/login' replace />
  return children
}
