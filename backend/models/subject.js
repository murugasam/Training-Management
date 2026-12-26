const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
    organization: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true,
    },
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
}, { timestamps: true });

// Case-insensitive unique index scoped per organization
subjectSchema.index({ organization: 1, name: 1 }, {
    unique: true,
    collation: { locale: 'en', strength: 2 },
});

const Subject = mongoose.model('Subject', subjectSchema);
exports.Subject = Subject;
