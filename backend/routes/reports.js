const express = require('express');
const router = express.Router();
const { Student } = require('../models/students');
const { Course } = require('../models/course');
const { Attendance } = require('../models/attendance');
const { Payment } = require('../models/payment');
const { Trainer } = require('../models/trainer');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole('institute_admin', 'staff'));

router.get('/overview', async (req, res) => {
    try {
        const userId = req.user.id;
        const orgId = req.auth.organizationId;
        const ownerFilter = { ownerUserId: userId, organization: orgId };

        const from = req.query.from ? new Date(req.query.from) : null;
        const to = req.query.to ? new Date(req.query.to) : null;
        const dateFilter = {};
        if (from && !isNaN(from.getTime())) dateFilter.$gte = from;
        if (to && !isNaN(to.getTime())) dateFilter.$lte = to;
        const createdFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

        const [students, courses, attendance, payments, trainers] = await Promise.all([
            Student.find({ ...ownerFilter, ...createdFilter }).populate('course', 'name'),
            Course.find(ownerFilter),
            Attendance.find({ ...ownerFilter, ...createdFilter }),
            Payment.find({ ...ownerFilter, ...createdFilter }).populate('student', 'name'),
            Trainer.find(ownerFilter),
        ]);

        const totalCollected = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
        const totalOutstanding = payments.reduce((sum, p) => {
            const net = Math.max(0, (p.totalFee || 0) - (p.discount || 0));
            return sum + Math.max(0, net - (p.amountPaid || 0));
        }, 0);

        const enrollmentsByCourse = courses.map((c) => ({
            course: c.name,
            students: students.filter((s) => s.course && String(s.course._id) === String(c._id)).length,
        }));

        const presentCount = attendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
        const attendanceRate = attendance.length ? Math.round((presentCount / attendance.length) * 100) : 0;

        res.json({
            studentRegistrations: students.length,
            enrollmentsByCourse,
            attendanceRate,
            totalAttendanceRecords: attendance.length,
            totalCollected,
            totalOutstanding,
            activeTrainers: trainers.filter((t) => t.status === 'Active').length,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
