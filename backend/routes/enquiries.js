const express = require('express');
const router = express.Router();
const { Enquiry } = require('../models/enquiry');
const { Student } = require('../models/students');
const { Batch } = require('../models/batch');
const { Course } = require('../models/course');
const { requireAuth, requireRole, writeAudit } = require('../middleware/auth');

router.use(requireAuth, requireRole('institute_admin', 'staff'));

router.get('/', async (req, res) => {
    try {
        const enquiries = await Enquiry.find({ organization: req.auth.organizationId })
            .populate('interestedCourse', 'name')
            .sort({ createdAt: -1 });
        res.json(enquiries);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const name = String(req.body.name || '').trim();
        const phone = String(req.body.phone || '').trim();
        if (!name || !phone) return res.status(400).json({ message: 'Name and phone are required.' });

        const enquiry = await Enquiry.create({
            organization: orgId,
            name,
            email: String(req.body.email || '').trim().toLowerCase(),
            phone,
            interestedCourse: req.body.interestedCourse || null,
            source: req.body.source || 'Website',
            followUpDate: req.body.followUpDate || null,
            status: req.body.status || 'New',
            notes: String(req.body.notes || '').trim(),
        });
        const populated = await enquiry.populate('interestedCourse', 'name');
        res.status(201).json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const enquiry = await Enquiry.findOneAndUpdate(
            { _id: req.params.id, organization: req.auth.organizationId },
            {
                ...(req.body.status && { status: req.body.status }),
                ...(req.body.notes !== undefined && { notes: String(req.body.notes).trim() }),
                ...(req.body.followUpDate !== undefined && { followUpDate: req.body.followUpDate || null }),
            },
            { new: true }
        ).populate('interestedCourse', 'name');
        if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });
        res.json(enquiry);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Convert enquiry into a registered Student
router.post('/:id/convert', async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const enquiry = await Enquiry.findOne({ _id: req.params.id, organization: orgId });
        if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });

        const { course, batch } = req.body;
        const [courseDoc, batchDoc] = await Promise.all([
            Course.findOne({ _id: course, organization: orgId }),
            Batch.findOne({ _id: batch, organization: orgId }),
        ]);
        if (!courseDoc || !batchDoc || String(batchDoc.course) !== String(courseDoc._id)) {
            return res.status(400).json({ message: 'Valid course and matching batch are required.' });
        }

        const student = await Student.create({
            organization: orgId,
            studentId: `STU-${Date.now().toString(36).toUpperCase()}`,
            name: enquiry.name,
            email: enquiry.email,
            phone: enquiry.phone,
            course,
            batch,
            status: 'Active',
            notes: `Converted from enquiry (${enquiry.source})`,
        });

        enquiry.status = 'Converted';
        enquiry.convertedStudent = student._id;
        await enquiry.save();
        await writeAudit(req, 'CONVERT_ENQUIRY', 'Enquiry', enquiry._id, student.name);
        res.status(201).json({ enquiry, student });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
