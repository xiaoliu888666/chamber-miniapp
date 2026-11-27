import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Audit from './pages/Audit.jsx';
import Enterprises from './pages/Enterprises.jsx';
import Users from './pages/Users.jsx';
import ContentList from './pages/ContentList.jsx';
import { isLoggedIn, logout } from './api.js';

const MENU = [
  { path: '/dashboard', label: '数据统计' },
  { path: '/audit', label: '审核中心' },
  { path: '/enterprises', label: '企业管理' },
  { path: '/users', label: '会员管理' },
  { path: '/resources', label: '资源管理' },
  { path: '/cooperations', label: '合作管理' },
  { path: '/activities', label: '活动管理' },
  { path: '/news', label: '资讯管理' }
];

function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">商会管理后台</div>
        <nav>
          {MENU.map((m) => (
            <a
              key={m.path}
              className={location.pathname === m.path ? 'nav-item active' : 'nav-item'}
              onClick={() => navigate(m.path)}
            >
              {m.label}
            </a>
          ))}
        </nav>
        <button className="logout-btn" onClick={onLogout}>退出登录</button>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

function RequireAuth({ children }) {
  const [authed, setAuthed] = useState(null);
  useEffect(() => {
    isLoggedIn().then(setAuthed);
  }, []);

  if (authed === null) return <div className="loading">加载中...</div>;
  if (!authed) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/audit" element={<RequireAuth><Audit /></RequireAuth>} />
        <Route path="/enterprises" element={<RequireAuth><Enterprises /></RequireAuth>} />
        <Route path="/users" element={<RequireAuth><Users /></RequireAuth>} />
        <Route path="/resources" element={<RequireAuth><ContentList type="resource" /></RequireAuth>} />
        <Route path="/cooperations" element={<RequireAuth><ContentList type="cooperation" /></RequireAuth>} />
        <Route path="/activities" element={<RequireAuth><ContentList type="activity" /></RequireAuth>} />
        <Route path="/news" element={<RequireAuth><ContentList type="news" /></RequireAuth>} />
      </Routes>
    </HashRouter>
  );
}
