import React, { useEffect, useState } from 'react';
import { callAdmin } from '../api.js';

const TYPES = [
  { key: 'enterprise', label: '企业入驻' },
  { key: 'resource', label: '资源' },
  { key: 'cooperation', label: '合作机会' },
  { key: 'activity', label: '活动' },
  { key: 'news', label: '资讯' }
];

export default function Audit() {
  const [type, setType] = useState('enterprise');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    callAdmin('pendingList', { type })
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(load, [type]);

  const doAudit = async (id, status) => {
    await callAdmin('audit', { type, id, status });
    load();
  };

  return (
    <div>
      <h1 className="page-title">审核中心</h1>
      <div className="tabs">
        {TYPES.map((t) => (
          <button key={t.key} className={type === t.key ? 'tab active' : 'tab'} onClick={() => setType(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading">加载中...</div>
      ) : list.length === 0 ? (
        <div className="empty">暂无待审核内容</div>
      ) : (
        <div className="table">
          <div className="table-header">
            <span>标题</span>
            <span>提交时间</span>
            <span>操作</span>
          </div>
          {list.map((item) => (
            <div className="table-row" key={item._id}>
              <span className="title-cell">{item.title || item.name}</span>
              <span>{new Date(item.created_at).toLocaleString('zh-CN')}</span>
              <span className="actions">
                <button className="btn primary" onClick={() => doAudit(item._id, 'approved')}>通过</button>
                <button className="btn danger" onClick={() => doAudit(item._id, 'rejected')}>驳回</button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
