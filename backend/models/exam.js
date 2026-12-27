const mongoose = require('mongoose');

const examResultSchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    marks: { type: Number, required: true, min: 0 },
    grade: { type: String, trim: true, default: '' },
    remarks: { type: String, trim: true, default: '' },
}, { _id: false });

const examSchema = new mongoose.Schema({
    organization: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true,
    },
    ownerUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    title: { type: String, required: true, trim: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    examDate: { type: Date, required: true },
    maxMarks: { type: Number, default: 100, min: 1 },
    results: [examResultSchema],
}, { timestamps: true });

const Exam = mongoose.model('Exam', examSchema);
exports.Exam = Exam;
