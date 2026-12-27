const express = require('express');
const router = express.Router();
const { Subject } = require('../models/subject');
const { Course } = require('../models/course');
const { normalizeName } = require('../utils/normalize');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

// GET all subjects owned by the authenticated user
router.get('/', async (req, res) => {
    try {
        const subjects = await Subject.find({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        }).sort({ name: 1 });
        res.json(subjects);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET subject by ID (user-owned)
router.get('/:id', async (req, res) => {
    try {
        const subject = await Subject.findOne({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        });
        if (!subject) return res.status(404).json({ message: 'Subject not found.' });
        res.json(subject);
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

// POST create subject (duplicate check scoped strictly to ownerUserId + normalizedName)
router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
        const normalizedName = normalizeName(name);
        const code = String(req.body.code || '').trim();
        const description = String(req.body.description || '').trim();
        if (!name) return res.status(400).json({ message: 'Subject name is required.' });

        const existing = await Subject.findOne({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
            normalizedName,
        });
        if (existing) return res.status(409).json({ message: `Subject "${name}" already exists.` });

        const saved = await Subject.create({
            organization: req.auth.organizationId,
            ownerUserId: req.user.id,
            name,
            normalizedName,
            code,
            description,
        });
        await writeAudit(req, 'CREATE', 'Subject', saved._id, saved.name);
        res.status(201).json(saved);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Subject already exists.' });
        res.status(400).json({ message: err.message });
    }
});

// PUT update subject (user-owned)
router.put('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
        const normalizedName = normalizeName(name);
        if (!name) return res.status(400).json({ message: 'Subject name is required.' });

        const subject = await Subject.findOne({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        });
        if (!subject) return res.status(404).json({ message: 'Subject not found.' });

        const existing = await Subject.findOne({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
            normalizedName,
            _id: { $ne: subject._id },
        });
        if (existing) return res.status(409).json({ message: `Subject "${name}" already exists.` });

        subject.name = name;
        subject.normalizedName = normalizedName;
        if (req.body.code !== undefined) subject.code = String(req.body.code).trim();
        if (req.body.description !== undefined) subject.description = String(req.body.description).trim();
        const updated = await subject.save();
        res.json(updated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Subject already exists.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(400).json({ message: err.message });
    }
});

// DELETE subject — blocked if used in any of this user's courses
router.delete('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const subject = await Subject.findOne({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        });
        if (!subject) return res.status(404).json({ message: 'Subject not found.' });

        const usedInCourse = await Course.findOne({
            ownerUserId: req.user.id,
            subjects: req.params.id,
        });
        if (usedInCourse) {
            return res.status(409).json({
                message: `Cannot delete subject "${subject.name}" — it is used in course "${usedInCourse.name}".`,
            });
        }

        await Subject.deleteOne({ _id: req.params.id, ownerUserId: req.user.id });
        await writeAudit(req, 'DELETE', 'Subject', subject._id, subject.name);
        res.json({ message: 'Subject deleted successfully.' });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
