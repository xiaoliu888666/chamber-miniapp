// 通用工具函数
function formatDate(date, fmt = 'YYYY-MM-DD HH:mm') {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const map = {
    YYYY: d.getFullYear(),
    MM: String(d.getMonth() + 1).padStart(2, '0'),
    DD: String(d.getDate()).padStart(2, '0'),
    HH: String(d.getHours()).padStart(2, '0'),
    mm: String(d.getMinutes()).padStart(2, '0'),
    ss: String(d.getSeconds()).padStart(2, '0')
  };
  return fmt.replace(/YYYY|MM|DD|HH|mm|ss/g, key => map[key]);
}

function timeAgo(date) {
  const d = date instanceof Date ? date : new Date(date);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
  if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
  if (diff < 86400 * 30) return Math.floor(diff / 86400) + '天前';
  return formatDate(d, 'YYYY-MM-DD');
}

// 地域前缀表（用于企业名去地域前缀，长前缀在前，避免"上海浦东"被"上海"误匹配）
const REGION_PREFIXES = [
  '上海浦东新区', '上海浦东', '浦东新区',
  '松江区', '宝山区', '嘉定区', '闵行区', '青浦区', '杨浦区', '徐汇区', '黄浦区', '静安区',
  '苏州市', '无锡市', '常州市', '嘉兴市', '淮安市', '宁波市',
  '上海', '苏州', '昆山', '无锡', '宁波', '常州', '太仓', '嘉兴', '淮安', '北京', '天津', '重庆',
  '浙江', '江苏', '广东', '湖南', '湖北', '安徽', '福建', '山东', '四川', '河南', '河北', '陕西', '江西'
];

// 循环剥离企业名开头的地域前缀（处理"浙江嘉兴安邦"这种省市连用）
function stripRegion(name) {
  let s = String(name || '').trim();
  for (let i = 0; i < 3; i++) {
    let matched = false;
    for (const prefix of REGION_PREFIXES) {
      if (s.startsWith(prefix)) {
        s = s.slice(prefix.length).trim();
        matched = true;
        break;
      }
    }
    if (!matched) break;
  }
  return s;
}

// 生成头像/封面文字（两个字）
// type: 'enterprise' 会先去地域前缀再取前两字；其他直接取前两字
function avatarText(name, type) {
  let s = String(name || '').trim();
  if (type === 'enterprise') {
    s = stripRegion(s);
  }
  // 剥离后为空则退回原名
  if (!s) s = String(name || '').trim();
  return s.slice(0, 2);
}

// 取名字的首字（保留用于兼容）
function firstChar(name) {
  if (!name) return '企';
  return String(name).trim().charAt(0) || '企';
}

// 根据名字哈希生成稳定的配色（同一个名字永远同一个颜色）
// 返回一组商务风格的颜色（深色系，配白字）
const AVATAR_COLORS = [
  '#0f6e56', '#185fa5', '#7a4fb5', '#b0552f', '#2f6b3a',
  '#9a3b3b', '#1f6f8b', '#5b6b1f', '#8b4f6f', '#3b5b6b',
  '#a56a1f', '#4a6b8a', '#6b3b8a', '#2f8a6f', '#8a6f2f'
];

function stringHash(str) {
  let hash = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function avatarColor(name) {
  const idx = stringHash(name) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

// 生成占位头像数据（无 logo/cover 时用）
function placeholder(name, type) {
  const text = avatarText(name, type);
  const color = avatarColor(name);
  return { text, color, isPlaceholder: true };
}

function toast(title, icon = 'none') {
  wx.showToast({ title, icon, duration: 2000 });
}

function showLoading(title = '加载中') {
  wx.showLoading({ title, mask: true });
}

function hideLoading() {
  wx.hideLoading();
}

module.exports = {
  formatDate,
  timeAgo,
  firstChar,
  avatarText,
  stripRegion,
  stringHash,
  avatarColor,
  placeholder,
  toast,
  showLoading,
  hideLoading
};
