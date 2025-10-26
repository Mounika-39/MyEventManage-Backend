const Attendee = require("../models/Attendee");
const Event = require("../models/Event");
const QRCode = require("qr-image"); // Used for QR image generation

// @desc    Register attendee for event
// @route   POST /api/events/:eventId/register
// @access  Public
exports.registerAttendee = async (req, res, next) => {
  try {
    const { eventId } = req.params;
    const { name, email, phone, company, position, notes, customFields } =
      req.body;

    // --- Validation and Checks (No changes needed here) ---
    const event = await Event.findById(eventId);
    if (!event || event.status !== "published") {
      return res.status(404).json({
        success: false,
        message: "Event not found or not available for registration",
      });
    }

    const isFull = await event.isFull();
    if (isFull) {
      return res.status(400).json({
        success: false,
        message: "Event is full. Registration closed.",
      });
    }

    const existingAttendee = await Attendee.findOne({ email, event: eventId });
    if (existingAttendee) {
      return res.status(409).json({
        success: false,
        message: "Already registered for this event",
        data: {
          attendee: existingAttendee,
          qrCodeUrl: `/api/attendees/${existingAttendee._id}/qr`,
        },
      });
    }

    // --- Create Attendee (Model pre-save hook handles qrCodeData generation) ---
    const attendee = await Attendee.create({
      name,
      email,
      phone,
      company,
      position,
      notes,
      customFields,
      event: eventId,
      organizer: event.organizer,
    });

    // The qrCodeData field now contains the simple UUID token.

    res.status(201).json({
      success: true,
      message: "Registration successful",
      data: {
        attendee: {
          _id: attendee._id,
          name: attendee.name,
          email: attendee.email,
          event: attendee.event,
        },
        // Frontend uses this URL to render the QR image
        qrCodeUrl: `/api/attendees/${attendee._id}/qr`,
        // Send the actual simple token for the frontend to use in debug/display
        qrCodeToken: attendee.qrCodeData,
        registrationId: attendee._id,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate QR code for attendee (image stream)
// @route   GET /api/attendees/:id/qr
// @access  Public
exports.generateQRCode = async (req, res, next) => {
  try {
    const attendee = await Attendee.findById(req.params.id).populate(
      "event",
      "title date location"
    );

    if (!attendee) {
      return res.status(404).json({
        success: false,
        message: "Attendee not found",
      });
    }

    // FIX: The encoded data is the simple UUID stored in qrCodeData
    const qrData = attendee.qrCodeData;

    // Generate QR code (PNG stream)
    const qr_png = QRCode.image(qrData, {
      type: "png",
      size: 10,
      margin: 2,
    });

    res.setHeader("Content-Type", "image/png");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="qr-${attendee._id}.png"`
    );

    qr_png.pipe(res);
  } catch (error) {
    next(error);
  }
};

// @desc    Check-in attendee using QR code (NEW SIMPLE LOGIC)
// @route   POST /api/events/attendees/checkin
// @access  Private
exports.checkInAttendee = async (req, res, next) => {
  try {
    // FIX: Expecting the simple token ID from the scanner
    const { qrCodeToken } = req.body;

    if (!qrCodeToken) {
      return res.status(400).json({
        success: false,
        message: "QR Code Token is required for check-in",
      });
    }

    // Find attendee using the simple unique token ID
    const attendee = await Attendee.findOne({
      qrCodeData: qrCodeToken,
    }).populate("event", "title date location organizer");

    if (!attendee) {
      return res.status(404).json({
        success: false,
        message: "Invalid QR Code Token or attendee not found",
      });
    }

    // Check if organizer owns the event
    if (attendee.event.organizer.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to check-in attendees for this event",
      });
    }

    // Check if already checked in
    if (attendee.status === "checked-in") {
      return res.status(409).json({
        success: false,
        message: "Attendee already checked in",
        data: {
          checkInTime: attendee.checkInTime,
          attendee: attendee,
        },
      });
    }

    // Perform check-in
    await attendee.checkIn("qr");

    res.status(200).json({
      success: true,
      message: `Check-in successful! Welcome ${attendee.name}`,
      data: {
        attendee: {
          _id: attendee._id,
          name: attendee.name,
          email: attendee.email,
          status: attendee.status,
          checkInTime: attendee.checkInTime,
        },
        event: {
          title: attendee.event.title,
          date: attendee.event.date,
          location: attendee.event.location,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Manual check-in attendee (No change needed)
// @route   POST /api/events/attendees/manual-checkin
// @access  Private
exports.manualCheckIn = async (req, res, next) => {
  try {
    const { email, eventId } = req.body;
    // ... (logic remains the same)

    // Find attendee
    const attendee = await Attendee.findOne({ email, event: eventId }).populate(
      "event",
      "title date location organizer"
    );

    if (!attendee) {
      return res.status(404).json({
        success: false,
        message: "Registration not found for this event",
      });
    }

    // Check if organizer owns the event
    if (attendee.event.organizer.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to check-in attendees for this event",
      });
    }

    if (attendee.status === "checked-in") {
      return res.status(409).json({
        success: false,
        message: "Already checked in",
      });
    }

    // Perform check-in
    await attendee.checkIn("manual");

    res.status(200).json({
      success: true,
      message: `Manual check-in successful for ${attendee.name}`,
      data: {
        attendee: {
          _id: attendee._id,
          name: attendee.name,
          email: attendee.email,
          status: attendee.status,
          checkInTime: attendee.checkInTime,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all attendees for an event (No change needed)
// @route   GET /api/events/:eventId/attendees
// @access  Private
exports.getEventAttendees = async (req, res, next) => {
  // ... (logic remains the same)

  try {
    const { eventId } = req.params;
    const { status, page = 1, limit = 10, search } = req.query;

    // Check if event exists and organizer owns it
    const event = await Event.findById(eventId);
    if (!event) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }
    if (event.organizer.toString() !== req.organizer._id.toString()) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Not authorized to view attendees for this event",
        });
    }

    // Build query
    let query = { event: eventId };
    if (status && status !== "all") {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { company: { $regex: search, $options: "i" } },
      ];
    }

    // Pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const attendees = await Attendee.find(query)
      .sort({ registrationDate: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Attendee.countDocuments(query);

    res.status(200).json({
      success: true,
      data: {
        attendees,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get attendee statistics for event (No change needed)
// @route   GET /api/events/:eventId/attendees/stats
// @access  Private
exports.getAttendeeStats = async (req, res, next) => {
  // ... (logic remains the same)

  try {
    const { eventId } = req.params;

    // Check if event exists and organizer owns it
    const event = await Event.findById(eventId);
    if (!event) {
      return res
        .status(404)
        .json({ success: false, message: "Event not found" });
    }

    if (event.organizer.toString() !== req.organizer._id.toString()) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Not authorized to view stats for this event",
        });
    }

    const stats = await Attendee.getEventStats(eventId);

    res.status(200).json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
};
