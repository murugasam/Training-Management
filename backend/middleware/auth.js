const crypto = require('crypto');
const { User } = require('../models/user');
const { AuditLog } = require('../models/auditLog');

const SESSION_SECRET =
    process.env.SESSION_SECRET ||
    (process.env.NODE_ENV === 'production'
        ? (() => { throw new Error('SESSION_SECRET is required in production'); })()
        : crypto.createHash('sha256').update(process.env.MONGODB_URI || 'tms-dev-secret-change-in-prod').digest('hex'));

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
    const [salt, expected] = String(stored || '').split(':');
    if (!salt || !expected) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expected, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
}

function signToken(payload) {
    const body = Buffer.from(
        JSON.stringify({ ...payload, exp: Date.now() + TOKEN_TTL_MS })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    return `${body}.${sig}`;
}

function verifyToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }
    try {
        const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        if (!parsed.exp || Date.now() > parsed.exp) return null;
        return parsed;
    } catch {
        return null;
    }
}

function parseCookies(req) {
    const header = req.headers.cookie || '';
    const cookies = {};
    for (const chunk of header.split(';')) {
        const idx = chunk.indexOf('=');
        if (idx === -1) continue;
        cookies[chunk.slice(0, idx).trim()] = decodeURIComponent(chunk.slice(idx + 1).trim());
    }
    return cookies;
}

function extractToken(req) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    return parseCookies(req).tms_session || '';
}

async function requireAuth(req, res, next) {
    try {
        const token = extractToken(req);
        const decoded = verifyToken(token);
        if (!decoded || !decoded.userId) {
            return res.status(401).json({ message: 'Authentication required.' });
        }

        const user = await User.findById(decoded.userId).populate('organization');
        if (!user || user.status !== 'active') {
            return res.status(401).json({ message: 'Account not found or inactive.' });
        }
        if (!user.organization || user.organization.status === 'suspended') {
            return res.status(403).json({ message: 'Organization is inactive or suspended.' });
        }

        req.auth = {
            userId: user._id.toString(),
            organizationId: user.organization._id.toString(),
            organizationName: user.organization.name,
            role: user.role,
            name: user.name,
            email: user.email,
            permissions: user.permissions || [],
        };
        req.user = { id: req.auth.userId, ...req.auth };
        next();
    } catch (err) {
        res.status(401).json({ message: 'Invalid authentication session.' });
    }
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.auth) {
            return res.status(401).json({ message: 'Authentication required.' });
        }
        if (req.auth.role === 'super_admin' || allowedRoles.includes(req.auth.role)) {
            return next();
        }
        return res.status(403).json({
            message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
        });
    };
}

async function writeAudit(req, action, resource, resourceId, details = '') {
    try {
        if (!req.auth) return;
        await AuditLog.create({
            organization: req.auth.organizationId,
            actor: req.auth.userId,
            action,
            resource,
            resourceId: resourceId ? String(resourceId) : undefined,
            details,
        });
    } catch {
        // Non-blocking audit log
    }
}

function setSessionCookie(res, token) {
    const isProd = process.env.NODE_ENV === 'production';
    const sameSite = isProd ? 'SameSite=None; Secure' : 'SameSite=Lax';
    res.setHeader(
        'Set-Cookie',
        `tms_session=${encodeURIComponent(token)}; HttpOnly; Path=/; ${sameSite}`
    );
}

function clearSessionCookie(res) {
    const isProd = process.env.NODE_ENV === 'production';
    const sameSite = isProd ? 'SameSite=None; Secure' : 'SameSite=Lax';
    res.setHeader('Set-Cookie', `tms_session=; HttpOnly; Path=/; Max-Age=0; ${sameSite}`);
}

module.exports = {
    hashPassword,
    verifyPassword,
    signToken,
    verifyToken,
    requireAuth,
    requireRole,
    writeAudit,
    setSessionCookie,
    clearSessionCookie,
};
