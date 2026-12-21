const jwt = require('jsonwebtoken');

async function main(params) {
  try {
    if (!params.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    const header = params.__ow_headers && params.__ow_headers.authorization;
    const token =
      header && header.startsWith('Bearer ')
        ? header.substring(7)
        : params.token;

    if (typeof token !== 'string' || !token) {
      return {
        statusCode: 401,
        body: { success: false, valid: false, message: 'Token is required' }
      };
    }

    let payload;
    try {
      payload = jwt.verify(token, params.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (e) {
      return {
        statusCode: 401,
        body: { success: false, valid: false, message: 'Invalid or expired token' }
      };
    }

    return {
      statusCode: 200,
      body: {
        success: true,
        valid: true,
        userId: payload.sub,
        expiresAt: new Date(payload.exp * 1000).toISOString()
      }
    };
  } catch (error) {
    console.error('Token validation error:', error.message);

    return {
      statusCode: 500,
      body: { success: false, message: 'Unable to validate token' }
    };
  }
}

exports.main = main;
