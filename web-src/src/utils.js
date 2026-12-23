/* 
* <license header>
*/

/**
 *
 * Invokes a web action
 *
 * @param  {string} actionUrl
 * @param {object} headers
 * @param  {object} params
 *
 * @returns {Promise<string|object>} the response
 *
 */

async function actionWebInvoke (actionUrl, headers = {}, params = {}, { method = 'POST', signal } = {}) {
  const actionHeaders = {
    'Content-Type': 'application/json',
    ...headers
  }

  const fetchConfig = {
    headers: actionHeaders,
    signal
  }

  if (window.location.hostname === 'localhost') {
    actionHeaders['x-ow-extra-logging'] = 'on'
  }

  fetchConfig.method = method.toUpperCase()

  if (fetchConfig.method === 'GET') {
    actionUrl = new URL(actionUrl)
    Object.keys(params).forEach(key => actionUrl.searchParams.append(key, params[key]))
  } else if (fetchConfig.method === 'POST') {
    fetchConfig.body = JSON.stringify(params)
  }

  const response = await fetch(actionUrl, fetchConfig)

  const text = await response.text()
  let content = text
  try {
    content = JSON.parse(text)
  } catch (e) {
    // Non-JSON action responses are returned as text.
  }

  if (!response.ok) {
    const error = new Error(`failed request to '${actionUrl}' with status: ${response.status} and message: ${text}`)
    error.status = response.status
    error.body = content
    throw error
  }
  return content
}

export default actionWebInvoke
