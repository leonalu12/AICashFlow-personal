const { uploadBufferToS3 } = require('./s3service');
const { geminiGenerateContent } = require('./ai/geminiText');

const path = require('path');
const fs = require('fs');
require('dotenv').config();

const buildContractPrompt = require('./AIPromptContract');

function normalizeModelJsonText(text) {
  let t = String(text || '');
  t = t.replace(/```json/gi, '').replace(/```/g, '');
  t = t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  return t.trim();
}

function tryParseJsonLenient(text) {
  const cleaned = normalizeModelJsonText(text);

  const tryParse = (candidate) => {
    if (!candidate) return null;
    let s = String(candidate).trim();
    s = s.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(s);
  };

  try {
    return tryParse(cleaned);
  } catch { }

  const firstObj = cleaned.indexOf('{');
  const lastObj = cleaned.lastIndexOf('}');
  if (firstObj !== -1 && lastObj !== -1 && lastObj > firstObj) {
    try {
      return tryParse(cleaned.slice(firstObj, lastObj + 1));
    } catch { }
  }

  const firstArr = cleaned.indexOf('[');
  const lastArr = cleaned.lastIndexOf(']');
  if (firstArr !== -1 && lastArr !== -1 && lastArr > firstArr) {
    try {
      return tryParse(cleaned.slice(firstArr, lastArr + 1));
    } catch { }
  }

  const preview = cleaned.length > 900 ? `${cleaned.slice(0, 900)}...` : cleaned;
  const err = new Error('AI returned content is not legal JSON');
  err.preview = preview;
  err.length = cleaned.length;
  throw err;
}

function normName(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function isSameCompany(a, b) {
  if (!a || !b) return false;
  return normName(a) === normName(b);
}

// 从PDF文本里直接找公司名（不依赖 Party A/B/Client 标签）
function extractCounterpartyByRegex(rawText, ourOrgName) {
  const our = normName(ourOrgName);
  if (!rawText) return null;

  const candidates = new Set();

  // 典型公司后缀（你可以继续加）
  const companyRegex = /\b([A-Z][A-Za-z0-9&.,'\- ]{2,80}?(?:Limited|Ltd\.?|LLC|INC\.?|Inc\.?|Company|Co\.?,?\s*Ltd\.?|Pty\.?\s*Ltd\.?|GmbH|S\.?A\.?|AG))\b/g;

  let m;
  while ((m = companyRegex.exec(rawText)) !== null) {
    const name = String(m[1] || '').trim();
    if (!name) continue;
    if (isSameCompany(name, ourOrgName)) continue;
    candidates.add(name);
  }

  // 兜底：如果没匹配到带后缀的公司名，尝试从“Company Name:”抓一段
  if (candidates.size === 0) {
    const labeled = rawText.match(/Company Name\s*:\s*([^\n\r]+)/gi) || [];
    for (const line of labeled) {
      const v = line.split(':').slice(1).join(':').trim();
      if (v && !isSameCompany(v, ourOrgName)) candidates.add(v);
    }
  }

  // 返回一个“最像公司名”的：最长的那个（通常更完整）
  const arr = Array.from(candidates);
  if (arr.length === 0) return null;
  arr.sort((a, b) => b.length - a.length);
  return arr[0];
}





// main function：AI 合同提取
async function extractContract(files, options = {}) {
  console.log('🟦 extract.service.js: extractContract() called.');

  const ourOrgName = options.orgName;          // controller 传入
  const schemaPrompt = buildContractPrompt(ourOrgName);

  // 1. MOCK 模式
  if (!process.env.GEMINI_API_KEY || process.env.MOCK_EXTRACT === 'true') {
    console.log('MOCK mode enabled（return mock-output.json）');

    const mockPath = path.join(__dirname, './mock-output.json');
    if (!fs.existsSync(mockPath)) {
      throw new Error('❌ mock-output.json Does not exist. Please create first!');
    }

    const extracted = JSON.parse(fs.readFileSync(mockPath, 'utf8'));

    const uploaded_files = files.map((file) => ({
      s3_key: `mock/contracts/${Date.now()}-${file.originalname}`,
      original_name: file.originalname,
    }));

    return { uploaded_files, extracted };
  }

  // 2. 构造 Gemini parts（PDF / 图片）
  const parts = [];
  const uploaded_files = [];

  for (const file of files) {
    const { buffer, mimetype, originalname } = file;

    const { s3_key, original_name } = await uploadBufferToS3({
      buffer,
      mimetype,
      originalname,
      keyPrefix: 'contracts',
    });

    console.log(`⬆ 已上传 S3: ${s3_key}`);
    uploaded_files.push({ s3_key, original_name });

    if (mimetype === 'application/pdf') {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: buffer.toString('base64'),
        },
      });
    } else if (mimetype.startsWith('image/')) {
      parts.push({
        inlineData: {
          mimeType: mimetype.includes('png') ? 'image/png' : 'image/jpeg',
          data: buffer.toString('base64'),
        },
      });
    }
  }

  // 加入 prompt（最后一个 part）
  parts.push({ text: schemaPrompt });

  console.log('Prepare to send Gemini parts:', parts.length);

  // 3. 调用 Gemini API
  let response;
  try {
    response = await geminiGenerateContent({
      model:
        process.env.GEMINI_VISION_MODEL ||
        process.env.GEMINI_TEXT_MODEL ||
        'gemini-1.5-flash',
      temperature: 0,
      maxTokens: 4096,
      contents: [{ role: 'user', parts }],
    });
  } catch (err) {
    console.error('❌ Gemini request failed:', err);
    throw new Error('Gemini API call failed');
  }

  // 4. 清洗 + parse JSON
  let text =
    response?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') ||
    '';

  text = normalizeModelJsonText(text);
  console.log('Gemini return:', text);

  // try {
  //   const extracted = tryParseJsonLenient(text);
  //   return { uploaded_files, extracted };
  // } catch (err) {
  //   console.error('❌ JSON.parse failed:', err);
  //   if (err?.preview) console.error('❌ Model output preview:', err.preview);

  //   throw new Error('AI returned content is not legal JSON');
  // }
  try {
    const extracted = tryParseJsonLenient(text);

    console.log(`[extract.service] ourOrgName = "${ourOrgName}"`);
    console.log(`[extract.service] AI extracted customer_name = "${extracted.customer_name}"`);
    console.log(`[extract.service] AI extracted organization_name = "${extracted.organization_name}"`);

    // ✅ 强硬：organization_name 永远用 DB 的
    if (ourOrgName) {
      extracted.organization_name = ourOrgName;
      console.log(`[extract.service] Forced organization_name = "${ourOrgName}"`);
    } else {
      console.warn('[extract.service] ⚠️ ourOrgName is null/undefined, cannot set organization_name');
    }

    // ✅ 强硬：customer_name 绝对不能等于我方
    if (ourOrgName && isSameCompany(extracted.customer_name, ourOrgName)) {
      console.log(`[extract.service] ⚠️ customer_name "${extracted.customer_name}" equals ourOrgName "${ourOrgName}", setting to null`);
      extracted.customer_name = null;
      const guessed = extractCounterpartyByRegex(text, ourOrgName);
      if (guessed) {
        extracted.customer_name = guessed;
        console.log(`[extract.service] ✅ Regex extracted customer_name = "${guessed}"`);
      } else {
        console.log(`[extract.service] ⚠️ Regex extraction failed, customer_name remains null`);
      }
    }

    // ✅ 更硬：如果还是没有 customer_name，用同一份 PDF 再问一次“只要对手方”
    if (!extracted.customer_name && ourOrgName) {
      try {
        const partyFixPrompt = `
Return ONLY valid JSON: {"customer_name": string|null}
Definition:
- OUR_ORG_NAME = "${String(ourOrgName)}"
- customer_name MUST be the OTHER contracting party name (NOT OUR_ORG_NAME).
- Ignore role labels (Client/Customer/Party A/B/Supplier/Service Provider). Just pick the other company name.
If cannot find, return null.
`.trim();

        const partyFixResp = await geminiGenerateContent({
          model: process.env.GEMINI_TEXT_MODEL || 'gemini-1.5-flash',
          temperature: 0,
          maxTokens: 512, // 增加 maxTokens 避免截断
          contents: [{ role: 'user', parts: [...parts, { text: partyFixPrompt }] }],
        });

        let partyFixText =
          partyFixResp?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') || '';
        partyFixText = normalizeModelJsonText(partyFixText);

        try {
          const partyFixJson = tryParseJsonLenient(partyFixText);
          if (partyFixJson?.customer_name && !isSameCompany(partyFixJson.customer_name, ourOrgName)) {
            extracted.customer_name = partyFixJson.customer_name;
            console.log(`✅ partyFix: extracted customer_name = "${extracted.customer_name}"`);
          }
        } catch (parseErr) {
          // 如果 JSON 解析失败，尝试从文本中直接提取 customer_name
          console.warn('⚠️ partyFix JSON parse failed, trying regex extraction...', parseErr?.preview?.substring(0, 200));
          
          // 尝试从文本中提取 customer_name（即使JSON不完整）
          const customerNameMatch = partyFixText.match(/"customer_name"\s*:\s*"([^"]+)"/);
          if (customerNameMatch && customerNameMatch[1]) {
            const extractedName = customerNameMatch[1].trim();
            if (extractedName && !isSameCompany(extractedName, ourOrgName)) {
              extracted.customer_name = extractedName;
              console.log(`✅ partyFix (regex fallback): extracted customer_name = "${extracted.customer_name}"`);
            }
          }
        }
      } catch (e) {
        console.error('❌ partyFix failed:', e);
        // partyFix 失败时，尝试用正则表达式从原始文本中提取
        if (!extracted.customer_name) {
          const guessed = extractCounterpartyByRegex(text, ourOrgName);
          if (guessed) {
            extracted.customer_name = guessed;
            console.log(`✅ partyFix (regex fallback): extracted customer_name = "${extracted.customer_name}"`);
          }
        }
      }
    }

    return { uploaded_files, extracted };


  } catch (err) {
    console.error('❌ JSON.parse failed:', err);
    if (err?.preview) console.error('❌ Model output preview:', err.preview);

    // ✅ 二次修复：让 Gemini 把坏 JSON 修成合法 JSON
    try {
      const fixPrompt = `
You will be given an INVALID JSON snippet that should follow this schema.
Fix it into a VALID JSON object that matches the schema.
Rules:
- Output ONLY the fixed JSON object.
- Do NOT add markdown.
- If a field is missing, set it to null.
INVALID JSON:
${text}
`.trim();

      const fixResp = await geminiGenerateContent({
        model: process.env.GEMINI_TEXT_MODEL || 'gemini-1.5-flash',
        temperature: 0,
        maxTokens: 2048,
        contents: [{ role: 'user', parts: [{ text: fixPrompt }] }],
      });

      let fixedText =
        fixResp?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') || '';

      fixedText = normalizeModelJsonText(fixedText);

      const extracted = tryParseJsonLenient(fixedText);

      if (ourOrgName) extracted.organization_name = ourOrgName;

      if (ourOrgName && isSameCompany(extracted.customer_name, ourOrgName)) {
        extracted.customer_name = null;
        const guessed = extractCounterpartyByRegex(fixedText, ourOrgName);
        if (guessed) extracted.customer_name = guessed;
      }

      return { uploaded_files, extracted };

    } catch (fixErr) {
      console.error('❌ JSON fix attempt failed:', fixErr);
    }

    throw new Error('AI returned content is not legal JSON');
  }
}

module.exports = { extractContract };
