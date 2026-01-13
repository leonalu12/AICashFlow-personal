const { uploadBufferToS3 } = require('./s3service');
const { geminiGenerateContent } = require('./ai/geminiText');

// const {
//   S3Client,
//   PutObjectCommand
// } = require('@aws-sdk/client-s3');

const path = require('path');
const fs = require('fs');
require('dotenv').config();

const schemaPrompt = require('./AIPromptContract');

function normalizeModelJsonText(text) {
  let t = String(text || '');
  // remove markdown fences if any
  t = t.replace(/```json/gi, '').replace(/```/g, '');
  // normalize “smart quotes” that sometimes appear in model output
  t = t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  return t.trim();
}

function tryParseJsonLenient(text) {
  const cleaned = normalizeModelJsonText(text);

  const tryParse = (candidate) => {
    if (!candidate) return null;
    let s = String(candidate).trim();
    // remove trailing commas: { "a": 1, } or [1,2,]
    s = s.replace(/,\s*([}\]])/g, '$1');
    // remove leading junk before first {/[ and after last }/]
    return JSON.parse(s);
  };

  // 1) direct
  try {
    return tryParse(cleaned);
  } catch {}

  // 2) extract the outermost object/array
  const firstObj = cleaned.indexOf('{');
  const lastObj = cleaned.lastIndexOf('}');
  if (firstObj !== -1 && lastObj !== -1 && lastObj > firstObj) {
    const slice = cleaned.slice(firstObj, lastObj + 1);
    try {
      return tryParse(slice);
    } catch {}
  }

  const firstArr = cleaned.indexOf('[');
  const lastArr = cleaned.lastIndexOf(']');
  if (firstArr !== -1 && lastArr !== -1 && lastArr > firstArr) {
    const slice = cleaned.slice(firstArr, lastArr + 1);
    try {
      return tryParse(slice);
    } catch {}
  }

  // 3) give a better error for debugging
  const preview = cleaned.length > 900 ? `${cleaned.slice(0, 900)}...` : cleaned;
  const err = new Error('AI returned content is not legal JSON');
  err.preview = preview;
  err.length = cleaned.length;
  throw err;
}

// const s3Client = new S3Client({
//   region: process.env.AWS_REGION
// });


// main function：AI 合同提取
async function extractContract(files, options = {}) {
  console.log('🟦 extract.service.js: extractContract() called.');

  // 1. MOCK 模式：不调用真实 AI，用静态 JSON 方便测试
  if (!process.env.GEMINI_API_KEY || process.env.MOCK_EXTRACT === 'true') {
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


  // 2. 构造 Gemini 多模态 parts（支持 PDF / 图片）
  const parts = [];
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

    //2) 构造 parts
    if (mimetype === 'application/pdf') {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: buffer.toString('base64')
        }
      });
    } else if (mimetype.startsWith('image/')) {
      parts.push({
        inlineData: {
          mimeType: mimetype.includes('png') ? 'image/png' : 'image/jpeg',
          data: buffer.toString('base64')
        }
      });
    }
  }

  // 加入 prompt
  parts.push({ text: schemaPrompt });

  console.log('Prepare to send Gemini parts:', parts.length);

  // 3. 调用 Gemini API
  let response;
  try {
    response = await geminiGenerateContent({
      model: process.env.GEMINI_VISION_MODEL || process.env.GEMINI_TEXT_MODEL || 'gemini-1.5-flash',
      temperature: 0,
      maxTokens: 4096,
      contents: [{ role: 'user', parts }]
    });
  } catch (err) {
    console.error('❌ Gemini request failed:', err);
    throw new Error('Gemini API call failed');
  }

  // 4. 清洗 JSON 输出
  let text =
    response?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') || '';

  text = normalizeModelJsonText(text);

  console.log('Gemini return:', text);

  try {
    const extracted = tryParseJsonLenient(text);
    return {
      uploaded_files,     // ✅ 包含 s3_key & original_name
      extracted           // ✅ Gemini 的 JSON
    };
  } catch (err) {
    console.error('❌ JSON.parse failed:', err);
    if (err?.preview) console.error('❌ Model output preview:', err.preview);
    throw new Error('AI returned content is not legal JSON');
  }
}

// 导出
module.exports = { extractContract };
