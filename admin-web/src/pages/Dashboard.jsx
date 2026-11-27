import React, { useEffect, useState } from 'react';
import { callAdmin } from '../api.js';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    callAdmin('stats')
      .then(setStats)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error-box">加载失败：{error}</div>;
  if (!stats) return <div className="loading">加载中...</div>;

  const cards = [
    { label: '入驻企业', value: stats.enterprises },
    { label: '会员用户', value: stats.users },
    { label: '资源', value: stats.resources },
    { label: '合作机会', value: stats.cooperations },
    { label: '活动', value: stats.activities },
    { label: '资讯', value: stats.news },
    { label: '已支付订单', value: stats.paidOrders },
    { label: '交易金额', value: `¥${(stats.paidAmount / 100).toFixed(2)}` }
  ];

  const pendingItems = [
    { label: '企业入驻待审', value: stats.pending.enterprise },
    { label: '资源待审', value: stats.pending.resource },
    { label: '合作待审', value: stats.pending.cooperation },
    { label: '活动待审', value: stats.pending.activity },
    { label: '资讯待审', value: stats.pending.news }
  ];

  return (
    <div>
      <h1 className="page-title">数据统计</h1>
      <div className="stat-grid">
        {cards.map((c) => (
          <div className="stat-card" key={c.label}>
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label}</div>
          </div>
        ))}
      </div>

      <h2 className="section-title">待审核事项</h2>
      <div className="pending-list">
        {pendingItems.map((p) => (
          <div className="pending-item" key={p.label}>
            <span>{p.label}</span>
            <span className="pending-count">{p.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
