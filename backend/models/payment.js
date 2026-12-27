const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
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
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    totalFee: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    amountPaid: { type: Number, required: true, min: 0 },
    paymentMethod: {
        type: String,
        enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Online Portal'],
        default: 'UPI',
    },
    receiptNo: { type: String, required: true, trim: true },
    status: {
        type: String,
        enum: ['Paid', 'Partial', 'Pending', 'Overdue'],
        default: 'Paid',
    },
    dueDate: { type: Date, default: null },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: '' },
}, { timestamps: true });

paymentSchema.index({ ownerUserId: 1, receiptNo: 1 }, { unique: true });

const Payment = mongoose.model('Payment', paymentSchema);
exports.Payment = Payment;
