import React, { useState } from 'react'
import allActions from '../config.json'
import actionWebInvoke from '../utils'
import { getToken } from '../api'

// config.json lists each action twice; keep only the "package/action" keys
const actions = Object.keys(allActions).filter((key) => key.includes('/'))

const parseJson = (text) => {
  if (!text.trim()) return {}
  return JSON.parse(text)
}

export default function ActionsForm () {
  const [selected, setSelected] = useState('')
  const [headers, setHeaders] = useState('')
  const [params, setParams] = useState('')
  const [result, setResult] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function invoke (e) {
    e.preventDefault()
    setBusy(true)
    setFailed(false)
    const started = Date.now()
    try {
      const requestHeaders = parseJson(headers)
      const token = getToken()
      if (token && !requestHeaders.Authorization && !requestHeaders.authorization) {
        requestHeaders.Authorization = `Bearer ${token}`
      }
      const response = await actionWebInvoke(allActions[selected], requestHeaders, parseJson(params))
      setResult(`time: ${Date.now() - started} ms\n${JSON.stringify(response, null, 2)}`)
    } catch (err) {
      setFailed(true)
      setResult(`time: ${Date.now() - started} ms\n${err.message}`)
    }
    setBusy(false)
  }

  return (
    <div>
      <h1>Run your application backend actions</h1>
      {actions.length === 0
        ? <p>You have no actions!</p>
        : (
          <form onSubmit={invoke} className='form-narrow actions-form'>
            <div className='field'>
              <label htmlFor='action'>Actions</label>
              <select id='action' value={selected} onChange={(e) => setSelected(e.target.value)} required>
                <option value=''>Select an action</option>
                {actions.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className='field'>
              <label htmlFor='headers'>Headers</label>
              <textarea id='headers' rows='3' placeholder='{ "key": "value" }' value={headers} onChange={(e) => setHeaders(e.target.value)} />
            </div>
            <div className='field'>
              <label htmlFor='params'>Params</label>
              <textarea id='params' rows='4' placeholder='{ "key": "value" }' value={params} onChange={(e) => setParams(e.target.value)} />
            </div>
            <button type='submit' className='primary' disabled={!selected || busy}>
              {busy ? 'Calling action...' : 'Invoke'}
            </button>
          </form>
          )}
      <div role='status'>
        {result && <p className={failed ? 'error' : 'success'}>{failed ? 'Failure' : 'Success'}</p>}
      </div>
      <label htmlFor='result'>Results</label>
      <textarea id='result' className='actions-result' rows='12' readOnly value={result} />
    </div>
  )
}
