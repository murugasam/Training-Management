const express = require('express');
const router = express.Router();
const { Student } = require('../models/students');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { Attendance } = require('../models/attendance');
const { Payment } = require('../models/payment');
const { Notification } = require('../models/notification');
const { normalizeName, escapeRegex } = require('../utils/normalize');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

// GET all students owned by the authenticated user
router.get('/', async (req, res) => {
    try {
        const userId = req.user.id;
        const filter = {
            ownerUserId: userId,
            organization: req.auth.organizationId,
        };

        if (req.query.status) filter.status = req.query.status;
        if (req.query.course) filter.course = req.query.course;
        if (req.query.batch) filter.batch = req.query.batch;
        if (req.query.search) {
            const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
            filter.$or = [{ name: regex }, { email: regex }, { studentId: regex }, { phone: regex }];
        }

        const students = await Student.find(filter)
            .populate('course')
            .populate('batch')
            .sort({ createdAt: -1 });
        res.json(students);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET student CSV export (user-isolated)
router.get('/export/csv', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const students = await Student.find({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .populate('course', 'name')
            .populate('batch', 'name')
            .sort({ name: 1 });

        const header = 'Student ID,Name,Email,Phone,Course,Batch,Status\n';
        const rows = students
            .map((s) =>
                [
                    s.studentId || '',
                    s.name,
                    s.email || '',
                    s.phone || '',
                    s.course ? s.course.name : '',
                    s.batch ? s.batch.name : '',
                    s.status || 'Active',
                ]
                    .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                    .join(',')
            )
            .join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="students.csv"');
        res.send(header + rows);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET student profile + attendance + payment history (user-owned)
router.get('/:id', async (req, res) => {
    try {
        const userId = req.user.id;
        const student = await Student.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        })
            .populate('course')
            .populate('batch');
        if (!student) return res.status(404).json({ message: 'Student not found.' });

        const [attendance, payments] = await Promise.all([
            Attendance.find({ ownerUserId: userId, student: student._id }).sort({ dateKey: -1 }).limit(30),
            Payment.find({ ownerUserId: userId, student: student._id }).sort({ createdAt: -1 }),
        ]);

        res.json({ student, attendance, payments });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

// POST create student (user-scoped)
router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const userId = req.user.id;
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
        const normalizedName = normalizeName(name);
        const courseId = req.body.course;
        const batchId = req.body.batch;

        if (!name) return res.status(400).json({ message: 'Student name is required.' });
        if (!courseId) return res.status(400).json({ message: 'Course is required.' });
        if (!batchId) return res.status(400).json({ message: 'Batch is required.' });

        const course = await Course.findOne({ _id: courseId, ownerUserId: userId });
        if (!course) return res.status(400).json({ message: 'Selected course does not exist.' });

        const batch = await Batch.findOne({ _id: batchId, ownerUserId: userId });
        if (!batch) return res.status(400).json({ message: 'Selected batch does not exist.' });
        if (batch.course.toString() !== courseId.toString()) {
            return res.status(400).json({ message: 'Selected batch does not belong to the selected course.' });
        }

        const enrolledCount = await Student.countDocuments({ ownerUserId: userId, batch: batchId });
        if (enrolledCount >= (batch.maxCapacity || 30)) {
            return res.status(409).json({ message: `Batch "${batch.name}" is at full capacity.` });
        }

        const duplicate = await Student.findOne({
            ownerUserId: userId,
            normalizedName,
            batch: batchId,
        });
        if (duplicate) {
            return res.status(409).json({ message: `Student "${name}" is already enrolled in this batch.` });
        }

        const saved = await Student.create({
            organization: orgId,
            ownerUserId: userId,
            studentId: String(req.body.studentId || `STU-${Date.now().toString(36).toUpperCase()}`),
            name,
            normalizedName,
            email: String(req.body.email || '').trim().toLowerCase(),
            phone: String(req.body.phone || '').trim(),
            course: courseId,
            batch: batchId,
            status: req.body.status || 'Active',
            notes: String(req.body.notes || '').trim(),
        });

        await Notification.create({
            organization: orgId,
            ownerUserId: userId,
            title: 'New Student Registered',
            message: `${saved.name} enrolled in ${course.name} (${batch.name}).`,
            category: 'Registration',
        });

        const populated = await saved.populate(['course', 'batch']);
        await writeAudit(req, 'CREATE', 'Student', saved._id, saved.name);
        res.status(201).json(populated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Student is already enrolled in this batch.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID format.' });
        res.status(400).json({ message: err.message });
    }
});

// PUT update student (user-owned)
router.put('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const userId = req.user.id;
        const student = await Student.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        });
        if (!student) return res.status(404).json({ message: 'Student not found.' });

        if (req.body.name !== undefined) {
            const name = String(req.body.name).trim().replace(/\s+/g, ' ');
            if (!name) return res.status(400).json({ message: 'Student name cannot be empty.' });
            student.name = name;
            student.normalizedName = normalizeName(name);
        }
        if (req.body.email !== undefined) student.email = String(req.body.email).trim().toLowerCase();
        if (req.body.phone !== undefined) student.phone = String(req.body.phone).trim();
        if (req.body.status !== undefined) student.status = req.body.status;
        if (req.body.notes !== undefined) student.notes = String(req.body.notes).trim();

        if (req.body.course && req.body.batch) {
            const course = await Course.findOne({ _id: req.body.course, ownerUserId: userId });
            const batch = await Batch.findOne({ _id: req.body.batch, ownerUserId: userId });
            if (!course || !batch || batch.course.toString() !== course._id.toString()) {
                return res.status(400).json({ message: 'Invalid course/batch assignment.' });
            }
            student.course = req.body.course;
            student.batch = req.body.batch;
        }

        const updated = await student.save();
        const populated = await updated.populate(['course', 'batch']);
        res.json(populated);
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Student is already enrolled in this batch.' });
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID format.' });
        res.status(400).json({ message: err.message });
    }
});

// DELETE student (user-owned)
router.delete('/:id', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const student = await Student.findOneAndDelete({
            _id: req.params.id,
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        });
        if (!student) return res.status(404).json({ message: 'Student not found.' });
        await writeAudit(req, 'DELETE', 'Student', student._id, student.name);
        res.json({ message: 'Student deleted successfully.' });
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID.' });
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
