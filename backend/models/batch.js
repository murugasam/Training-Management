const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema({
    organization: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true,
    },
    batchCode: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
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

batchSchema.index({ organization: 1, name: 1, course: 1 }, {
    unique: true,
    collation: { locale: 'en', strength: 2 },
});

const Batch = mongoose.model('Batch', batchSchema);
exports.Batch = Batch;
