const Organizer = require("../models/Organizer");

// @desc    Register organizer
// @route   POST /api/organizers/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, company, phone } = req.body;

    // Check if organizer exists
    const existingOrganizer = await Organizer.findOne({ email });
    if (existingOrganizer) {
      return res.status(400).json({
        success: false,
        message: "Organizer with this email already exists",
      });
    }

    // Create organizer
    const organizer = await Organizer.create({
      name,
      email,
      password,
      company,
      phone,
    });

    // Update last login
    await organizer.updateLastLogin();

    sendTokenResponse(organizer, 201, res, "Organizer registered successfully");
  } catch (error) {
    next(error);
  }
};

// @desc    Login organizer
// @route   POST /api/organizers/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Validate email & password
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide an email and password",
      });
    }

    // Check for organizer
    const organizer = await Organizer.findOne({ email }).select("+password");
    if (!organizer) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // Check if password matches
    const isMatch = await organizer.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // Update last login
    await organizer.updateLastLogin();

    sendTokenResponse(organizer, 200, res, "Login successful");
  } catch (error) {
    next(error);
  }
};

// @desc    Get current logged in organizer
// @route   GET /api/organizers/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const organizer = await Organizer.findById(req.organizer._id);

    res.status(200).json({
      success: true,
      data: organizer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update organizer details
// @route   PUT /api/organizers/me
// @access  Private
exports.updateMe = async (req, res, next) => {
  try {
    const fieldsToUpdate = {
      name: req.body.name,
      company: req.body.company,
      phone: req.body.phone,
    };

    const organizer = await Organizer.findByIdAndUpdate(
      req.organizer._id,
      fieldsToUpdate,
      {
        new: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Organizer updated successfully",
      data: organizer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Log organizer out / clear cookie
// @route   GET /api/organizers/logout
// @access  Private
exports.logout = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      message: "Logged out successfully",
      data: {},
    });
  } catch (error) {
    next(error);
  }
};

// Helper function to get token from model, create cookie and send response
const sendTokenResponse = (organizer, statusCode, res, message) => {
  // Create token
  const token = organizer.getSignedJwtToken();

  res.status(statusCode).json({
    success: true,
    message,
    data: {
      token,
      organizer: {
        _id: organizer._id,
        name: organizer.name,
        email: organizer.email,
        company: organizer.company,
        phone: organizer.phone,
      },
    },
  });
};
