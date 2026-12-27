const express = require('express');
const router = express.Router();
const { Course } = require('../models/course');
const { Subject } = require('../models/subject');
const { Batch } = require('../models/batch');
const { Trainer } = require('../models/trainer');
const { normalizeName } = require('../utils/normalize');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

// GET all courses owned by the authenticated user
router.get('/', async (req, res) => {
    try {
        const courses = await Course.find({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .populate('subjects')
            .populate('trainer', 'name email')
            .sort({ name: 1 });
        res.json(courses);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET course by ID (user-owned)
router.get('/:id', async (req, res) => {
    try {
        const course = await Course.findOne({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .populate('subjects')
            .populate('trainer', 'name email');
        if (!course) return res.status(404).json({ message: 'Course not found.' });
        res.json(course);
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

// POST create course (user-scoped)
router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const userId = req.user.id;
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
        const normalizedName = normalizeName(name);
        const subjects = req.body.subjects;

        if (!name) return res.status(400).json({ message: 'Course name is required.' });
        if (!Array.isArray(subjects) || subjects.length < 2) {
            return res.status(400).json({ message: 'A course must have at least 2 subjects.' });
        }

        const uniqueSubjects = [...new Set(subjects)];
        if (uniqueSubjects.length < 2) {
            return res.status(400).json({ message: 'A course must have at least 2 distinct subjects.' });
        }

        // Validate subjects belong to THIS user
        const foundSubjects = await Subject.find({
            _id: { $in: uniqueSubjects },
            ownerUserId: userId,
        });
        if (foundSubjects.length !== uniqueSubjects.length) {
            return res.status(400).json({ message: 'One or more subject IDs are invalid.' });
        }

        if (req.body.trainer) {
            const trainer = await Trainer.findOne({ _id: req.body.trainer, ownerUserId: userId });
            if (!trainer) return res.status(400).json({ message: 'Selected trainer not found.' });
        }

        const existing = await Course.findOne({ ownerUserId: userId, normalizedName });
        if (existing) return res.status(409).json({ message: `Course "${name}" already exists.` });

        const saved = await Course.create({
            organization: orgId,
            ownerUserId: userId,
            name,
            normalizedName,
            code: String(req.body.code || '').trim(),
            description: String(req.body.description || '').trim(),
            duration: String(req.body.duration || '12 Weeks').trim(),
            fees: Number(req.body.fees) || 0,
            status: req.body.status || 'Active',
            syllabus: Array.isArray(req.body.syllabus) ? req.body.syllabus : [],
            trainer: req.body.trainer || null,
            subjects: uniqueSubjects,
        });
        const populated = await saved.populate(['subjects', { path: 'trainer', select: 'name email' }]);
        await writeAudit(req, 'CREATE', 'Course', saved._id, saved.name);
        res.status(201).json(populated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Course already exists.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(400).json({ message: err.message });
    }
});

// PUT update course (user-owned)
router.put('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const userId = req.user.id;
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
        const normalizedName = normalizeName(name);
        const subjects = req.body.subjects;

        if (!name) return res.status(400).json({ message: 'Course name is required.' });
        if (!Array.isArray(subjects) || subjects.length < 2) {
            return res.status(400).json({ message: 'A course must have at least 2 subjects.' });
        }

        const course = await Course.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        });
        if (!course) return res.status(404).json({ message: 'Course not found.' });

        const uniqueSubjects = [...new Set(subjects)];
        const foundSubjects = await Subject.find({
            _id: { $in: uniqueSubjects },
            ownerUserId: userId,
        });
        if (foundSubjects.length !== uniqueSubjects.length) {
            return res.status(400).json({ message: 'One or more subject IDs are invalid.' });
        }

        const existing = await Course.findOne({
            ownerUserId: userId,
            normalizedName,
            _id: { $ne: course._id },
        });
        if (existing) return res.status(409).json({ message: `Course "${name}" already exists.` });

        course.name = name;
        course.normalizedName = normalizedName;
        course.subjects = uniqueSubjects;
        if (req.body.code !== undefined) course.code = String(req.body.code).trim();
        if (req.body.description !== undefined) course.description = String(req.body.description).trim();
        if (req.body.duration !== undefined) course.duration = String(req.body.duration).trim();
        if (req.body.fees !== undefined) course.fees = Number(req.body.fees) || 0;
        if (req.body.status !== undefined) course.status = req.body.status;
        if (req.body.trainer !== undefined) {
            if (req.body.trainer) {
                const trainer = await Trainer.findOne({ _id: req.body.trainer, ownerUserId: userId });
                if (!trainer) return res.status(400).json({ message: 'Selected trainer not found.' });
            }
            course.trainer = req.body.trainer || null;
        }
        if (Array.isArray(req.body.syllabus)) course.syllabus = req.body.syllabus;

        const updated = await course.save();
        const populated = await updated.populate(['subjects', { path: 'trainer', select: 'name email' }]);
        res.json(populated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Course already exists.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(400).json({ message: err.message });
    }
});

// DELETE course (user-owned)
router.delete('/:id', requireRole('institute_admin'), async (req, res) => {
    try {
        const userId = req.user.id;
        const course = await Course.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        });
        if (!course) return res.status(404).json({ message: 'Course not found.' });

        const batchExists = await Batch.findOne({ ownerUserId: userId, course: req.params.id });
        if (batchExists) {
            return res.status(409).json({
                message: `Cannot delete course "${course.name}" — batch "${batchExists.name}" is associated with it.`,
            });
        }

        await Course.deleteOne({ _id: req.params.id, ownerUserId: userId });
        await writeAudit(req, 'DELETE', 'Course', course._id, course.name);
        res.json({ message: 'Course deleted successfully.' });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
