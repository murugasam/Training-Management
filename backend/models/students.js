const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
    organization: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true,
    },
    studentId: { type: String, trim: true, default: '' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Completed', 'Dropped'],
        default: 'Active',
    },
    notes: { type: String, trim: true, default: '' },
}, { timestamps: true });

studentSchema.index({ organization: 1, name: 1, batch: 1 }, {
    unique: true,
    collation: { locale: 'en', strength: 2 },
});

const Student = mongoose.model('Student', studentSchema);
exports.Student = Student;
