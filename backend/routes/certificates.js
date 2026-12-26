const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { Certificate } = require('../models/certificate');
const { Student } = require('../models/students');
const { Course } = require('../models/course');
const { Notification } = require('../models/notification');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

// Public verification by unique certificate number (returns minimal non-sensitive verification)
router.get('/verify/:certificateNo', async (req, res) => {
    try {
        const cert = await Certificate.findOne({ certificateNo: req.params.certificateNo })
            .populate('student', 'name studentId')
            .populate('course', 'name')
            .populate('organization', 'name');
        if (!cert) return res.status(404).json({ valid: false, message: 'Certificate not found.' });
        res.json({
            valid: true,
            certificateNo: cert.certificateNo,
            studentName: cert.student ? cert.student.name : '',
            courseName: cert.course ? cert.course.name : '',
            instituteName: cert.organization ? cert.organization.name : '',
            completionDate: cert.completionDate,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const filter = { organization: orgId };
        if (req.auth.role === 'student') {
            const own = await Student.find({
                organization: orgId,
                $or: [{ user: req.auth.userId }, { email: req.auth.email }],
            }).select('_id');
            filter.student = { $in: own.map((s) => s._id) };
        }
        const certs = await Certificate.find(filter)
            .populate('student', 'name studentId')
            .populate('course', 'name')
            .sort({ createdAt: -1 });
        res.json(certs);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const { student, course, completionDate } = req.body;
        const [studentDoc, courseDoc] = await Promise.all([
            Student.findOne({ _id: student, organization: orgId }),
            Course.findOne({ _id: course, organization: orgId }),
        ]);
        if (!studentDoc || !courseDoc) {
            return res.status(404).json({ message: 'Student or course not found.' });
        }

        const certificateNo = `CERT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const cert = await Certificate.create({
            organization: orgId,
            certificateNo,
            student,
            course,
            completionDate: completionDate ? new Date(completionDate) : new Date(),
            issuedBy: req.auth.userId,
        });

        await Notification.create({
            organization: orgId,
            title: 'Certificate Issued',
            message: `${certificateNo} issued to ${studentDoc.name} for ${courseDoc.name}.`,
            category: 'Certificate',
        });

        const populated = await cert.populate([
            { path: 'student', select: 'name studentId' },
            { path: 'course', select: 'name' },
        ]);
        await writeAudit(req, 'ISSUE_CERTIFICATE', 'Certificate', cert._id, certificateNo);
        res.status(201).json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
