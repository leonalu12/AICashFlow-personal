const { uploadBufferToS3 } = require('./s3service');
// 引入 AWS SDK 和其他依赖
const {
  BedrockRuntimeClient,
  ConverseCommand
} = require('@aws-sdk/client-bedrock-runtime');

// const {
//   S3Client,
//   PutObjectCommand
// } = require('@aws-sdk/client-s3');

const path = require('path');
const fs = require('fs');
require('dotenv').config();

const schemaPrompt = require('./AIPromptContract');


// 初始化 AWS 客户端
const bedrockClient = new BedrockRuntimeClient({
  region: process.env.AWS_REGION
});

// const s3Client = new S3Client({
//   region: process.env.AWS_REGION
// });


// main function：AI 合同提取
async function extractContract(files, options = {}) {
  console.log('🟦 extract.service.js: extractContract() called.');

  // 1. MOCK 模式：不调用真实 AI，用静态 JSON 方便测试
  if (!process.env.BEDROCK_MODEL_ID || process.env.MOCK_EXTRACT === 'true') {
    console.log('MOCK mode enabled（return mock-output.json）');

    const mockPath = path.join(__dirname, './mock-output.json');

    if (!fs.existsSync(mockPath)) {
      throw new Error('❌ mock-output.json Does not exist. Please create first!');
    }
    const mockData = fs.readFileSync(mockPath, 'utf8');
    const extracted = JSON.parse(mockData);

    // 模拟 uploaded_files
    const uploaded_files = files.map(file => ({
      s3_key: `mock/contracts/${Date.now()}-${file.originalname}`,
      original_name: file.originalname
    }));

    return {
      uploaded_files,
      extracted
    };
  }


  // 2. 构造 Claude Vision content blocks
  const contentBlocks = [];
  const uploaded_files = [];

  for (const file of files) {
    const { buffer, mimetype, originalname } = file;

    // 上传文件到 S3
    // const key = `contracts/${Date.now()}-${originalname}`;

    // await s3Client.send(
    //   new PutObjectCommand({
    //     Bucket: process.env.S3_BUCKET_NAME,
    //     Key: key,
    //     Body: buffer,
    //     ContentType: mimetype
    //   })
    // );

    // console.log(`⬆ 已上传 S3: ${key}`);
    const { s3_key, original_name } = await uploadBufferToS3({
      buffer,
      mimetype,
      originalname,
      keyPrefix: 'contracts'
    });

    console.log(`⬆ 已上传 S3: ${s3_key}`); //你要存 DB 的就是s3_key

    uploaded_files.push({ s3_key, original_name });


    // 识别 pdf / 图片

    //1) PDF 文件名处理
    function sanitizeDocumentName(fileName) {
      const base = fileName.replace(/\.[^/.]+$/, '');
      let safe = base.replace(/[^A-Za-z0-9\s\-\(\)\[\]]+/g, ' ');
      safe = safe.replace(/\s+/g, ' ').trim();
      if (!safe) safe = 'contract';
      if (safe.length > 80) safe = safe.slice(0, 80);
      return safe;
    }

    //2) 构造 content blocks
    if (mimetype === 'application/pdf') {
      const safeName = sanitizeDocumentName(originalname);
      contentBlocks.push({
        document: {
          name: safeName,
          format: 'pdf',
          source: { bytes: buffer }
        }
      });
    } else if (mimetype.startsWith('image/')) {
      contentBlocks.push({
        image: {
          format: mimetype.includes('png') ? 'png' : 'jpeg',
          source: { bytes: buffer }
        }
      });
    }
  }

  // 加入 prompt
  contentBlocks.push({ text: schemaPrompt });

  console.log('Prepare to send Claude 的 contentBlocks：', contentBlocks.length);

  // 3. 调用 Claude Vision API
  const command = new ConverseCommand({
    modelId: process.env.BEDROCK_MODEL_ID,
    messages: [{ role: 'user', content: contentBlocks }],
    inferenceConfig: { temperature: 0, maxTokens: 2048 }
  });

  let response;
  try {
    response = await bedrockClient.send(command);
  } catch (err) {
    console.error('❌ Claude request failed:', err);
    throw new Error('Claude API called failed');
  }


  // 4. 清洗 JSON 输出
  let text = response.output?.message?.content?.[0]?.text || '';

  text = text.replace(/```json/gi, '').replace(/```/g, '').trim();

  console.log('Claude return：', text);

  try {
    const extracted = JSON.parse(text);
    return {
      uploaded_files,     // ✅ 包含 s3_key & original_name
      extracted           // ✅ Claude 的 JSON
    };
  } catch (err) {
    console.error('❌ JSON.parse failed:', err);
    throw new Error('AI returned content is not legal JSON');
  }
}

// 导出
module.exports = { extractContract };
