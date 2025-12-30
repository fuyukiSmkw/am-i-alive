import { AutoRouter, cors, error } from 'itty-router';

const { preflight, corsify } = cors();
const router = AutoRouter({
  before: [preflight],
  catch: (err) => {
    console.error(`${err.status}: ${err.message}`);
    return error(err.status || 500, err.message);
  },
  finally: [corsify]
});

// #region --- Helpers ---

const generateSalt = () => crypto.randomUUID();
const hashPassword = async (password, salt) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + salt);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
};

// #endregion
// #region --- Middleware ---

const requireAuth = async (request, env) => {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader) throw error(401, 'Unauthorized');

  const token = authHeader.replace('Bearer ', '');
  const session = await env.DB.get(`session_token:${token}`, { type: 'json' });

  if (!session) throw error(401, 'Invalid or expired token');

  // Attach user info to request
  request.user = session;
  request.token = token;
};

const requireOwner = (request) => {
  if (request.user.role !== 'owner') throw error(403, 'Forbidden: Owner access required');
};

// #endregion
// #region --- Public Routes ---

// Check System Status
router.get('/api/status', async (req, env) => {
  const lastCheckIn = await env.DB.get('config:last_checkin');
  return {
    lastCheckIn: lastCheckIn ? parseInt(lastCheckIn) : null,
    now: Date.now()
  };
});

// Login
router.post('/api/auth/login', async (req, env) => {
  const { username, password } = await req.json();
  const user = await env.DB.get(`user:${username}`, { type: 'json' });

  if (!user) throw error(401, 'Invalid credentials');

  const hash = await hashPassword(password, user.salt);
  if (hash !== user.password) throw error(401, 'Invalid credentials');

  // Create Session
  const token = crypto.randomUUID();
  const sessionData = {
    username,
    role: user.role,
    device: req.headers.get('User-Agent') || 'Unknown',
    ip: req.headers.get('CF-Connecting-IP') || '127.0.0.1',
    location: req.headers.get('CF-IPCountry') || 'Unknown',
    loginAt: Date.now()
  };

  // 1. Save Session Detail
  await env.DB.put(`session_token:${token}`, JSON.stringify(sessionData));

  // 2. Update User Session Index (for listing/revoking)
  const sessionIndexKey = `user_sessions:${username}`;
  const currentSessions = await env.DB.get(sessionIndexKey, { type: 'json' }) || [];
  currentSessions.push({ token, ...sessionData });
  await env.DB.put(sessionIndexKey, JSON.stringify(currentSessions));

  return { token, username, role: user.role };
});

// Get Messages (Filtered by time/role)
router.get('/api/levels', async (req, env) => {
  // Check Auth (Optional for public levels)
  let user = null;
  const authHeader = req.headers.get('Authorization');
  if (authHeader) {
    const token = authHeader.replace('Bearer ', '');
    user = await env.DB.get(`session_token:${token}`, { type: 'json' });
  }

  const lastCheckInStr = await env.DB.get('config:last_checkin');
  const lastCheckIn = lastCheckInStr ? parseInt(lastCheckInStr) : 0;
  const deadTimeMs = Date.now() - lastCheckIn;

  const levels = await env.DB.get('data:levels', { type: 'json' }) || [];
  const isOwner = user?.role === 'owner';

  return levels.map(level => {
    const timeReached = deadTimeMs > (level.timeout * 60 * 60 * 1000);
    const isPublic = level.targetUsers.includes('public');
    const targetUserCount = isPublic ? 0 : level.targetUsers.length;
    if (isOwner) return { ...level, unlocked: timeReached, targetUserCount };
    const hasAccess = isPublic || (user && level.targetUsers.includes(user.username));

    if (timeReached && hasAccess) {
      return {
        id: level.id,
        timeout: level.timeout,
        content: level.content,
        targetUserCount,
        unlocked: true
      };
    }
    return null;
  }).filter(Boolean);
});

// #endregion
// #region --- Authenticated User Routes ---

// Get My Active Sessions
router.get('/api/user/sessions', requireAuth, async (req, env) => {
  const sessions = await env.DB.get(`user_sessions:${req.user.username}`, { type: 'json' }) || [];
  // Mark current session
  return sessions.map(s => ({
    ...s,
    isCurrent: s.token === req.token
  }));
});

// Revoke My Specific Session
router.delete('/api/user/sessions/:targetToken', requireAuth, async (req, env) => {
  const { targetToken } = req.params;
  const username = req.user.username;

  // Remove details
  await env.DB.delete(`session_token:${targetToken}`);

  // Update Index
  const sessionIndexKey = `user_sessions:${username}`;
  let sessions = await env.DB.get(sessionIndexKey, { type: 'json' }) || [];
  sessions = sessions.filter(s => s.token !== targetToken);
  await env.DB.put(sessionIndexKey, JSON.stringify(sessions));

  return { success: true };
});

// Change My Password
router.post('/api/user/password', requireAuth, async (req, env) => {
  const { oldPassword, newPassword } = await req.json();
  const user = await env.DB.get(`user:${req.user.username}`, { type: 'json' });

  const oldHash = await hashPassword(oldPassword, user.salt);
  if (user.password !== oldHash)
    throw error(401, 'Invalid credentials');
  const newHash = await hashPassword(newPassword, user.salt);
  user.password = newHash;

  await env.DB.put(`user:${req.user.username}`, JSON.stringify(user));
  return { success: true };
});

// #endregion
// #region --- Owner Routes ---

// Check In
router.post('/api/owner/checkin', requireAuth, requireOwner, async (req, env) => {
  const now = Date.now();
  await env.DB.put('config:last_checkin', now.toString());
  return { success: true, time: now };
});

// Save Levels
router.post('/api/owner/levels', requireAuth, requireOwner, async (req, env) => {
  const levels = await req.json();
  await env.DB.put('data:levels', JSON.stringify(levels));
  return { success: true };
});

// List All Users (excluding self)
router.get('/api/owner/users', requireAuth, requireOwner, async (req, env) => {
  const list = JSON.parse(await env.DB.get('userlist') || '[]');
  const users = [];

  for (const username of list) {
    if (username !== req.user.username) {
      users.push({ username, role: 'f' });
    }
  }
  return users;
});

// Create User
router.post('/api/owner/users', requireAuth, requireOwner, async (req, env) => {
  const { username, password, role } = await req.json();
  if (await env.DB.get(`user:${username}`)) throw error(400, 'User exists');

  let list = JSON.parse(await env.DB.get('userlist') || '[]');
  list.push(username);

  const salt = generateSalt();
  const hash = await hashPassword(password, salt);

  const task1 = env.DB.put('userlist', JSON.stringify(list));
  await env.DB.put(`user:${username}`, JSON.stringify({
    password: hash,
    salt,
    role: role || 'f', // f for friend
    createdAt: Date.now()
  }));
  await task1;

  return { success: true };
});

// Reset User Password (Admin)
router.patch('/api/owner/users/:username/password', requireAuth, requireOwner, async (req, env) => {
  const { username } = req.params;
  const { newPassword } = await req.json();

  const user = await env.DB.get(`user:${username}`, { type: 'json' });
  if (!user) throw error(404, 'User not found');

  const newHash = await hashPassword(newPassword, user.salt);
  user.password = newHash;

  await env.DB.put(`user:${username}`, JSON.stringify(user));
  return { success: true };
});

// Revoke All Sessions for User (Admin)
router.post('/api/owner/users/:username/logout', requireAuth, requireOwner, async (req, env) => {
  const { username } = req.params;
  const sessionIndexKey = `user_sessions:${username}`;
  const sessions = await env.DB.get(sessionIndexKey, { type: 'json' }) || [];

  // Delete all individual session tokens
  for (const s of sessions) {
    await env.DB.delete(`session_token:${s.token}`);
  }

  // Clear index
  await env.DB.delete(sessionIndexKey);
  return { success: true };
});

// Delete User
router.delete('/api/owner/users/:username', requireAuth, requireOwner, async (req, env) => {
  const { username } = req.params;

  // 1. Logout user first
  const sessionIndexKey = `user_sessions:${username}`;
  const sessions = await env.DB.get(sessionIndexKey, { type: 'json' }) || [];
  for (const s of sessions) await env.DB.delete(`session_token:${s.token}`);
  await env.DB.delete(sessionIndexKey);

  // 2. Delete user
  let list = JSON.parse(await env.DB.get('userlist'));
  let i = list.indexOf(username);
  if (i > -1)
    list.splice(i, 1);
  const task1 = env.DB.put('userlist', JSON.stringify(list));
  await env.DB.delete(`user:${username}`);
  await task1;
  return { success: true };
});

// #endregion
// #region --- INIT (ONLY ONCE) ---

// Init (Setup Owner - Remove after use)
router.get('/setup/init', async (req, env) => {
  const adminUsername = env.ADMIN_USERNAME || 'admin';
  const dbkey = `user:${adminUsername}`;
  if (await env.DB.get(dbkey)) {
    return error(400, 'Already initialized');
  }
  const salt = generateSalt();
  const hash = await hashPassword('admin123', salt);
  console.log(`/setup/init: ${dbkey} Pass: admin123`);
  await env.DB.put(dbkey, JSON.stringify({ password: hash, salt, role: 'owner' }));
  await env.DB.put('config:last_checkin', Date.now().toString());
  return { msg: `Admin created. User: ${adminUsername}, Pass: admin123` };
});

// Static Assets Fallback (If not handled by Assets binding)
router.all('*', () => error(404));

export default { ...router };