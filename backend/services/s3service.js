// backend/services/s3service.js
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3 = new S3Client({ region: process.env.AWS_REGION });
const BUCKET = process.env.S3_BUCKET_NAME;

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

/**
 * 生成 S3 文件的预签名 URL（有效期1小时）
 */
async function getS3Url(s3Key) {
  if (!process.env.S3_BUCKET_NAME) {
    throw new Error('Missing env: S3_BUCKET_NAME');
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: s3Key,
  });

  // 生成1小时有效的预签名URL
  const signedUrl = await getSignedUrl(client, command, { expiresIn: 3600 });
  return signedUrl;
}

const getSignedPreviewUrl = async (s3Key, expiresInSeconds = 300) => {
  const cmd = new GetObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    // 预览：inline（浏览器能打开 PDF/JPG 就直接预览）
    ResponseContentDisposition: 'inline',
  });
  return getSignedUrl(s3, cmd, { expiresIn: expiresInSeconds });
};

const getSignedDownloadUrl = async (s3Key, filename = 'Original_Contract.pdf', expiresInSeconds = 300) => {
  const safeName = filename.replace(/"/g, '');
  const cmd = new GetObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    // 下载：attachment（强制下载）
    ResponseContentDisposition: `attachment; filename="${safeName}"`,
  });
  return getSignedUrl(s3, cmd, { expiresIn: expiresInSeconds });
};

async function deleteObjectFromS3(s3Key) {
  if (!process.env.S3_BUCKET_NAME) throw new Error('Missing env: S3_BUCKET_NAME');
  if (!s3Key) return;

  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: s3Key,
    })
  );
}

module.exports = {
  getS3Client,
  buildS3Key,
  uploadBufferToS3,
  getS3Url,
  getSignedPreviewUrl,
  getSignedDownloadUrl,
  deleteObjectFromS3,
};
