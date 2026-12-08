import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DecrementResponse,
  IncrementResponse,
  InitResponse,
} from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    let errorMessage = 'Unknown error during initialization';
    if (error instanceof Error) {
      errorMessage = `Initialization failed: ${error.message}`;
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage },
      400
    );
  }
});

api.post('/increment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({
    count,
    postId,
    type: 'increment',
  });
});

api.post('/decrement', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({
    count,
    postId,
    type: 'decrement',
  });
});

// --- Daily Pulse Sync Endpoints ---

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

api.get('/pulse', async (c) => {
  try {
    const today = getTodayKey();
    const [totalStr, playersStr, username] = await Promise.all([
      redis.get(`pulse:total:${today}`),
      redis.get(`pulse:players:${today}`),
      reddit.getCurrentUsername(),
    ]);

    const total = totalStr ? parseInt(totalStr, 10) : 0;
    const players = playersStr ? parseInt(playersStr, 10) : 0;
    const resonance =
      players > 0 ? Math.min(100, Math.round(total / players)) : 0;

    return c.json({
      resonance,
      players,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error('GET /api/pulse failed:', error);
    return c.json({ resonance: 0, players: 0, username: 'anonymous' });
  }
});

api.post('/pulse', async (c) => {
  try {
    const today = getTodayKey();
    const body = await c.req.json<{ score?: number }>();
    const score = Math.max(
      0,
      Math.min(100, Math.round(Number(body.score ?? 0)))
    );

    const [newTotal, newPlayers] = await Promise.all([
      redis.incrBy(`pulse:total:${today}`, score),
      redis.incrBy(`pulse:players:${today}`, 1),
    ]);

    const resonance =
      newPlayers > 0 ? Math.min(100, Math.round(newTotal / newPlayers)) : score;

    return c.json({
      resonance,
      players: newPlayers,
    });
  } catch (error) {
    console.error('POST /api/pulse failed:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to record pulse score' },
      500
    );
  }
});
