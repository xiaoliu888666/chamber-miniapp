import React, { useEffect, useState } from 'react';
import { callAdmin } from '../api.js';

export default function Enterprises() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    callAdmin('contentList', { type: 'enterprise' })
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const statusMap = { pending: '待审核', approved: '已通过', rejected: '已驳回' };

  return (
    <div>
      <h1 className="page-title">企业管理</h1>
      {loading ? (
        <div className="loading">加载中...</div>
      ) : (
        <div className="table">
          <div className="table-header">
            <span>企业名称</span>
            <span>行业</span>
            <span>地区</span>
            <span>状态</span>
            <span>入驻时间</span>
          </div>
          {list.map((item) => (
            <div className="table-row" key={item._id}>
              <span className="title-cell">{item.name}</span>
              <span>{item.industry || '-'}</span>
              <span>{item.region || '-'}</span>
              <span className={`status ${item.status}`}>{statusMap[item.status] || item.status}</span>
              <span>{new Date(item.created_at).toLocaleDateString('zh-CN')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
