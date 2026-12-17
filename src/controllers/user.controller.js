const User = require("../models/user");
const userService = require("../services/userService");

/**
 * Get Logged-in User Profile
 */
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Update User Profile
 */
const updateProfile = async (req, res) => {
  try {
    const fields = ["name", "contact", "profession", "company", "experience", "city", "bio", "hobbies", "photoUrl", "privacyLevel"];
    const profile = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => fields.includes(key)));
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      {$set: profile},
      {
        new: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    return res.status(error.name === "ValidationError" ? 400 : 500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get User By Id
 */
const getUserById = async (req, res) => {
  try {
    const user = await userService.getUserDetails(req.params.id, req.user.id);
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const radiusKm = req.query.radius ? Number(req.query.radius) : null;
    if (radiusKm !== null && (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 500)) {
      return res.status(400).json({success: false, message: "radius must be between 0 and 500 km"});
    }
    const currentUser = await User.findById(req.user.id).select("location");
    const currentUserCoords = currentUser?.location?.coordinates || [0, 0];

    const filters = {
      search: req.query.search,
      profession: req.query.profession,
      city: req.query.city,
      interest: req.query.interest,
      experienceMin: req.query.experienceMin,
      experienceMax: req.query.experienceMax,
    };
    const users = await userService.getAllUsers(req.user.id, currentUserCoords, radiusKm, filters);

    res.status(200).json({
      success: true,
      message: "Users fetched successfully.",
      data: users,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

const listBlockedUsers = async (req, res) => {
  try {
    const blockedUsers = await userService.listBlockedUsers(req.user.id);
    res.status(200).json({success: true, data: blockedUsers});
  } catch (err) {
    res.status(500).json({success: false, message: "Could not load blocked profiles"});
  }
};

const blockUser = async (req, res) => {
  try {
    const result = await userService.blockUser(req.user.id, req.params.id);
    res.status(201).json({success: true, message: "Profile blocked", data: result});
  } catch (err) {
    res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not block profile"});
  }
};

const unblockUser = async (req, res) => {
  try {
    const result = await userService.unblockUser(req.user.id, req.params.id);
    res.status(200).json({success: true, ...result});
  } catch (err) {
    res.status(500).json({success: false, message: "Could not unblock profile"});
  }
};

const updateLocation = async (req, res) => {
  try {
    const { latitude, longitude } = req.body;
    const user = await userService.updateLocation(req.user.id, latitude, longitude);

    res.status(200).json({
      success: true,
      message: "Location updated successfully",
      data: user,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getUserById,
  getAllUsers,
  updateLocation,
  listBlockedUsers,
  blockUser,
  unblockUser,
};
