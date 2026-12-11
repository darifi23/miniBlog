import multer from 'multer';

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const FILE_MIMES = [...IMAGE_MIMES, 'application/pdf', 'text/plain'];

const fileFilter = (req, file, cb) => {
  const allowed = file.fieldname === 'coverImage' ? IMAGE_MIMES : FILE_MIMES;
  if (allowed.includes(file.mimetype)) return cb(null, true);
  const err = new Error(file.fieldname === 'coverImage'
    ? 'Cover image must be a JPEG, PNG, GIF or WebP image'
    : 'Attachment type not allowed (images, PDF or plain text only)');
  err.status = 400;
  return cb(err, false);
};

export default multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 11, fields: 20 },
});
