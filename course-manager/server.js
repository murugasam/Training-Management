const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');

const PORT = Number(process.env.PORT || 4000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    return { users: [], sessions: [], courses: [], shares: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { users: [], sessions: [], courses: [], shares: [] };
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  });
  return out;
}

function getSessionToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return parseCookies(req).cm_session || '';
}

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  function requireAuth(req, res, next) {
    const token = getSessionToken(req);
    if (!token) return res.status(401).json({ error: 'Authentication required.' });

    const db = loadDb();
    const session = db.sessions.find((s) => s.token === token);
    if (!session) return res.status(401).json({ error: 'Invalid or expired session.' });

    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return res.status(401).json({ error: 'User account not found.' });

    req.user = user;
    req.token = token;
    next();
  }

  function findAccess(db, courseId, userId) {
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) return { course: null, role: null };
    if (course.ownerId === userId) return { course, role: 'owner' };
    const share = db.shares.find(
      (s) => s.courseId === courseId && s.userId === userId
    );
    return { course, role: share ? share.role : null };
  }

  // ── Auth ──
  app.post('/api/auth/signup', (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name) return res.status(400).json({ error: 'Name is required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const db = loadDb();
    if (db.users.some((u) => u.email === email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    const token = crypto.randomBytes(32).toString('hex');
    db.users.push(user);
    db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
    saveDb(db);

    res.setHeader(
      'Set-Cookie',
      `cm_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax`
    );
    res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email },
      token,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const db = loadDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
    saveDb(db);

    res.setHeader(
      'Set-Cookie',
      `cm_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax`
    );
    res.json({
      user: { id: user.id, name: user.name, email: user.email },
      token,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    const db = loadDb();
    db.sessions = db.sessions.filter((s) => s.token !== req.token);
    saveDb(db);
    res.setHeader(
      'Set-Cookie',
      'cm_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax'
    );
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({
      user: { id: req.user.id, name: req.user.name, email: req.user.email },
    });
  });

  // ── Courses (Strictly isolated per user + explicit sharing) ──
  app.get('/api/courses', requireAuth, (req, res) => {
    const db = loadDb();
    const usersById = new Map(db.users.map((u) => [u.id, u]));

    const myData = db.courses
      .filter((c) => c.ownerId === req.user.id)
      .map((c) => {
        const shares = db.shares
          .filter((s) => s.courseId === c.id)
          .map((s) => {
            const target = usersById.get(s.userId);
            return target
              ? { userId: target.id, name: target.name, email: target.email, role: s.role }
              : null;
          })
          .filter(Boolean);
        return { ...c, role: 'owner', ownerName: req.user.name, shares };
      });

    const sharedWithMe = db.shares
      .filter((s) => s.userId === req.user.id)
      .map((s) => {
        const course = db.courses.find((c) => c.id === s.courseId);
        if (!course) return null;
        const owner = usersById.get(course.ownerId);
        return {
          ...course,
          role: s.role,
          ownerName: owner ? owner.name : 'Unknown',
        };
      })
      .filter(Boolean);

    res.json({ myData, sharedWithMe });
  });

  app.post('/api/courses', requireAuth, (req, res) => {
    const name = String(req.body.name || '').trim();
    const code = String(req.body.code || '').trim();
    const credits = Number(req.body.credits || 0);
    const description = String(req.body.description || '').trim();

    if (!name) return res.status(400).json({ error: 'Course name is required.' });

    const db = loadDb();
    const now = new Date().toISOString();
    // ownerId is ALWAYS set from the authenticated session, never from req.body
    const course = {
      id: crypto.randomUUID(),
      ownerId: req.user.id,
      name,
      code,
      credits: Number.isFinite(credits) ? credits : 0,
      description,
      createdAt: now,
      updatedAt: now,
    };
    db.courses.push(course);
    saveDb(db);
    res.status(201).json({ ...course, role: 'owner', ownerName: req.user.name, shares: [] });
  });

  app.get('/api/courses/:id', requireAuth, (req, res) => {
    const db = loadDb();
    const { course, role } = findAccess(db, req.params.id, req.user.id);
    if (!course || !role) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    const owner = db.users.find((u) => u.id === course.ownerId);
    res.json({ ...course, role, ownerName: owner ? owner.name : 'Unknown' });
  });

  app.put('/api/courses/:id', requireAuth, (req, res) => {
    const db = loadDb();
    const { course, role } = findAccess(db, req.params.id, req.user.id);
    if (!course || !role) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    if (role !== 'owner' && role !== 'admin') {
      return res.status(403).json({ error: 'Viewers cannot edit this course.' });
    }

    if (req.body.name !== undefined) course.name = String(req.body.name).trim();
    if (req.body.code !== undefined) course.code = String(req.body.code).trim();
    if (req.body.credits !== undefined) course.credits = Number(req.body.credits) || 0;
    if (req.body.description !== undefined) course.description = String(req.body.description).trim();
    course.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ ...course, role });
  });

  app.delete('/api/courses/:id', requireAuth, (req, res) => {
    const db = loadDb();
    const { course, role } = findAccess(db, req.params.id, req.user.id);
    if (!course || !role) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    if (role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can delete this course.' });
    }
    db.courses = db.courses.filter((c) => c.id !== course.id);
    db.shares = db.shares.filter((s) => s.courseId !== course.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // ── Sharing (Owner only) ──
  app.post('/api/courses/:id/shares', requireAuth, (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = req.body.role === 'admin' ? 'admin' : 'viewer';

    const db = loadDb();
    const access = findAccess(db, req.params.id, req.user.id);
    if (!access.course || !access.role) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    if (access.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can manage sharing.' });
    }

    const target = db.users.find((u) => u.email === email);
    if (!target) {
      return res.status(404).json({ error: 'No user account found with that email.' });
    }
    if (target.id === access.course.ownerId) {
      return res.status(400).json({ error: 'Owner already has full control.' });
    }

    const existing = db.shares.find(
      (s) => s.courseId === access.course.id && s.userId === target.id
    );
    if (existing) {
      existing.role = role;
    } else {
      db.shares.push({
        courseId: access.course.id,
        userId: target.id,
        role,
        createdAt: new Date().toISOString(),
      });
    }
    saveDb(db);
    res.status(201).json({
      userId: target.id,
      name: target.name,
      email: target.email,
      role,
    });
  });

  app.delete('/api/courses/:id/shares/:userId', requireAuth, (req, res) => {
    const db = loadDb();
    const access = findAccess(db, req.params.id, req.user.id);
    if (!access.course || !access.role) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    if (access.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can remove access.' });
    }
    if (req.params.userId === access.course.ownerId) {
      return res.status(400).json({ error: 'The owner cannot be removed.' });
    }

    db.shares = db.shares.filter(
      (s) => !(s.courseId === access.course.id && s.userId === req.params.userId)
    );
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: 'Course Manager' });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Course Manager running at http://localhost:${PORT}`);
  });
}

module.exports = { createApp };
