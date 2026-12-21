import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signIn, signUp, saveSession } from '../api'

export default function Login ({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const mounted = useRef(false)
  const navigate = useNavigate()
  const isSignup = mode === 'signup'

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  function switchMode () {
    setError('')
    setMode(isSignup ? 'login' : 'signup')
  }

  async function submit (e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (isSignup) {
        await signUp(form)
        if (!mounted.current) return
        setInfo('Account created. Please log in.')
        setMode('login')
      } else {
        const res = await signIn({ email: form.email, password: form.password })
        if (!mounted.current) return
        saveSession(res.token, res.user)
        setBusy(false)
        onAuth(res.user)
        navigate('/products')
        return
      }
    } catch (err) {
      if (!mounted.current) return
      setError(err.message)
    }
    if (mounted.current) setBusy(false)
  }

  return (
    <div className='auth-page'>
      <form onSubmit={submit} className='auth-card'>
        <p className='auth-brand'>Zynkart</p>
        <p className='auth-tagline'>{isSignup ? 'Create your account to start shopping' : 'Welcome back, sign in to continue'}</p>
        <h1>{isSignup ? 'Sign up' : 'Log in'}</h1>
        {isSignup && (
          <div className='field'>
            <label htmlFor='name'>Name</label>
            <input id='name' name='name' autoComplete='name' value={form.name} onChange={update} required />
          </div>
        )}
        <div className='field'>
          <label htmlFor='email'>Email</label>
          <input id='email' name='email' type='email' autoComplete='email' value={form.email} onChange={update} required />
        </div>
        <div className='field'>
          <label htmlFor='password'>Password{isSignup ? ' (12-72 characters)' : ''}</label>
          <input
            id='password'
            name='password'
            type='password'
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            minLength={isSignup ? 12 : undefined}
            maxLength={72}
            value={form.password}
            onChange={update}
            required
          />
        </div>
        <div role='status'>
          {error && <p className='error'>{error}</p>}
          {info && <p className='success'>{info}</p>}
        </div>
        <button type='submit' className='primary auth-submit' disabled={busy}>
          {busy ? 'Please wait...' : isSignup ? 'Sign up' : 'Log in'}
        </button>
        <p className='auth-switch'>
          <button type='button' className='link-button' onClick={switchMode}>
            {isSignup ? 'Have an account? Log in' : 'Need an account? Sign up'}
          </button>
        </p>
        </form>
      </div>
    )
  }
