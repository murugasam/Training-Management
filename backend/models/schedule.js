const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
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
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer', default: null },
    dateKey: { type: String, required: true, trim: true }, // YYYY-MM-DD
    startTime: { type: String, required: true, trim: true }, // HH:MM
    endTime: { type: String, required: true, trim: true },   // HH:MM
    room: { type: String, trim: true, default: 'Room 101' },
    status: {
        type: String,
        enum: ['Upcoming', 'Completed', 'Cancelled'],
        default: 'Upcoming',
    },
}, { timestamps: true });

const Schedule = mongoose.model('Schedule', scheduleSchema);
exports.Schedule = Schedule;
