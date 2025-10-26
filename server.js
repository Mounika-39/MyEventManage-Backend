const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorMiddleware");

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Routes
app.use("/api/organizers", require("./routes/organizerRoutes"));
app.use("/api/events", require("./routes/eventRoutes"));

// Health Check Route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Event Management Backend is running!",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// Error Handling Middleware
app.use(errorHandler);

// Handle undefined routes
// /server.js (FIXED CATCH-ALL BLOCK)

// ... (existing route definitions like app.use('/api/events', ...))

// 9. Error Handling Middleware (MUST be placed before the final catch-all)
app.use(errorHandler);

// 10. Handle undefined routes (Final Catch-All Handler)
// This must be the *last* app.use call before app.listen
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route Not Found: Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Event Management Backend Started!`);
  console.log(`📍 Port: ${PORT}`);
  console.log(`🌐 Environment: ${process.env.NODE_ENV}`);
  console.log(`📊 Health: http://localhost:${PORT}/api/health`);
  console.log(`🗄️ Database: ${process.env.MONGODB_URI}`);
});

// /server.js (ORIGINAL, problematic code)
