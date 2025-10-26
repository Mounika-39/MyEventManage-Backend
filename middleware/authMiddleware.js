const jwt = require("jsonwebtoken");
const Organizer = require("../models/Organizer");

// Protect routes - JWT verification
const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // Get token from header
      token = req.headers.authorization.split(" ")[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get organizer from token
      req.organizer = await Organizer.findById(decoded.id).select("-password");

      if (!req.organizer) {
        return res.status(401).json({
          success: false,
          message: "Not authorized, organizer not found",
        });
      }

      next();
    } catch (error) {
      console.error("Auth middleware error:", error);
      return res.status(401).json({
        success: false,
        message: "Not authorized, token failed",
      });
    }
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not authorized, no token",
    });
  }
};

// Grant access to specific roles (future use)
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.organizer.role)) {
      return res.status(403).json({
        success: false,
        message: `Organizer role ${req.organizer.role} is not authorized to access this route`,
      });
    }
    next();
  };
};

// Optional auth - doesn't throw error if no token
const optionalAuth = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.organizer = await Organizer.findById(decoded.id).select("-password");
    } catch (error) {
      // Continue without auth - don't throw error
      console.log("Optional auth failed, continuing...");
    }
  }

  next();
};

module.exports = {
  protect,
  authorize,
  optionalAuth,
};
