import actionWebInvoke from './utils'
import config from './config.json'

const TOKEN_KEY = 'capstone_token'
const USER_KEY = 'capstone_user'

export const getToken = () => localStorage.getItem(TOKEN_KEY)

export const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch (e) {
    return null
  }
}

export const saveSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

// Public actions return JSON bodies even on 4xx, so surface the server message
async function call (action, params = {}, headers = {}) {
  try {
    return await actionWebInvoke(config[action], headers, params)
  } catch (e) {
    const match = /message: (\{[\s\S]*\})$/.exec(e.message)
    let serverMessage
    if (match) {
      try {
        const body = JSON.parse(match[1])
        serverMessage = body.message || body.error
      } catch (parseError) {
        serverMessage = undefined
      }
    }
    throw new Error(serverMessage || e.message)
  }
}

export const signUp = (params) => call('sign-up', params)
export const signIn = (params) => call('sign-in', params)
export const validateToken = (token) =>
  call('validate-token', {}, { Authorization: `Bearer ${token}` })
export const graphqlRequest = (query, variables) => call('graphql', { query, variables })
