const express = require('express');
const router = express.Router();
const { Attendance } = require('../models/attendance');
const { Batch } = require('../models/batch');
const { Student } = require('../models/students');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

// GET attendance (?batch=&dateKey=&student=) — scoped to ownerUserId
router.get('/', async (req, res) => {
    try {
        const filter = {
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        };
        if (req.query.batch) filter.batch = req.query.batch;
        if (req.query.dateKey) filter.dateKey = req.query.dateKey;
        if (req.query.student) filter.student = req.query.student;

        const records = await Attendance.find(filter)
            .populate('batch', 'name')
            .populate('student', 'name studentId')
            .sort({ dateKey: -1 });
        res.json(records);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// POST mark attendance (prevents duplicate per ownerUserId/student/batch/dateKey)
router.post('/', requireRole('institute_admin', 'staff', 'trainer'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const userId = req.user.id;
        const { batch, student, dateKey, status, remarks } = req.body;
        if (!batch || !student || !dateKey || !status) {
            return res.status(400).json({ message: 'Batch, student, date, and status are required.' });
        }

        const [batchDoc, studentDoc] = await Promise.all([
            Batch.findOne({ _id: batch, ownerUserId: userId }),
            Student.findOne({ _id: student, ownerUserId: userId }),
        ]);
        if (!batchDoc || !studentDoc) {
            return res.status(404).json({ message: 'Batch or student not found.' });
        }

        const existing = await Attendance.findOne({ ownerUserId: userId, batch, student, dateKey });
        if (existing) {
            return res.status(409).json({ message: 'Attendance already marked for this student on this date.' });
        }

        const created = await Attendance.create({
            organization: orgId,
            ownerUserId: userId,
            batch,
            student,
            dateKey,
            status,
            markedBy: userId,
            remarks: String(remarks || '').trim(),
        });
        const populated = await created.populate([
            { path: 'batch', select: 'name' },
            { path: 'student', select: 'name studentId' },
        ]);
        res.status(201).json(populated);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ message: 'Duplicate attendance record.' });
        }
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
