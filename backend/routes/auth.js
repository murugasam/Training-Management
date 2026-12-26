const express = require('express');
const router = express.Router();
const { Organization } = require('../models/organization');
const { User, ROLES } = require('../models/user');
const {
    hashPassword,
    verifyPassword,
    signToken,
    requireAuth,
    requireRole,
    writeAudit,
    setSessionCookie,
    clearSessionCookie,
} = require('../middleware/auth');

function slugify(name) {
    return (
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'institute'
    );
}

// POST /api/auth/signup — creates a new Organization + Institute Admin account
router.post('/signup', async (req, res) => {
    try {
        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const organizationName = String(
            req.body.organizationName || `${name}'s Institute`
        ).trim();

        if (!name) return res.status(400).json({ message: 'Full name is required.' });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'Valid email is required.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters.' });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }

        const slug = `${slugify(organizationName)}-${Date.now().toString(36)}`;
        const org = await Organization.create({
            name: organizationName,
            slug,
        });

        const user = await User.create({
            name,
            email,
            passwordHash: hashPassword(password),
            role: 'institute_admin',
            organization: org._id,
        });

        const token = signToken({ userId: user._id.toString() });
        setSessionCookie(res, token);

        res.status(201).json({
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                organizationId: org._id,
                organizationName: org.name,
            },
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ message: 'Email or organization already exists.' });
        }
        res.status(400).json({ message: err.message });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');

        const user = await User.findOne({ email }).populate('organization');
        if (!user || !verifyPassword(password, user.passwordHash)) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }
        if (user.status !== 'active') {
            return res.status(403).json({ message: 'This user account is inactive.' });
        }
        if (!user.organization || user.organization.status === 'suspended') {
            return res.status(403).json({ message: 'Organization is suspended.' });
        }

        const token = signToken({ userId: user._id.toString() });
        setSessionCookie(res, token);

        res.json({
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                organizationId: user.organization._id,
                organizationName: user.organization.name,
            },
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    clearSessionCookie(res);
    res.json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
    res.json({
        user: {
            id: req.auth.userId,
            name: req.auth.name,
            email: req.auth.email,
            role: req.auth.role,
            organizationId: req.auth.organizationId,
            organizationName: req.auth.organizationName,
        },
    });
});

// POST /api/auth/change-password (authenticated)
router.post('/change-password', requireAuth, async (req, res) => {
    try {
        const currentPassword = String(req.body.currentPassword || '');
        const newPassword = String(req.body.newPassword || '');
        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters.' });
        }
        const user = await User.findById(req.auth.userId);
        if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
            return res.status(401).json({ message: 'Current password is incorrect.' });
        }
        user.passwordHash = hashPassword(newPassword);
        await user.save();
        await writeAudit(req, 'CHANGE_PASSWORD', 'User', user._id);
        res.json({ message: 'Password updated successfully.' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET /api/auth/users — list users within the caller's organization
router.get('/users', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        const users = await User.find({ organization: req.auth.organizationId })
            .select('-passwordHash')
            .sort({ createdAt: -1 });
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/auth/users — Institute Admin creates staff/trainer/student inside their own organization
router.post('/users', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const role = ROLES.includes(req.body.role) && req.body.role !== 'super_admin'
            ? req.body.role
            : 'staff';

        if (!name || !email || password.length < 6) {
            return res.status(400).json({ message: 'Name, valid email, and password (6+ chars) are required.' });
        }

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }

        const created = await User.create({
            name,
            email,
            passwordHash: hashPassword(password),
            role,
            organization: req.auth.organizationId,
        });

        await writeAudit(req, 'CREATE_USER', 'User', created._id, `Role: ${role}`);
        res.status(201).json({
            _id: created._id,
            name: created.name,
            email: created.email,
            role: created.role,
            status: created.status,
        });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
