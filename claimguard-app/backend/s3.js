const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const BUCKET = process.env.S3_BUCKET_NAME || '';
const REGION = process.env.AWS_REGION || 'us-east-1';

const s3 = new S3Client({
  region: REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

const S3_CONFIGURED =
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_ACCESS_KEY_ID !== 'your_access_key_id_here' &&
  BUCKET;

const LOCAL_UPLOADS_DIR = path.join(__dirname, 'uploads');

/**
 * Upload a file buffer to S3.
 * Falls back to saving on disk and serving via express.static when S3 is not configured.
 */
async function uploadToS3(buffer, originalName, mimeType, folder = 'claims') {
  if (!S3_CONFIGURED) {
    const ext = path.extname(originalName) || '.jpg';
    const filename = `${uuidv4()}${ext}`;
    const key = `${folder}/${filename}`;
    const dirPath = path.join(LOCAL_UPLOADS_DIR, folder);
    fs.mkdirSync(dirPath, { recursive: true });
    fs.writeFileSync(path.join(dirPath, filename), buffer);
    const port = process.env.PORT || 5000;
    return {
      key,
      url: `http://localhost:${port}/uploads/${key}`,
      local: true,
    };
  }

  const ext = originalName.split('.').pop() || 'jpg';
  const key = `${folder}/${uuidv4()}.${ext}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
    })
  );

  const url = `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
  return { key, url, local: false };
}

/**
 * Generate a pre-signed URL for a private S3 object.
 */
async function getPresignedUrl(key, expiresIn = 3600) {
  if (!S3_CONFIGURED) return null;
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: BUCKET, Key: key }),
    { expiresIn }
  );
}

module.exports = { uploadToS3, getPresignedUrl, S3_CONFIGURED };
