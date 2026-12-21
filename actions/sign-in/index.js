const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const connectDB = require('../db');

async function findUser(users, email) {
  try {
    return await users.findOne({ email });
  } catch (error) {
    if (/not found/i.test(error.message)) return null;
    throw error;
  }
}

async function main(params) {
  let client;

  try {
    const { email, password } = params;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return {
        statusCode: 400,
        body: { success: false, message: 'Email and password required' }
      };
    }

    if (!params.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    client = await connectDB(params);
    const users = await client.collection('users');

    const user = await findUser(users, email.trim().toLowerCase());

    const validPassword =
      user && (await bcrypt.compare(password, user.passwordHash));

    if (!validPassword) {
      return {
        statusCode: 401,
        body: { success: false, message: 'Invalid credentials' }
      };
    }

    const userId = String(user._id);

    const token = jwt.sign({ sub: userId }, params.JWT_SECRET, {
      expiresIn: '1h',
      algorithm: 'HS256'
    });

    return {
      statusCode: 200,
      body: {
        success: true,
        message: 'Login successful',
        token,
        user: { id: userId, name: user.name, email: user.email }
      }
    };
  } catch (error) {
    console.error('Login failed:', error.message);

    return {
      statusCode: 500,
      body: { success: false, message: 'Unable to login' }
    };
  } finally {
    if (client) {
      await client.close();
    }
  }
}

exports.main = main;
