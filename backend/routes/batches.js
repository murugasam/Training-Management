const express = require('express');
const router = express.Router();
const { Batch } = require('../models/batch');
const { Course } = require('../models/course');
const { Student } = require('../models/students');
const { Trainer } = require('../models/trainer');
const { normalizeName } = require('../utils/normalize');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

// GET all batches owned by the authenticated user
router.get('/', async (req, res) => {
    try {
        const batches = await Batch.find({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .populate('course')
            .populate('trainer', 'name email')
            .sort({ starttime: 1 });
        res.json(batches);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET batch by ID (user-owned)
router.get('/:id', async (req, res) => {
    try {
        const batch = await Batch.findOne({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .populate('course')
            .populate('trainer', 'name email');
        if (!batch) return res.status(404).json({ message: 'Batch not found.' });
        res.json(batch);
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

// POST create batch (user-scoped)
router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const userId = req.user.id;
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
        const normalizedName = normalizeName(name);
        const courseId = req.body.course;
        const start = new Date(req.body.starttime);
        const end = new Date(req.body.endtime);

        if (!name) return res.status(400).json({ message: 'Batch name is required.' });
        if (!courseId) return res.status(400).json({ message: 'A valid course is required.' });
        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return res.status(400).json({ message: 'Valid start and end dates are required.' });
        }
        if (end <= start) return res.status(400).json({ message: 'End time must be after start time.' });

        const course = await Course.findOne({ _id: courseId, ownerUserId: userId });
        if (!course) return res.status(400).json({ message: 'Course not found.' });

        if (req.body.trainer) {
            const trainer = await Trainer.findOne({ _id: req.body.trainer, ownerUserId: userId });
            if (!trainer) return res.status(400).json({ message: 'Trainer not found.' });
        }

        const existing = await Batch.findOne({
            ownerUserId: userId,
            normalizedName,
            course: courseId,
        });
        if (existing) {
            return res.status(409).json({ message: `Batch "${name}" already exists for this course.` });
        }

        const saved = await Batch.create({
            organization: orgId,
            ownerUserId: userId,
            batchCode: String(req.body.batchCode || `B-${Date.now().toString(36).toUpperCase()}`).trim(),
            name,
            normalizedName,
            course: courseId,
            trainer: req.body.trainer || null,
            starttime: start,
            endtime: end,
            weeklySchedule: Array.isArray(req.body.weeklySchedule) ? req.body.weeklySchedule : ['Mon', 'Wed', 'Fri'],
            maxCapacity: Number(req.body.maxCapacity) || 30,
            status: req.body.status || 'Active',
        });
        const populated = await saved.populate(['course', { path: 'trainer', select: 'name email' }]);
        await writeAudit(req, 'CREATE', 'Batch', saved._id, saved.name);
        res.status(201).json(populated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Batch already exists for this course.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID format.' });
        res.status(400).json({ message: err.message });
    }
});

// PUT update batch (user-owned)
router.put('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const userId = req.user.id;
        const batch = await Batch.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        });
        if (!batch) return res.status(404).json({ message: 'Batch not found.' });

        if (req.body.name !== undefined) {
            const name = String(req.body.name).trim().replace(/\s+/g, ' ');
            if (!name) return res.status(400).json({ message: 'Batch name cannot be empty.' });
            batch.name = name;
            batch.normalizedName = normalizeName(name);
        }
        if (req.body.course !== undefined) {
            const course = await Course.findOne({ _id: req.body.course, ownerUserId: userId });
            if (!course) return res.status(400).json({ message: 'Course not found.' });
            batch.course = req.body.course;
        }
        if (req.body.trainer !== undefined) {
            if (req.body.trainer) {
                const trainer = await Trainer.findOne({ _id: req.body.trainer, ownerUserId: userId });
                if (!trainer) return res.status(400).json({ message: 'Trainer not found.' });
            }
            batch.trainer = req.body.trainer || null;
        }
        if (req.body.starttime !== undefined) batch.starttime = new Date(req.body.starttime);
        if (req.body.endtime !== undefined) batch.endtime = new Date(req.body.endtime);
        if (req.body.maxCapacity !== undefined) batch.maxCapacity = Number(req.body.maxCapacity) || 30;
        if (req.body.status !== undefined) batch.status = req.body.status;
        if (Array.isArray(req.body.weeklySchedule)) batch.weeklySchedule = req.body.weeklySchedule;

        const updated = await batch.save();
        const populated = await updated.populate(['course', { path: 'trainer', select: 'name email' }]);
        res.json(populated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Batch already exists for this course.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID format.' });
        res.status(400).json({ message: err.message });
    }
});

// DELETE batch (user-owned)
router.delete('/:id', requireRole('institute_admin'), async (req, res) => {
    try {
        const userId = req.user.id;
        const batch = await Batch.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        });
        if (!batch) return res.status(404).json({ message: 'Batch not found.' });

        const studentExists = await Student.findOne({ ownerUserId: userId, batch: req.params.id });
        if (studentExists) {
            return res.status(409).json({
                message: `Cannot delete batch "${batch.name}" — student "${studentExists.name}" is enrolled.`,
            });
        }

        await Batch.deleteOne({ _id: req.params.id, ownerUserId: userId });
        await writeAudit(req, 'DELETE', 'Batch', batch._id, batch.name);
        res.json({ message: 'Batch deleted successfully.' });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
