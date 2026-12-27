const mongoose = require('mongoose');

const trainerSchema = new mongoose.Schema({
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
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    skills: [{ type: String, trim: true }],
    availability: { type: String, trim: true, default: 'Full-Time' },
    status: {
        type: String,
        enum: ['Active', 'On Leave', 'Inactive'],
        default: 'Active',
    },
    rating: { type: Number, default: 5, min: 1, max: 5 },
}, { timestamps: true });

const Trainer = mongoose.model('Trainer', trainerSchema);
exports.Trainer = Trainer;
