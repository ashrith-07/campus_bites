const express = require('express');
const multer = require('multer');
const cloudinary = require('../utils/cloudinary');
const { authenticateToken, checkVendorRole } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');

const router = express.Router();

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
});

router.post('/image', authenticateToken, checkVendorRole, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'campus-bites',
          resource_type: 'image',
          transformation: [{ width: 800, height: 600, crop: 'limit' }, { quality: 'auto', fetch_format: 'auto' }],
        },
        (error, uploaded) => (error ? reject(error) : resolve(uploaded)),
      );
      uploadStream.end(req.file.buffer);
    });

    res.json({ success: true, imageUrl: result.secure_url, publicId: result.public_id });
  } catch (error) {
    console.error('[Upload] Cloudinary error:', error.message);
    next(new HttpError(502, 'Image upload failed. Please try again.'));
  }
});

module.exports = router;
