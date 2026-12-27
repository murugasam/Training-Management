const mongoose = require('mongoose');
const { normalizeName } = require('../utils/normalize');

const courseSchema = new mongoose.Schema({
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
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, lowercase: true, trim: true },
    code: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    duration: { type: String, trim: true, default: '12 Weeks' },
    fees: { type: Number, default: 0, min: 0 },
    status: {
        type: String,
        enum: ['Active', 'Draft', 'Archived'],
        default: 'Active',
    },
    syllabus: [{ type: String, trim: true }],
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer', default: null },
    subjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true }],
}, { timestamps: true });

courseSchema.pre('validate', function () {
    if (this.name !== undefined) {
        this.name = String(this.name).trim().replace(/\s+/g, ' ');
        this.normalizedName = normalizeName(this.name);
    }
});

courseSchema.index({ ownerUserId: 1, normalizedName: 1 }, { unique: true });

const Course = mongoose.model('Course', courseSchema);
exports.Course = Course;
