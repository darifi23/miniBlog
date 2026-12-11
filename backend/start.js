import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import app, { connectMongo } from './app.js';

dotenv.config();

// Only listen when run directly (`node server.js`) — importing the app in
// tests or serverless handlers must not open a port.
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const PORT = process.env.PORT || 5000;
  connectMongo()
    .then(() => console.log('MongoDB connected'))
    .catch((err) => console.error('MongoDB connection failed:', err.message));
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

export default app;
