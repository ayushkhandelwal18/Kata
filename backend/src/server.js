const app = require('./app');
const { connectDB } = require('./config/db');
const { getMongoUri, getPort } = require('./config/env');

async function startServer() {
  const port = getPort();
  await connectDB(getMongoUri());
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { startServer };
