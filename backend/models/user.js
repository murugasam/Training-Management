const mongoose = require('mongoose');

const ROLES = ['super_admin', 'institute_admin', 'staff', 'trainer', 'student'];

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
        type: String,
        enum: ROLES,
        default: 'institute_admin',
        required: true,
    },
    organization: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true,
    },
    organizationName: { type: String, trim: true, default: '' },
    permissions: [{ type: String }],
    status: {
        type: String,
        enum: ['active', 'inactive'],
        default: 'active',
    },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
exports.User = User;
exports.ROLES = ROLES;
