/**
 * Vercel entry point. vercel.json rewrites every /api/* request to this function,
 * which hands it to the same handler the standalone server uses.
 */
const app = require('../server.js');

module.exports = async (req, res) => {
  await app.init();
  return app.handle(req, res);
};
