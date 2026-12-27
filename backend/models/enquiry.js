const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema({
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
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, required: true, trim: true },
    interestedCourse: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    source: {
        type: String,
        enum: ['Website', 'Walk-in', 'Referral', 'Social Media', 'Phone'],
        default: 'Website',
    },
    followUpDate: { type: Date, default: null },
    status: {
        type: String,
        enum: ['New', 'Contacted', 'Interested', 'Converted', 'Lost'],
        default: 'New',
    },
    notes: { type: String, trim: true, default: '' },
    convertedStudent: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
}, { timestamps: true });

const Enquiry = mongoose.model('Enquiry', enquirySchema);
exports.Enquiry = Enquiry;
