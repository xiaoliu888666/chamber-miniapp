// init 云函数：一次性导入种子数据（企业名录、资讯、公告）
// 用法：部署后在开发者工具中「云端测试」调用，或小程序里临时调用一次
// action: importEnterprises | importNews | importAnnouncements | importAll
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const enterprises = require('./enterprises.json');
const news = require('./news.json');
const announcements = require('./announcements.json');

exports.main = async (event) => {
  const { action } = event;
  const result = { imported: {}, skipped: {} };

  try {
    if (!action || action === 'importEnterprises' || action === 'importAll') {
      await importEnterprises(result);
    }
    if (action === 'importNews' || action === 'importAll') {
      await importNews(result);
    }
    if (action === 'importAnnouncements' || action === 'importAll') {
      await importAnnouncements(result);
    }
    return { code: 0, data: result };
  } catch (e) {
    return { code: 1, message: e.message };
  }
};

// 导入企业名录（status=approved，直接上架展示；admin_openid 留空，由商会管理员后续认领）
async function importEnterprises(result) {
  const existing = await db.collection('enterprises').limit(1000).get();
  const existNames = new Set(existing.data.map(e => e.name));
  let imported = 0, skipped = 0;

  for (const ent of enterprises) {
    if (existNames.has(ent.name)) { skipped++; continue; }
    await db.collection('enterprises').add({
      data: {
        name: ent.name,
        logo: '',
        intro: ent.main_business || '',
        main_business: ent.main_business || '',
        industry: ent.industry || '其他',
        region: ent.region || '',
        tags: [],
        contact: {
          name: ent.contact.name || '',
          phone: ent.contact.phone || '',
          wechat: ent.contact.wechat || '',
          address: ent.contact.address || ''
        },
        offer_resources: [],
        need_resources: [],
        admin_openid: '',
        member_openids: [],
        status: 'approved',
        view_count: 0,
        created_at: Date.now(),
        updated_at: Date.now(),
        source: '名录导入'
      }
    });
    imported++;
  }
  result.imported.enterprises = imported;
  result.skipped.enterprises = skipped;
}

// 导入资讯（公众号推文）
async function importNews(result) {
  if (!news.length) return;
  const existing = await db.collection('news').limit(1000).get();
  const existTitles = new Set(existing.data.map(n => n.title));
  let imported = 0, skipped = 0;

  for (const n of news) {
    if (existTitles.has(n.title)) { skipped++; continue; }
    await db.collection('news').add({
      data: {
        title: n.title,
        content: n.content || '',
        cover: n.cover || '',
        category: n.category || '商会新闻',
        publisher_openid: '',
        publisher_role: 'chamber_admin',
        status: 'approved',
        view_count: 0,
        fav_count: 0,
        created_at: n.created_at || Date.now(),
        source: '公众号导入'
      }
    });
    imported++;
  }
  result.imported.news = imported;
  result.skipped.news = skipped;
}

// 导入公告
async function importAnnouncements(result) {
  if (!announcements.length) return;
  let imported = 0;
  for (const a of announcements) {
    await db.collection('announcements').add({
      data: {
        title: a.title,
        content: a.content || '',
        is_top: !!a.is_top,
        publisher_openid: '',
        status: 'published',
        created_at: a.created_at || Date.now()
      }
    });
    imported++;
  }
  result.imported.announcements = imported;
}
