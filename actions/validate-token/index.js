const { authenticate, AuthenticationError, unauthorized } = require('../auth');

async function main(params) {
  try {
    const payload = authenticate(params);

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
    if (error instanceof AuthenticationError) return unauthorized(error);
    console.error('Token validation error:', error.message);

    return {
      statusCode: 500,
      body: { success: false, message: 'Unable to validate token' }
    };
  }
}

exports.main = main;
