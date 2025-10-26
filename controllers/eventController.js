const Event = require("../models/Event");
const Attendee = require("../models/Attendee");
const QRCode = require("qr-image");

// @desc    Create new event
// @route   POST /api/events
// @access  Private
exports.createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      date,
      time,
      location,
      venue,
      maxAttendees,
      category,
      isPublic,
      coverImage,
      tags,
      registrationSettings,
    } = req.body;

    // Add organizer to req.body
    req.body.organizer = req.organizer._id;

    const event = await Event.create(req.body);

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all events for organizer
// @route   GET /api/events/organizer/my-events
// @access  Private
exports.getMyEvents = async (req, res, next) => {
  try {
    const events = await Event.getByOrganizer(req.organizer._id);

    // Get stats for each event
    const eventsWithStats = await Promise.all(
      events.map(async (event) => {
        const stats = await event.getStats();
        return {
          ...event.toObject(),
          stats,
        };
      })
    );

    res.status(200).json({
      success: true,
      count: events.length,
      data: eventsWithStats,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single event
// @route   GET /api/events/:id
// @access  Private
exports.getEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id).populate(
      "organizer",
      "name email"
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Check if organizer owns the event
    if (event.organizer._id.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to access this event",
      });
    }

    const stats = await event.getStats();
    const eventWithStats = {
      ...event.toObject(),
      stats,
    };

    res.status(200).json({
      success: true,
      data: eventWithStats,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private
exports.updateEvent = async (req, res, next) => {
  try {
    let event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Check if organizer owns the event
    if (event.organizer.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this event",
      });
    }

    event = await Event.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private
exports.deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Check if organizer owns the event
    if (event.organizer.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this event",
      });
    }

    // Also delete all attendees for this event
    await Attendee.deleteMany({ event: req.params.id });

    await Event.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: "Event and all associated attendees deleted successfully",
      data: {},
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate event share link
// @route   GET /api/events/:id/share
// @access  Private
exports.generateShareLink = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Check if organizer owns the event
    if (event.organizer.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to share this event",
      });
    }

    const shareableLink = `${req.protocol}://${req.get("host")}/api/events/${
      event._id
    }/register`;
    const qrShareData = JSON.stringify({
      eventId: event._id,
      eventTitle: event.title,
      shareTime: new Date().toISOString(),
      type: "event-share",
    });

    res.status(200).json({
      success: true,
      data: {
        shareableLink,
        qrShareData,
        event: {
          id: event._id,
          title: event.title,
          date: event.date,
          time: event.time,
          location: event.location,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get event analytics
// @route   GET /api/events/:id/analytics
// @access  Private
exports.getEventAnalytics = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Check if organizer owns the event
    if (event.organizer.toString() !== req.organizer._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view analytics for this event",
      });
    }

    const stats = await event.getStats();
    const attendees = await Attendee.find({ event: event._id });

    // Registration timeline (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentRegistrations = attendees.filter(
      (attendee) => new Date(attendee.registrationDate) > sevenDaysAgo
    );

    const registrationTimeline = {};
    recentRegistrations.forEach((attendee) => {
      const date = attendee.registrationDate.toISOString().split("T")[0];
      registrationTimeline[date] = (registrationTimeline[date] || 0) + 1;
    });

    // Check-in timeline (for event day)
    const checkedInAttendees = attendees.filter(
      (attendee) => attendee.status === "checked-in"
    );
    const checkInTimeline = {};
    checkedInAttendees.forEach((attendee) => {
      if (attendee.checkInTime) {
        const hour = new Date(attendee.checkInTime).getHours();
        checkInTimeline[hour] = (checkInTimeline[hour] || 0) + 1;
      }
    });

    const analytics = {
      event: {
        id: event._id,
        title: event.title,
        date: event.date,
        time: event.time,
        location: event.location,
        maxAttendees: event.maxAttendees,
      },
      statistics: stats,
      timeline: {
        registration: registrationTimeline,
        checkIn: checkInTimeline,
      },
      demographics: {
        totalAttendees: attendees.length,
        checkedIn: checkedInAttendees.length,
        byCompany: getCompanyStats(attendees),
        byStatus: getStatusStats(attendees),
      },
    };

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
};

// Helper functions for analytics
const getCompanyStats = (attendees) => {
  const companies = {};
  attendees.forEach((attendee) => {
    if (attendee.company) {
      companies[attendee.company] = (companies[attendee.company] || 0) + 1;
    }
  });
  return companies;
};

const getStatusStats = (attendees) => {
  const statuses = {};
  attendees.forEach((attendee) => {
    statuses[attendee.status] = (statuses[attendee.status] || 0) + 1;
  });
  return statuses;
};
