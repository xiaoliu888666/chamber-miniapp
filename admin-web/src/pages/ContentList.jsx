import React, { useEffect, useState } from 'react';
import { callAdmin } from '../api.js';

const TYPE_LABELS = {
  resource: '资源',
  cooperation: '合作机会',
  activity: '活动',
  news: '资讯'
};

const STATUS_MAP = {
  pending: '待审核',
  approved: '已上架',
  rejected: '已驳回',
  offline: '已下架',
  closed: '已关闭',
  cancelled: '已取消'
};

export default function ContentList({ type }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    callAdmin('contentList', { type })
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(load, [type]);

  return (
    <div>
      <h1 className="page-title">{TYPE_LABELS[type]}管理</h1>
      {loading ? (
        <div className="loading">加载中...</div>
      ) : list.length === 0 ? (
        <div className="empty">暂无内容</div>
      ) : (
        <div className="table">
          <div className="table-header">
            <span>标题</span>
            <span>发布企业</span>
            <span>状态</span>
            <span>发布时间</span>
          </div>
          {list.map((item) => (
            <div className="table-row" key={item._id}>
              <span className="title-cell">{item.title}</span>
              <span>{item.enterprise_name || '-'}</span>
              <span className={`status ${item.status}`}>{STATUS_MAP[item.status] || item.status}</span>
              <span>{new Date(item.created_at).toLocaleDateString('zh-CN')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
