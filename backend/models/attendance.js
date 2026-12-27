const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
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
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    dateKey: { type: String, required: true, trim: true }, // YYYY-MM-DD
    status: {
        type: String,
        enum: ['Present', 'Absent', 'Late', 'Leave'],
        required: true,
    },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, trim: true, default: '' },
}, { timestamps: true });

// Prevent duplicate attendance record for the same user/student/batch/day
attendanceSchema.index({ ownerUserId: 1, batch: 1, student: 1, dateKey: 1 }, { unique: true });

const Attendance = mongoose.model('Attendance', attendanceSchema);
exports.Attendance = Attendance;
