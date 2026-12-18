const cloudinary = require("../config/cloudinary");

const uploadToCloudinary = (file) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream({
    folder: "workibe",
    resource_type: "image",
    allowed_formats: ["jpg", "jpeg", "png", "webp"],
    transformation: [{width: 1600, height: 1600, crop: "limit"}],
    unique_filename: true,
    overwrite: false,
  }, (error, result) => error ? reject(error) : resolve(result));
  stream.end(file.buffer);
});

const requireUploadConfig = (res) => {
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) return true;
  res.status(503).json({success: false, message: "Image uploads are not configured"});
  return false;
};

/**
 * POST /api/uploads  (single file, field name: "image")
 */
const uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }
    if (!requireUploadConfig(res)) return;
    const result = await uploadToCloudinary(req.file);

    res.status(201).json({
      success: true,
      message: "Image uploaded successfully",
      data: {
        url: result.secure_url,
        publicId: result.public_id,
      },
    });
  } catch (err) {
    res.status(502).json({ success: false, message: err.message || "Upload failed" });
  }
};

/**
 * POST /api/uploads/multiple  (up to 5 files, field name: "images")
 */
const uploadMultipleImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: "No files uploaded" });
    }
    if (!requireUploadConfig(res)) return;

    const results = await Promise.all(req.files.map(uploadToCloudinary));
    const urls = results.map((result) => ({url: result.secure_url, publicId: result.public_id}));

    res.status(201).json({
      success: true,
      message: "Images uploaded successfully",
      data: urls,
    });
  } catch (err) {
    res.status(502).json({ success: false, message: err.message || "Upload failed" });
  }
};

module.exports = { uploadImage, uploadMultipleImages };
