import express from 'express';
import morgan from 'morgan';
import { nanoid } from 'nanoid';
import { createChannel } from './amqp.js';
import { ROUTING_KEYS } from '../common/events.js';

const app = express();
app.use(express.json());
app.use(morgan('dev'));

const PORT = process.env.PORT || 3001;
//const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
//const EXCHANGE = process.env.EXCHANGE || 'app.topic';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672';
const EXCHANGE = process.env.EXCHANGE || 'app.topic';

// In-memory "DB"
const users = new Map();

let amqp = null;
const connectWithRetry = async () => {
  const maxRetries = 5;
  const retryInterval = 5000; // 5 seconds
  let retryCount = 0;

  const tryConnect = async () => {
    try {
      console.log('[users] Attempting to connect to AMQP...');
      amqp = await createChannel(RABBITMQ_URL, EXCHANGE);
      console.log('[users] AMQP connected successfully');
      return true;
    } catch (err) {
      console.error('[users] AMQP connection attempt failed:', err.message);
      return false;
    }
  };

  while (retryCount < maxRetries) {
    if (await tryConnect()) return;
    retryCount++;
    if (retryCount < maxRetries) {
      console.log(`[users] Retrying connection in ${retryInterval/1000} seconds... (attempt ${retryCount + 1}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, retryInterval));
    }
  }
  
  console.error('[users] Failed to connect to AMQP after', maxRetries, 'attempts');
};

connectWithRetry();

app.get('/health', (req, res) => res.json({ ok: true, service: 'users' }));

app.get('/', (req, res) => {
  res.json(Array.from(users.values()));
});

app.post('/', async (req, res) => {
  
  const { name, email } = req.body || {};
  if (!name || !email) {
    console.log('[users] Bad request - missing name or email');
    return res.status(400).json({ error: 'name and email are required' });
  }

  const id = `u_${nanoid(6)}`;
  const user = { id, name, email, createdAt: new Date().toISOString() };
  users.set(id, user);

  // Publish event
  try {
    if (amqp?.ch) {
      const payload = Buffer.from(JSON.stringify(user));
      amqp.ch.publish(EXCHANGE, ROUTING_KEYS.USER_CREATED, payload, { persistent: true });
      console.log('[users] published event:', ROUTING_KEYS.USER_CREATED, user);
    } else {
      console.warn('[users] AMQP channel not available, skipping event publish');
    }
  } catch (err) {
    console.error('[users] publish error:', err.message);
  }

  console.log('[users] Sending response with status 201');
  res.status(201).json(user);
});

app.get('/:id', (req, res) => {
  const user = users.get(req.params.id);
  if (!user) return res.status(404).json({ error: 'not found' });
  res.json(user);
});

/*app.listen(PORT, () => {
  console.log(`[users] listening on http://localhost:${PORT}`);
});*/
// Bind em 0.0.0.0 para aceitar conexões de outros containers
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[users] listening on http://0.0.0.0:${PORT}`);
});
