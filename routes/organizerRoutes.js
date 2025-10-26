const express = require("express");
const {
  register,
  login,
  getMe,
  updateMe,
  logout,
} = require("../controllers/organizerController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.post("/register", register);
router.post("/login", login);

// Protected routes
router.use(protect); // All routes below this middleware are protected

router.get("/me", getMe);
router.put("/me", updateMe);
router.get("/logout", logout);

module.exports = router;
