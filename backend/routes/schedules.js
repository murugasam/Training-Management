const express = require('express');
const router = express.Router();
const { Schedule } = require('../models/schedule');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const schedules = await Schedule.find({ organization: req.auth.organizationId })
            .populate('course', 'name')
            .populate('batch', 'name')
            .populate('trainer', 'name')
            .sort({ dateKey: 1, startTime: 1 });
        res.json(schedules);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', requireRole('institute_admin', 'staff', 'trainer'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const { title, course, batch, trainer, dateKey, startTime, endTime, room } = req.body;
        if (!title || !course || !batch || !dateKey || !startTime || !endTime) {
            return res.status(400).json({ message: 'All schedule fields are required.' });
        }
        if (endTime <= startTime) {
            return res.status(400).json({ message: 'End time must be after start time.' });
        }

        const [courseDoc, batchDoc] = await Promise.all([
            Course.findOne({ _id: course, organization: orgId }),
            Batch.findOne({ _id: batch, organization: orgId }),
        ]);
        if (!courseDoc || !batchDoc) {
            return res.status(404).json({ message: 'Course or batch not found.' });
        }

        // Detect batch or trainer time conflict on the same date
        const sameDay = await Schedule.find({
            organization: orgId,
            dateKey,
            status: { $ne: 'Cancelled' },
        });
        for (const s of sameDay) {
            const overlaps = s.startTime < endTime && s.endTime > startTime;
            if (!overlaps) continue;
            if (String(s.batch) === String(batch)) {
                return res.status(409).json({ message: `Batch conflict with "${s.title}" (${s.startTime}-${s.endTime}).` });
            }
            if (trainer && String(s.trainer) === String(trainer)) {
                return res.status(409).json({ message: `Trainer conflict with "${s.title}" (${s.startTime}-${s.endTime}).` });
            }
        }

        const created = await Schedule.create({
            organization: orgId,
            title: String(title).trim(),
            course,
            batch,
            trainer: trainer || null,
            dateKey,
            startTime,
            endTime,
            room: String(room || 'Room 101').trim(),
        });
        const populated = await created.populate([
            { path: 'course', select: 'name' },
            { path: 'batch', select: 'name' },
            { path: 'trainer', select: 'name' },
        ]);
        res.status(201).json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.put('/:id', requireRole('institute_admin', 'staff', 'trainer'), async (req, res) => {
    try {
        const updated = await Schedule.findOneAndUpdate(
            { _id: req.params.id, organization: req.auth.organizationId },
            { ...(req.body.status && { status: req.body.status }) },
            { new: true }
        );
        if (!updated) return res.status(404).json({ message: 'Schedule not found.' });
        res.json(updated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
