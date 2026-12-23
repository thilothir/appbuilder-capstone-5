const jwt = require('jsonwebtoken');

class AuthenticationError extends Error {}

function authenticate(params) {
  if (!params.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  const headers = params.__ow_headers || {};
  const key = Object.keys(headers).find((name) => name.toLowerCase() === 'authorization');
  const header = key && headers[key];
  const match = typeof header === 'string' && /^Bearer[ \t]+(\S+)[ \t]*$/i.exec(header);
  if (!match) {
    throw new AuthenticationError('A Bearer token is required');
  }

  let payload;
  try {
    payload = jwt.verify(match[1], params.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AuthenticationError('Invalid or expired token');
    }
    throw error;
  }

  if (
    !payload || typeof payload !== 'object' ||
    typeof payload.sub !== 'string' || !payload.sub.trim() ||
    !Number.isSafeInteger(payload.exp) ||
    Number.isNaN(new Date(payload.exp * 1000).getTime())
  ) {
    throw new AuthenticationError('Invalid or expired token');
  }
  return payload;
}

function unauthorized(error) {
  return {
    statusCode: 401,
    headers: { 'WWW-Authenticate': 'Bearer' },
    body: { success: false, valid: false, message: error.message }
  };
}

module.exports = { authenticate, AuthenticationError, unauthorized };
