require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

const { runMigrations } = require('./utils/migrations');

connectDB().then(async () => {
  await runMigrations();
  app.listen(PORT, () => {
    console.log(`[server] AquaTrack API listening on http://localhost:${PORT}`);
  });
});

process.on('unhandledRejection', (err) => {
  console.error('[server] Unhandled rejection:', err);
});
