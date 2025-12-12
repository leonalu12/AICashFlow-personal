const { extractContract } = require('../services/extract.service');

exports.handleExtract = async (req, res) => {
  console.log("[extract.controller] /api/extract called");

  try {
    // 1) 校验文件是否存在
    if (!req.files || req.files.length === 0) {
      console.warn("No files received in request");
      return res.status(400).json({
        error: "No files uploaded. Please upload at least one PDF or image."
      });
    }

    console.log(`Received ${req.files.length} files`);
    req.files.forEach(f => console.log(` - ${f.originalname} (${f.mimetype})`));

    // 2) 调用 Service 层提取
    const result = await extractContract(req.files);

    console.log("AI extraction successful");

    // 3) 返回结果给前端（重点：不要修改 AI 输出）
    return res.status(200).json({
      status: "success",
      data: result
    });

  } catch (err) {
    console.error("Error in extract.controller:", err);

    return res.status(500).json({
      status: "error",
      message: "AI contract extraction failed",
      detail: err.message
    });
  }
};
