const mongoose = require('mongoose');
const { normalizeName } = require('../utils/normalize');

const subjectSchema = new mongoose.Schema({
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
}, { timestamps: true });

subjectSchema.pre('validate', function () {
    if (this.name !== undefined) {
        this.name = String(this.name).trim().replace(/\s+/g, ' ');
        this.normalizedName = normalizeName(this.name);
    }
});

// User-scoped case- and whitespace-insensitive unique index
subjectSchema.index({ ownerUserId: 1, normalizedName: 1 }, { unique: true });

const Subject = mongoose.model('Subject', subjectSchema);
exports.Subject = Subject;
