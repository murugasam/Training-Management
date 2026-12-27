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
            organizationName: org.name,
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

function sanitizeUser(u, fallbackOrgName = '') {
    return {
        _id: u._id,
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        organizationId: u.organization && u.organization._id ? u.organization._id : u.organization,
        organizationName: (u.organization && u.organization.name) || u.organizationName || fallbackOrgName,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
    };
}

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/auth/users — list users within the caller's organization (supports ?search=&role=&status=)
router.get('/users', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        const filter = { organization: req.auth.organizationId };
        if (req.query.role && ROLES.includes(req.query.role)) {
            filter.role = req.query.role;
        }
        if (req.query.status && ['active', 'inactive'].includes(req.query.status)) {
            filter.status = req.query.status;
        }
        if (req.query.search) {
            const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
            filter.$or = [{ name: regex }, { email: regex }];
        }

        const users = await User.find(filter)
            .select('-passwordHash')
            .populate('organization', 'name')
            .sort({ createdAt: -1 });
        res.json(users.map((u) => sanitizeUser(u, req.auth.organizationName)));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST /api/auth/users — Institute Admin creates users inside their own organization
router.post('/users', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const requestedRole = String(req.body.role || 'staff').trim();

        if (!name) {
            return res.status(400).json({ message: 'Full name is required.' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'A valid email address is required.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters.' });
        }

        const role = ROLES.includes(requestedRole) && requestedRole !== 'super_admin'
            ? requestedRole
            : 'staff';

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }

        const created = await User.create({
            name,
            email,
            passwordHash: hashPassword(password),
            role,
            status: 'active',
            organization: req.auth.organizationId,
            organizationName: req.auth.organizationName,
        });

        await writeAudit(req, 'CREATE_USER', 'User', created._id, `Role: ${role}`);
        res.status(201).json(sanitizeUser(created, req.auth.organizationName));
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ message: 'An account with this email already exists.' });
        }
        res.status(400).json({ message: err.message });
    }
});

// PUT /api/auth/users/:id — Edit a user within the caller's organization
router.put('/users/:id', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        const target = await User.findOne({
            _id: req.params.id,
            organization: req.auth.organizationId,
        });
        if (!target) {
            return res.status(404).json({ message: 'User not found in your organization.' });
        }
        if (target.role === 'super_admin' && req.auth.role !== 'super_admin') {
            return res.status(403).json({ message: 'Cannot modify a super admin account.' });
        }

        if (req.body.name !== undefined) {
            const name = String(req.body.name).trim();
            if (!name) return res.status(400).json({ message: 'Name cannot be empty.' });
            target.name = name;
        }
        if (req.body.email !== undefined) {
            const email = String(req.body.email).trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return res.status(400).json({ message: 'Valid email is required.' });
            }
            if (email !== target.email) {
                const dup = await User.findOne({ email, _id: { $ne: target._id } });
                if (dup) return res.status(409).json({ message: 'An account with this email already exists.' });
                target.email = email;
            }
        }
        if (req.body.role !== undefined) {
            const requestedRole = String(req.body.role).trim();
            if (!ROLES.includes(requestedRole) || (requestedRole === 'super_admin' && req.auth.role !== 'super_admin')) {
                return res.status(400).json({ message: 'Invalid or unauthorized role assignment.' });
            }
            if (String(target._id) === req.auth.userId && requestedRole !== target.role) {
                return res.status(400).json({ message: 'You cannot change your own role.' });
            }
            target.role = requestedRole;
        }
        if (req.body.status !== undefined) {
            if (!['active', 'inactive'].includes(req.body.status)) {
                return res.status(400).json({ message: 'Status must be active or inactive.' });
            }
            if (String(target._id) === req.auth.userId && req.body.status !== 'active') {
                return res.status(400).json({ message: 'You cannot deactivate your own account.' });
            }
            target.status = req.body.status;
        }
        if (req.body.password !== undefined && String(req.body.password).length > 0) {
            if (String(req.body.password).length < 6) {
                return res.status(400).json({ message: 'Password must be at least 6 characters.' });
            }
            target.passwordHash = hashPassword(String(req.body.password));
        }

        await target.save();
        await writeAudit(req, 'UPDATE_USER', 'User', target._id, `Role: ${target.role}, Status: ${target.status}`);
        res.json(sanitizeUser(target, req.auth.organizationName));
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid user ID.' });
        if (err.code === 11000) return res.status(409).json({ message: 'Email already in use.' });
        res.status(400).json({ message: err.message });
    }
});

// PATCH /api/auth/users/:id/status — Activate or deactivate a user in the caller's organization
router.patch('/users/:id/status', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        const status = req.body.status;
        if (!['active', 'inactive'].includes(status)) {
            return res.status(400).json({ message: 'Status must be active or inactive.' });
        }
        if (String(req.params.id) === req.auth.userId && status !== 'active') {
            return res.status(400).json({ message: 'You cannot deactivate your own account.' });
        }

        const target = await User.findOne({
            _id: req.params.id,
            organization: req.auth.organizationId,
        });
        if (!target) {
            return res.status(404).json({ message: 'User not found in your organization.' });
        }
        if (target.role === 'super_admin' && req.auth.role !== 'super_admin') {
            return res.status(403).json({ message: 'Cannot change status of a super admin account.' });
        }

        target.status = status;
        await target.save();
        await writeAudit(req, 'SET_USER_STATUS', 'User', target._id, `Status: ${status}`);
        res.json(sanitizeUser(target, req.auth.organizationName));
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid user ID.' });
        res.status(400).json({ message: err.message });
    }
});

// DELETE /api/auth/users/:id — Remove a user from the caller's organization
router.delete('/users/:id', requireAuth, requireRole('institute_admin'), async (req, res) => {
    try {
        if (String(req.params.id) === req.auth.userId) {
            return res.status(400).json({ message: 'You cannot delete your own account.' });
        }

        const target = await User.findOne({
            _id: req.params.id,
            organization: req.auth.organizationId,
        });
        if (!target) {
            return res.status(404).json({ message: 'User not found in your organization.' });
        }
        if (target.role === 'super_admin' && req.auth.role !== 'super_admin') {
            return res.status(403).json({ message: 'Cannot delete a super admin account.' });
        }

        await User.deleteOne({ _id: target._id, organization: req.auth.organizationId });
        await writeAudit(req, 'DELETE_USER', 'User', target._id, target.email);
        res.json({ message: 'User removed from organization.' });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid user ID.' });
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
