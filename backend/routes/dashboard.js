const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { Student } = require('../models/students');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { Subject } = require('../models/subject');
const { Trainer } = require('../models/trainer');
const { Attendance } = require('../models/attendance');
const { Payment } = require('../models/payment');

router.get('/summary', requireAuth, async (req, res) => {
    try {
        const userId = req.user.id;
        const orgId = req.auth.organizationId;
        const ownerFilter = { ownerUserId: userId, organization: orgId };

        const todayKey = new Date().toISOString().slice(0, 10);
        const monthStart = new Date();
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);

        const [
            totalStudents,
            activeStudents,
            totalCourses,
            totalSubjects,
            activeBatches,
            totalTrainers,
            todayAttendanceDocs,
            payments,
            recentStudents,
            upcomingBatches,
        ] = await Promise.all([
            Student.countDocuments(ownerFilter),
            Student.countDocuments({ ...ownerFilter, status: 'Active' }),
            Course.countDocuments(ownerFilter),
            Subject.countDocuments(ownerFilter),
            Batch.countDocuments({ ...ownerFilter, status: { $in: ['Active', 'Upcoming'] } }),
            Trainer.countDocuments(ownerFilter),
            Attendance.find({ ...ownerFilter, dateKey: todayKey }),
            Payment.find(ownerFilter),
            Student.find(ownerFilter)
                .populate('course', 'name')
                .populate('batch', 'name')
                .sort({ createdAt: -1 })
                .limit(5),
            Batch.find({ ...ownerFilter, endtime: { $gte: new Date() } })
                .populate('course', 'name')
                .populate('trainer', 'name')
                .sort({ starttime: 1 })
                .limit(5),
        ]);

        const presentToday = todayAttendanceDocs.filter(
            (a) => a.status === 'Present' || a.status === 'Late'
        ).length;
        const attendancePct =
            todayAttendanceDocs.length > 0
                ? Math.round((presentToday / todayAttendanceDocs.length) * 100)
                : 0;

        let pendingFees = 0;
        let monthlyRevenue = 0;
        const revenueByMonth = {};

        for (const p of payments) {
            const net = Math.max(0, (p.totalFee || 0) - (p.discount || 0));
            const due = Math.max(0, net - (p.amountPaid || 0));
            pendingFees += due;

            const paidDate = p.paidAt ? new Date(p.paidAt) : new Date(p.createdAt);
            if (paidDate >= monthStart) {
                monthlyRevenue += p.amountPaid || 0;
            }
            const ym = paidDate.toISOString().slice(0, 7);
            revenueByMonth[ym] = (revenueByMonth[ym] || 0) + (p.amountPaid || 0);
        }

        const revenueChart = Object.entries(revenueByMonth)
            .sort(([a], [b]) => a.localeCompare(b))
            .slice(-6)
            .map(([month, amount]) => ({ month, amount }));

        const attendanceBreakdown = {
            Present: todayAttendanceDocs.filter((a) => a.status === 'Present').length,
            Late: todayAttendanceDocs.filter((a) => a.status === 'Late').length,
            Absent: todayAttendanceDocs.filter((a) => a.status === 'Absent').length,
            Leave: todayAttendanceDocs.filter((a) => a.status === 'Leave').length,
        };

        res.json({
            metrics: {
                totalStudents,
                activeStudents,
                totalCourses,
                totalSubjects,
                activeBatches,
                totalTrainers,
                todayAttendance: {
                    marked: todayAttendanceDocs.length,
                    present: presentToday,
                    percentage: attendancePct,
                },
                pendingFees,
                monthlyRevenue,
            },
            recentStudents,
            upcomingBatches,
            revenueChart,
            attendanceBreakdown,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
