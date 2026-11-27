import React, { useEffect, useState } from 'react';
import { callAdmin } from '../api.js';

export default function Users() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    callAdmin('userList', {})
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const roleMap = { member: '普通会员', enterprise_admin: '企业管理员', chamber_admin: '商会管理员' };

  const setRole = async (id, role) => {
    await callAdmin('setRole', { user_id: id, role });
    load();
  };

  return (
    <div>
      <h1 className="page-title">会员管理</h1>
      {loading ? (
        <div className="loading">加载中...</div>
      ) : (
        <div className="table">
          <div className="table-header">
            <span>昵称</span>
            <span>手机号</span>
            <span>角色</span>
            <span>状态</span>
            <span>操作</span>
          </div>
          {list.map((item) => (
            <div className="table-row" key={item._id}>
              <span className="title-cell">{item.nickname || '未设置'}</span>
              <span>{item.phone || '-'}</span>
              <span>{roleMap[item.role] || item.role}</span>
              <span className={`status ${item.status}`}>{item.status === 'active' ? '正常' : '已禁用'}</span>
              <span className="actions">
                <select value={item.role} onChange={(e) => setRole(item._id, e.target.value)}>
                  <option value="member">普通会员</option>
                  <option value="enterprise_admin">企业管理员</option>
                  <option value="chamber_admin">商会管理员</option>
                </select>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
