const express = require('express');
const router = express.Router();
const { Payment } = require('../models/payment');
const { Student } = require('../models/students');
const { Course } = require('../models/course');
const { Notification } = require('../models/notification');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const filter = { organization: orgId };
        if (req.query.status) filter.status = req.query.status;

        if (req.auth.role === 'student') {
            const ownStudents = await Student.find({
                organization: orgId,
                $or: [{ user: req.auth.userId }, { email: req.auth.email }],
            }).select('_id');
            filter.student = { $in: ownStudents.map((s) => s._id) };
        }

        const payments = await Payment.find(filter)
            .populate('student', 'name studentId email')
            .populate('course', 'name fees')
            .sort({ createdAt: -1 });
        res.json(payments);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const { student, course, totalFee, discount = 0, amountPaid, paymentMethod, dueDate, notes } = req.body;

        const [studentDoc, courseDoc] = await Promise.all([
            Student.findOne({ _id: student, organization: orgId }),
            Course.findOne({ _id: course, organization: orgId }),
        ]);
        if (!studentDoc || !courseDoc) {
            return res.status(404).json({ message: 'Student or course not found.' });
        }

        const fee = Number(totalFee);
        const disc = Number(discount) || 0;
        const paid = Number(amountPaid);
        if (isNaN(fee) || isNaN(paid) || fee < 0 || paid < 0) {
            return res.status(400).json({ message: 'Valid fee and payment amounts are required.' });
        }

        const net = Math.max(0, fee - disc);
        let status = 'Paid';
        if (paid === 0) status = dueDate && new Date(dueDate) < new Date() ? 'Overdue' : 'Pending';
        else if (paid < net) status = 'Partial';

        const receiptNo = `RCPT-${Date.now().toString(36).toUpperCase()}`;
        const payment = await Payment.create({
            organization: orgId,
            student,
            course,
            totalFee: fee,
            discount: disc,
            amountPaid: paid,
            paymentMethod: paymentMethod || 'UPI',
            receiptNo,
            status,
            dueDate: dueDate || null,
            notes: String(notes || '').trim(),
        });

        await Notification.create({
            organization: orgId,
            title: 'Payment Recorded',
            message: `Receipt ${receiptNo}: ${paid} received from ${studentDoc.name}.`,
            category: 'Payment',
        });

        const populated = await payment.populate([
            { path: 'student', select: 'name studentId email' },
            { path: 'course', select: 'name fees' },
        ]);
        await writeAudit(req, 'RECORD_PAYMENT', 'Payment', payment._id, receiptNo);
        res.status(201).json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
