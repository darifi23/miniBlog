import { v2 as cloudinary } from 'cloudinary';
import streamifier from 'streamifier';

export const cloudinaryConfigured = () => Boolean(
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
);

const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/gif': (b) => ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('ascii')),
  'image/webp': (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  'application/pdf': (b) => b.subarray(0, 5).toString('ascii') === '%PDF-',
};

// Reject files whose bytes do not match the declared type (for types we can check).
export const verifyFileSignature = (file) => {
  const check = SIGNATURES[file.mimetype];
  return !check || check(file.buffer);
};

export async function uploadBuffer(file, folder = 'miniBlog') {
  if (!cloudinaryConfigured()) {
    const err = new Error('Image uploads are not configured on the server (Cloudinary credentials missing)');
    err.status = 503; err.expose = true;
    throw err;
  }
  if (!verifyFileSignature(file)) {
    const err = new Error('Uploaded file content does not match its declared type');
    err.status = 400;
    throw err;
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'auto' },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    streamifier.createReadStream(file.buffer).pipe(stream);
  });
}
