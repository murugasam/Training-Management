const express = require('express');
const router = express.Router();
const { Subject } = require('../models/subject');
const { Course } = require('../models/course');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

// GET all subjects in caller's organization
router.get('/', async (req, res) => {
    try {
        const subjects = await Subject.find({ organization: req.auth.organizationId })
            .sort({ name: 1 });
        res.json(subjects);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET subject by ID (tenant isolated)
router.get('/:id', async (req, res) => {
    try {
        const subject = await Subject.findOne({
            _id: req.params.id,
            organization: req.auth.organizationId,
        });
        if (!subject) return res.status(404).json({ message: 'Subject not found.' });
        res.json(subject);
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

// POST create subject
router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const name = (req.body.name || '').trim();
        const code = (req.body.code || '').trim();
        const description = (req.body.description || '').trim();
        if (!name) return res.status(400).json({ message: 'Subject name is required.' });

        const existing = await Subject.findOne({
            organization: req.auth.organizationId,
            name,
        }).collation({ locale: 'en', strength: 2 });
        if (existing) return res.status(409).json({ message: `Subject "${name}" already exists.` });

        const saved = await Subject.create({
            organization: req.auth.organizationId,
            name,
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

// PUT update subject
router.put('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const name = (req.body.name || '').trim();
        if (!name) return res.status(400).json({ message: 'Subject name is required.' });

        const existing = await Subject.findOne({
            organization: req.auth.organizationId,
            name,
            _id: { $ne: req.params.id },
        }).collation({ locale: 'en', strength: 2 });
        if (existing) return res.status(409).json({ message: `Subject "${name}" already exists.` });

        const subject = await Subject.findOne({
            _id: req.params.id,
            organization: req.auth.organizationId,
        });
        if (!subject) return res.status(404).json({ message: 'Subject not found.' });

        subject.name = name;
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

// DELETE subject — blocked if used in any course in this org
router.delete('/:id', requireRole('institute_admin'), async (req, res) => {
    try {
        const subject = await Subject.findOne({
            _id: req.params.id,
            organization: req.auth.organizationId,
        });
        if (!subject) return res.status(404).json({ message: 'Subject not found.' });

        const usedInCourse = await Course.findOne({
            organization: req.auth.organizationId,
            subjects: req.params.id,
        });
        if (usedInCourse) {
            return res.status(409).json({
                message: `Cannot delete subject "${subject.name}" — it is used in course "${usedInCourse.name}".`,
            });
        }

        await Subject.deleteOne({ _id: req.params.id, organization: req.auth.organizationId });
        await writeAudit(req, 'DELETE', 'Subject', subject._id, subject.name);
        res.json({ message: 'Subject deleted successfully.' });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
