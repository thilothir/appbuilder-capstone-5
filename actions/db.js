const { generateAccessToken } =
  require('@adobe/aio-sdk').Core.AuthClient;

const libDb = require('@adobe/aio-lib-db');

async function connectDB(params) {
  const token = await generateAccessToken(params);

  const db = await libDb.init({
    token: token.access_token,
    region: 'amer'
  });

  return db.connect();
}

module.exports = connectDB;