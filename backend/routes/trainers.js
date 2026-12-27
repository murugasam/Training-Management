const express = require('express');
const router = express.Router();
const { Trainer } = require('../models/trainer');
const { Batch } = require('../models/batch');
const { Course } = require('../models/course');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const userId = req.user.id;
        const filter = { ownerUserId: userId, organization: req.auth.organizationId };
        const [trainers, batches, courses] = await Promise.all([
            Trainer.find(filter).sort({ name: 1 }),
            Batch.find(filter).select('name trainer status'),
            Course.find(filter).select('name trainer'),
        ]);
        const enriched = trainers.map((t) => ({
            ...t.toObject(),
            assignedBatches: batches.filter((b) => String(b.trainer) === String(t._id)),
            assignedCourses: courses.filter((c) => String(c.trainer) === String(t._id)),
        }));
        res.json(enriched);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const name = String(req.body.name || '').trim();
        if (!name) return res.status(400).json({ message: 'Trainer name is required.' });

        const trainer = await Trainer.create({
            organization: req.auth.organizationId,
            ownerUserId: req.user.id,
            name,
            email: String(req.body.email || '').trim().toLowerCase(),
            phone: String(req.body.phone || '').trim(),
            skills: Array.isArray(req.body.skills)
                ? req.body.skills
                : String(req.body.skills || '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
            availability: String(req.body.availability || 'Full-Time').trim(),
            status: req.body.status || 'Active',
        });
        await writeAudit(req, 'CREATE', 'Trainer', trainer._id, trainer.name);
        res.status(201).json(trainer);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.put('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const trainer = await Trainer.findOneAndUpdate(
            {
                _id: req.params.id,
                ownerUserId: req.user.id,
                organization: req.auth.organizationId,
            },
            {
                ...(req.body.name !== undefined && { name: String(req.body.name).trim() }),
                ...(req.body.email !== undefined && { email: String(req.body.email).trim().toLowerCase() }),
                ...(req.body.phone !== undefined && { phone: String(req.body.phone).trim() }),
                ...(req.body.availability !== undefined && { availability: String(req.body.availability).trim() }),
                ...(req.body.status !== undefined && { status: req.body.status }),
                ...(req.body.skills !== undefined && {
                    skills: Array.isArray(req.body.skills)
                        ? req.body.skills
                        : String(req.body.skills).split(',').map((s) => s.trim()).filter(Boolean),
                }),
            },
            { new: true, runValidators: true }
        );
        if (!trainer) return res.status(404).json({ message: 'Trainer not found.' });
        res.json(trainer);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.delete('/:id', requireRole('institute_admin'), async (req, res) => {
    try {
        const trainer = await Trainer.findOneAndDelete({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        });
        if (!trainer) return res.status(404).json({ message: 'Trainer not found.' });
        res.json({ message: 'Trainer deleted.' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
