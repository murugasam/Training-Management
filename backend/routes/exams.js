const express = require('express');
const router = express.Router();
const { Exam } = require('../models/exam');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { Student } = require('../models/students');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

function computeGrade(marks, maxMarks) {
    const pct = (marks / maxMarks) * 100;
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B';
    if (pct >= 60) return 'C';
    if (pct >= 50) return 'D';
    return 'F';
}

router.get('/', async (req, res) => {
    try {
        const exams = await Exam.find({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .populate('course', 'name')
            .populate('batch', 'name')
            .populate('results.student', 'name studentId')
            .sort({ examDate: -1 });
        res.json(exams);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', requireRole('institute_admin', 'staff', 'trainer'), async (req, res) => {
    try {
        const orgId = req.auth.organizationId;
        const userId = req.user.id;
        const { title, course, batch, examDate, maxMarks = 100 } = req.body;
        if (!title || !course || !batch || !examDate) {
            return res.status(400).json({ message: 'Title, course, batch, and date are required.' });
        }

        const [courseDoc, batchDoc] = await Promise.all([
            Course.findOne({ _id: course, ownerUserId: userId }),
            Batch.findOne({ _id: batch, ownerUserId: userId }),
        ]);
        if (!courseDoc || !batchDoc) {
            return res.status(404).json({ message: 'Course or batch not found.' });
        }

        const exam = await Exam.create({
            organization: orgId,
            ownerUserId: userId,
            title: String(title).trim(),
            course,
            batch,
            examDate: new Date(examDate),
            maxMarks: Number(maxMarks) || 100,
            results: [],
        });
        const populated = await exam.populate([
            { path: 'course', select: 'name' },
            { path: 'batch', select: 'name' },
        ]);
        res.status(201).json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.post('/:id/results', requireRole('institute_admin', 'staff', 'trainer'), async (req, res) => {
    try {
        const userId = req.user.id;
        const exam = await Exam.findOne({
            _id: req.params.id,
            ownerUserId: userId,
            organization: req.auth.organizationId,
        });
        if (!exam) return res.status(404).json({ message: 'Exam not found.' });

        const { student, marks, remarks = '' } = req.body;
        const score = Number(marks);
        if (!student || isNaN(score) || score < 0 || score > exam.maxMarks) {
            return res.status(400).json({ message: `Marks must be between 0 and ${exam.maxMarks}.` });
        }

        const studentDoc = await Student.findOne({ _id: student, ownerUserId: userId });
        if (!studentDoc) return res.status(404).json({ message: 'Student not found.' });

        const grade = computeGrade(score, exam.maxMarks);
        const existingIdx = exam.results.findIndex((r) => String(r.student) === String(student));
        if (existingIdx >= 0) {
            exam.results[existingIdx] = { student, marks: score, grade, remarks };
        } else {
            exam.results.push({ student, marks: score, grade, remarks });
        }

        await exam.save();
        const populated = await exam.populate([
            { path: 'course', select: 'name' },
            { path: 'batch', select: 'name' },
            { path: 'results.student', select: 'name studentId' },
        ]);
        res.json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
