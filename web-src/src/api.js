import actionWebInvoke from './utils'
import config from './config.json'

const TOKEN_KEY = 'zynkart_access_token'
const USER_KEY = 'zynkart_user'
const LEGACY_TOKEN_KEY = 'capstone_token'
const LEGACY_USER_KEY = 'capstone_user'
export const SESSION_CLEARED_EVENT = 'capstone:session-cleared'

function readSessionValue (key, legacyKey) {
  const current = localStorage.getItem(key)
  const legacy = localStorage.getItem(legacyKey)
  if (current === null && legacy !== null) localStorage.setItem(key, legacy)
  if (legacy !== null) localStorage.removeItem(legacyKey)
  return current === null ? legacy : current
}

export const getToken = () => readSessionValue(TOKEN_KEY, LEGACY_TOKEN_KEY)

export const getUser = () => {
  const value = readSessionValue(USER_KEY, LEGACY_USER_KEY)
  try {
    return JSON.parse(value)
  } catch (e) {
    return null
  }
}

export const saveSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
  localStorage.removeItem(LEGACY_TOKEN_KEY)
  localStorage.removeItem(LEGACY_USER_KEY)
}

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem(LEGACY_TOKEN_KEY)
  localStorage.removeItem(LEGACY_USER_KEY)
  window.dispatchEvent(new Event(SESSION_CLEARED_EVENT))
}

// Public actions return JSON bodies even on 4xx, so surface the server message
export async function invokeAction (action, params = {}, headers = {}, options = {}) {
  const name = action.split('/').pop()
  const requiresAppToken = !['sign-in', 'sign-up', 'ingest-products'].includes(name)
  const requestHeaders = { ...headers }
  const authorizationKey = Object.keys(requestHeaders).find(key => key.toLowerCase() === 'authorization')
  const sessionToken = requiresAppToken ? getToken() : null

  if (!authorizationKey && requiresAppToken) {
    if (!sessionToken) {
      clearSession()
      const error = new Error('Please sign in to continue')
      error.status = 401
      throw error
    }
    requestHeaders.Authorization = `Bearer ${sessionToken}`
  }
  if (name === 'ingest-products' && !authorizationKey) {
    throw new Error('Product ingestion requires an Adobe IMS Bearer token in the Authorization header')
  }
  const usesSessionToken = requiresAppToken && sessionToken &&
    requestHeaders[authorizationKey || 'Authorization'] === `Bearer ${sessionToken}`

  try {
    return await actionWebInvoke(config[action], requestHeaders, params, options)
  } catch (e) {
    if (e.status === 401 && usesSessionToken && getToken() === sessionToken) clearSession()
    const body = e.body
    const serverMessage = body && (body.message || body.error ||
      (Array.isArray(body.errors) && body.errors[0] && body.errors[0].message))
    if (!serverMessage) throw e
    const error = new Error(serverMessage)
    error.status = e.status
    throw error
  }
}

export const signUp = (params) => invokeAction('sign-up', params)
export const signIn = (params) => invokeAction('sign-in', params)
export const validateToken = async (options = {}) => {
  const response = await invokeAction('validate-token', {}, {}, options)
  if (!response || response.success !== true || response.valid !== true) {
    throw new Error('Token validation returned an unexpected response')
  }
  return response
}
export const graphqlRequest = (query, variables, options = {}) =>
  invokeAction('graphql', { query, variables }, {}, options)
