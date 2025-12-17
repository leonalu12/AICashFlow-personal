// backend/services/s3service.js
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

let s3ClientSingleton = null;

function getS3Client() {
  if (!s3ClientSingleton) {
    if (!process.env.AWS_REGION) {
      throw new Error('Missing env: AWS_REGION');
    }
    s3ClientSingleton = new S3Client({ region: process.env.AWS_REGION });
  }
  return s3ClientSingleton;
}

/**
 * 统一生成 S3 Key（你也可以把 prefix 变成可配置）
 */
function buildS3Key(originalname, prefix = 'contracts') {
  return `${prefix}/${Date.now()}-${originalname}`;
}

/**
 * 上传 buffer 到 S3（multer.memoryStorage() 正好就是 buffer）
 */
async function uploadBufferToS3({ buffer, mimetype, originalname, keyPrefix = 'contracts' }) {
  if (!process.env.S3_BUCKET_NAME) {
    throw new Error('Missing env: S3_BUCKET_NAME');
  }
  if (!buffer || !originalname) {
    throw new Error('uploadBufferToS3: invalid file input');
  }

  const client = getS3Client();
  const key = buildS3Key(originalname, keyPrefix);

  try {
    const resp = await client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: key,
        Body: buffer,
        ContentType: mimetype
      })
    );

    // return {
    //   bucket: process.env.S3_BUCKET_NAME,
    //   key,
    //   etag: resp.ETag
    // };
    return {
      bucket: process.env.S3_BUCKET_NAME,
      s3_key: key,  // 唯一定位文件
      original_name: originalname
    };
  } catch (err) {
    // 这里统一包装错误，外层看到的信息更干净
    console.error('❌ S3 upload failed:', err);
    throw new Error(`S3 upload failed: ${err?.name || err?.message || 'Unknown error'}`);
  }
}

module.exports = {
  getS3Client,
  buildS3Key,
  uploadBufferToS3
};
