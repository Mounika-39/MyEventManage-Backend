const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Please add event title"],
      trim: true,
      maxlength: [100, "Title cannot be more than 100 characters"],
    },
    description: {
      type: String,
      maxlength: [1000, "Description cannot be more than 1000 characters"],
    },
    date: {
      type: Date,
      required: [true, "Please add event date"],
    },
    time: {
      type: String,
      required: [true, "Please add event time"],
    },
    location: {
      type: String,
      required: [true, "Please add event location"],
      trim: true,
      maxlength: [200, "Location cannot be more than 200 characters"],
    },
    venue: {
      type: String,
      trim: true,
    },
    maxAttendees: {
      type: Number,
      default: 100,
      min: [1, "Max attendees must be at least 1"],
      max: [10000, "Max attendees cannot exceed 10000"],
    },
    category: {
      type: String,
      enum: [
        "conference",
        "workshop",
        "seminar",
        "meetup",
        "social",
        "sports",
        "other",
      ],
      default: "other",
    },
    status: {
      type: String,
      enum: ["draft", "published", "cancelled", "completed"],
      default: "draft",
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    organizer: {
      type: mongoose.Schema.ObjectId,
      ref: "Organizer",
      required: true,
    },
    coverImage: {
      type: String,
      default: "",
    },
    tags: [String],
    registrationSettings: {
      requiresApproval: {
        type: Boolean,
        default: false,
      },
      allowWaitlist: {
        type: Boolean,
        default: true,
      },
      registrationDeadline: {
        type: Date,
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for attendee count
eventSchema.virtual("attendeeCount", {
  ref: "Attendee",
  localField: "_id",
  foreignField: "event",
  count: true,
});

// Virtual for check-in count
eventSchema.virtual("checkInCount", {
  ref: "Attendee",
  localField: "_id",
  foreignField: "event",
  count: true,
  match: { status: "checked-in" },
});

// Index for better query performance
eventSchema.index({ organizer: 1, createdAt: -1 });
eventSchema.index({ date: 1, status: 1 });
eventSchema.index({ status: 1 });

// Static method to get events by organizer
eventSchema.statics.getByOrganizer = function (organizerId) {
  return this.find({ organizer: organizerId })
    .populate("organizer", "name email")
    .sort({ createdAt: -1 });
};

// Instance method to check if event is full
eventSchema.methods.isFull = async function () {
  await this.populate("attendeeCount");
  return this.attendeeCount >= this.maxAttendees;
};

// Instance method to get event statistics
eventSchema.methods.getStats = async function () {
  await this.populate("attendeeCount");
  await this.populate("checkInCount");

  return {
    totalRegistrations: this.attendeeCount || 0,
    checkedInCount: this.checkInCount || 0,
    availableSpots: this.maxAttendees - (this.attendeeCount || 0),
    checkInRate:
      this.attendeeCount > 0
        ? (((this.checkInCount || 0) / this.attendeeCount) * 100).toFixed(1)
        : 0,
  };
};

module.exports = mongoose.model("Event", eventSchema);
