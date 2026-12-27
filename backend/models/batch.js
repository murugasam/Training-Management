const mongoose = require('mongoose');
const { normalizeName } = require('../utils/normalize');

const batchSchema = new mongoose.Schema({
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
    batchCode: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, lowercase: true, trim: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer', default: null },
    starttime: { type: Date, required: true },
    endtime: { type: Date, required: true },
    weeklySchedule: [{ type: String, trim: true }],
    maxCapacity: { type: Number, default: 30, min: 1 },
    status: {
        type: String,
        enum: ['Upcoming', 'Active', 'Completed', 'Cancelled'],
        default: 'Active',
    },
}, { timestamps: true });

batchSchema.pre('validate', function () {
    if (this.name !== undefined) {
        this.name = String(this.name).trim().replace(/\s+/g, ' ');
        this.normalizedName = normalizeName(this.name);
    }
});

batchSchema.index({ ownerUserId: 1, normalizedName: 1, course: 1 }, { unique: true });

const Batch = mongoose.model('Batch', batchSchema);
exports.Batch = Batch;
