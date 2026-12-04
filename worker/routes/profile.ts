import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ok } from '../lib/http';

export const profileRoutes = new Hono<AppEnv>();
profileRoutes.get('/', (c) => ok(c, c.get('profile')));
profileRoutes.get('/role', (c) => ok(c, { role: c.get('profile').role }));
