const bcrypt = require('bcryptjs');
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
    const { name, email, password } = params;

    // Validate input
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 12 ||
      password.length > 72
    ) {
      return {
        statusCode: 400,
        body: {
          success: false,
          message: 'Valid name, email and password (12-72 characters) are required'
        }
      };
    }

    // Connect to Adobe App Builder Database
    client = await connectDB(params);

    const users = await client.collection('users');

    const normalizedEmail = email.trim().toLowerCase();

    // Check whether user exists
    const existingUser = await findUser(users, normalizedEmail);

    if (existingUser) {
      return {
        statusCode: 409,
        body: {
          success: false,
          message: 'User already exists'
        }
      };
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Insert new user
    const result = await users.insertOne({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      createdAt: new Date().toISOString()
    });

    return {
      statusCode: 201,
      body: {
        success: true,
        message: 'User registered successfully',
        userId: String(result.insertedId)
      }
    };

  } catch (error) {
    console.error('Signup error:', error.message);

    return {
      statusCode: 500,
      body: {
        success: false,
        message: 'Registration failed'
      }
    };

  } finally {
    if (client) {
      await client.close();
    }
  }
}

exports.main = main;