const { Router } = require('express');
const userRouter = Router();
const { protect } = require("../middleware/authMiddleware");

const userController = require('../controllers/user.controller');


/**
 * @route GET /api/users/me
 * @description Get logged-in user's profile
 * @access Private
 */
userRouter.get("/me", protect, userController.getProfile);
userRouter.put("/me", protect, userController.updateProfile);
userRouter.get("/blocked", protect, userController.listBlockedUsers);
userRouter.get("/", protect,  userController.getAllUsers);
userRouter.patch("/location", protect, userController.updateLocation);
userRouter.post("/:id/block", protect, userController.blockUser);
userRouter.delete("/:id/block", protect, userController.unblockUser);

/**
 * @route GET /api/users/:id
 * @description Get a user by ID
 * @access Private
 */
userRouter.get("/:id",  protect, userController.getUserById);

module.exports = userRouter;
