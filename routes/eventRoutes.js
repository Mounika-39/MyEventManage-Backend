const express = require("express");
const {
  createEvent,
  getMyEvents,
  getEvent,
  updateEvent,
  deleteEvent,
  generateShareLink,
  getEventAnalytics,
} = require("../controllers/eventController");

const {
  registerAttendee,
  generateQRCode,
  checkInAttendee,
  manualCheckIn,
  getEventAttendees,
  getAttendeeStats,
} = require("../controllers/attendeeController");

const { protect } = require("../middleware/authMiddleware");
const { optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes (attendee registration and QR code generation)
router.post("/:eventId/register", registerAttendee);
router.get("/attendees/:id/qr", generateQRCode);

// Protected routes (organizer only)
router.use(protect); // All routes below this middleware are protected

// Event management routes
router.post("/", createEvent);
router.get("/organizer/my-events", getMyEvents);
router.get("/:id", getEvent);
router.put("/:id", updateEvent);
router.delete("/:id", deleteEvent);
router.get("/:id/share", generateShareLink);
router.get("/:id/analytics", getEventAnalytics);

// Attendee management routes
router.post("/attendees/checkin", checkInAttendee);
router.post("/attendees/manual-checkin", manualCheckIn);
router.get("/:eventId/attendees", getEventAttendees);
router.get("/:eventId/attendees/stats", getAttendeeStats);

module.exports = router;
