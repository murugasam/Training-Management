const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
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
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    category: {
        type: String,
        enum: ['Registration', 'Schedule', 'Attendance', 'Payment', 'Certificate', 'Announcement'],
        default: 'Announcement',
    },
    read: { type: Boolean, default: false },
}, { timestamps: true });

const Notification = mongoose.model('Notification', notificationSchema);
exports.Notification = Notification;
