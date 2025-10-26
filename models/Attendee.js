const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid"); // Import UUID for token generation

const attendeeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please add attendee name"],
      trim: true,
      maxlength: [100, "Name cannot be more than 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Please add attendee email"],
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please add a valid email",
      ],
    },
    phone: {
      type: String,
      trim: true,
    },
    company: {
      type: String,
      trim: true,
    },
    position: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["registered", "checked-in", "cancelled", "waitlisted"],
      default: "registered",
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    checkInTime: {
      type: Date,
    },
    checkInMethod: {
      type: String,
      enum: ["qr", "manual", "nfc", "barcode"],
      default: "qr",
    },
    notes: {
      type: String,
      maxlength: [500, "Notes cannot be more than 500 characters"],
    },
    event: {
      type: mongoose.Schema.ObjectId,
      ref: "Event",
      required: true,
    },
    organizer: {
      type: mongoose.Schema.ObjectId,
      ref: "Organizer",
      required: true,
    },
    // This stores the clean, unique UUID used for the QR code lookup
    qrCodeData: {
      type: String,
      unique: true,
    },
    customFields: {
      type: Map,
      of: String,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to ensure unique email per event
attendeeSchema.index({ email: 1, event: 1 }, { unique: true });

// Index for better query performance
attendeeSchema.index({ event: 1, status: 1 });
attendeeSchema.index({ organizer: 1, registrationDate: -1 });
attendeeSchema.index({ qrCodeData: 1 }); // Index for fast check-in lookup

// FIX: Pre-save middleware to generate QR code data (simple UUID for stability)
attendeeSchema.pre("save", function (next) {
  if (this.isNew && !this.qrCodeData) {
    // Generates a simple, unique UUID string as the token
    this.qrCodeData = uuidv4();
  }
  next();
});

// Static method to get attendees by event
attendeeSchema.statics.getByEvent = function (eventId) {
  return this.find({ event: eventId })
    .populate("event", "title date location")
    .sort({ registrationDate: -1 });
};

// Static method to get event statistics
attendeeSchema.statics.getEventStats = async function (eventId) {
  // Ensure we use a valid ObjectId reference for the aggregation match
  const eventObjectId = new mongoose.Types.ObjectId(eventId);

  const stats = await this.aggregate([
    { $match: { event: eventObjectId } },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const result = {
    totalRegistrations: 0,
    checkedInCount: 0,
    registeredCount: 0,
    cancelledCount: 0,
    waitlistedCount: 0,
  };

  stats.forEach((stat) => {
    result.totalRegistrations += stat.count;
    if (stat._id === "checked-in") result.checkedInCount = stat.count;
    if (stat._id === "registered") result.registeredCount = stat.count;
    if (stat._id === "cancelled") result.cancelledCount = stat.count;
    if (stat._id === "waitlisted") result.waitlistedCount = stat.count;
  });

  result.checkInRate =
    result.totalRegistrations > 0
      ? ((result.checkedInCount / result.totalRegistrations) * 100).toFixed(1)
      : 0;
  result.pendingCheckIns = result.registeredCount;

  return result;
};

// Instance method to check in attendee
attendeeSchema.methods.checkIn = function (method = "qr") {
  this.status = "checked-in";
  this.checkInTime = new Date();
  this.checkInMethod = method;
  return this.save();
};

module.exports = mongoose.model("Attendee", attendeeSchema);
