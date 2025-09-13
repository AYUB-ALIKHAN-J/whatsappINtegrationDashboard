console.log('🚀 Starting minimal server test...');

import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

console.log('✅ Express and dotenv imported');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({ message: 'Server is working!' });
});

console.log('✅ Express app configured');

app.listen(PORT, () => {
  console.log(`🚀 Minimal server running on port ${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT} to test`);
});

console.log('✅ Server startup initiated');
