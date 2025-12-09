// 1. 引入 supabase
const { supabase } = require('../config/supabase');

// 2. 控制器函数：GET /api/contract
const getAllContracts = async (req, res) => {
  try {
    // 从 Supabase 的 contracts 表取所有数据
    const { data, error } = await supabase
      .from('contracts')                // 表名叫 contracts
      .select('*')
      .order('signed_date', { ascending: false });

    if (error) {
      console.error('Supabase error fetching contracts:', error);
      return res.status(500).json({ message: 'Failed to fetch contracts' });
    }

    // 成功就把数据返回给前端
    return res.json(data);
  } catch (err) {
    console.error('Unexpected error fetching contracts:', err);
    return res.status(500).json({ message: 'Failed to fetch contracts' });
  }
};

// 3. 导出函数，给 routes 用
module.exports = {
  getAllContracts,
};
