const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    subscriptionPlan: {
        type: String,
        enum: ['free', 'pro', 'enterprise'],
        default: 'pro',
    },
    status: {
        type: String,
        enum: ['active', 'suspended'],
        default: 'active',
    },
    settings: {
        currency: { type: String, default: 'INR' },
        timezone: { type: String, default: 'Asia/Kolkata' },
    },
}, { timestamps: true });

const Organization = mongoose.model('Organization', organizationSchema);
exports.Organization = Organization;
