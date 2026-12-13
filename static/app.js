/* 电子继承 App · E-Inherit · 前端 */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const DEPT_NAME = {
  production: "生产部/个人产出类(工资 兼职 股票)",
  finance: "财务部/资金与负债类(银行卡 保险 贷款)",
  ip: "知识产权部/精神文化类(云盘 日记 游戏号)",
  admin: "行政部/实体钥匙类(手机平板 证件 恢复码)",
  board: "董事会/决策触发类(执行人 分配 报备)",
};
const DEPT_SHORT = {
  production: "生产部",
  finance: "财务部",
  ip: "知识产权部",
  admin: "行政部",
  board: "董事会",
};

const API_BASE = (document.querySelector("base")?.href || "/").replace(/\/?$/, "/");
async function api(path, opts = {}) {
  const url = path.startsWith("http") ? path : (API_BASE.replace(/\/$/, "") + (path.startsWith("/") ? path : "/" + path));
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => t.classList.remove("show"), 2600);
}

const SLIM = document.body.classList.contains("slim");
const TABS = ["home", "inventory", "disposal", "checkin", "more"];
const TAB_OF = { assets: "inventory", legacy: "disposal", export: "home", member: "home", handover: "home" };

function show(id) {
  $$(".panel").forEach((p) => p.classList.remove("active"));
  const panel = document.getElementById(id);
  if (panel) panel.classList.add("active");
  const tab = TAB_OF[id] || (SLIM && !TABS.includes(id) ? "more" : id);
  $$(".tabbar button").forEach((b) => {
    b.classList.toggle("active", b.dataset.go === tab);
  });
  if (SLIM) document.body.dataset.panel = id;
  window.scrollTo({ top: 0, behavior: "smooth" });
  const loaders = {
    home: refreshHome,
    inventory: refreshInventory,
    disposal: refreshDisposal,
    export: refreshExport,
    brain: refreshBrain,
    authvideo: refreshAuthVideo,
    checkin: refreshCheckin,
    legacy: refreshLegacy,
    assets: refreshAssets,
    med: refreshMed,
    member: refreshMember,
    travel: refreshTravel,
    company: refreshCompany,
    guard: refreshGuard,
    handover: refreshHandover,
    heirs: refreshHeirs,
    icu: refreshIcu,
    aftercare: refreshAftercare,
    executor: refreshExecutor,
    settings: refreshSettings,
    appAbout: refreshAppAbout,
    about: refreshAbout,
  };
  if (loaders[id]) loaders[id]();
}

function actionClass(action) {
  if (String(action).includes("销毁") && !String(action).includes("转赠")) return "action-destroy";
  if (String(action).includes("销售")) return "action-sale";
  if (String(action).includes("转赠")) return "action-gift";
  return "";
}

function fmtMoney(n) {
  return "¥" + Number(n || 0).toFixed(2);
}

function fmtTime(ts) {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleString("zh-CN", { hour12: false });
}

/** 今日报备文案：只读现有字段，不改外呼/断缴状态机；语气平稳、可一键打卡。 */
function checkinClarity(user) {
  const last = fmtTime(user.last_checkin_at);
  const next = fmtTime(user.checkin_due_at);
  if (user.checkin_overdue) {
    return {
      tone: "care",
      title: "报备稍有延迟，先打个卡就好",
      detail: `我们会先轻轻联系您本人，再联系备用联系人——不擅自下结论。最近报备：${last}`,
      cta: "我已安全 · 完成报备",
      highlightCta: true,
    };
  }
  if (user.checkin_in_grace) {
    return {
      tone: "soft",
      title: "报备点已过，仍在冷静期",
      detail: `还有约 ${user.grace_hours || 72} 小时冷静窗口。打个卡就回到日常节奏，无需紧张。下次节点：${next}`,
      cta: "我已安全 · 完成报备",
      highlightCta: true,
    };
  }
  return {
    tone: "ok",
    title: "今日报备状态正常",
    detail: `最近一次：${last} · 下次提醒：${next}`,
    cta: "再报一次",
    highlightCta: false,
  };
}

async function doQuickCheckin() {
  await api("/api/checkin", { method: "POST", body: "{}" });
  toast("报备完成，安心继续盘点");
  refreshHome();
  if ($("#checkin").classList.contains("active")) refreshCheckin();
}

function syncExportMeta(hand) {
  const n = hand.item_count != null ? hand.item_count : (hand.todos || []).length;
  const when = hand.generated_at_iso || "";
  const text = when
    ? `生成于 ${when} · ${n} 条交割待办，可保存单文件后离线打开。`
    : `${n} 条交割待办，可保存单文件后离线打开。`;
  ["exportMeta", "legacyExportMeta"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  });
  const exportUrl = API_BASE.replace(/\/$/, "") + "/export/handover.html";
  ["exportHandLink", "legacyExportLink", "invExportLink"].forEach((id) => {
    const a = document.getElementById(id);
    if (a) a.setAttribute("href", exportUrl);
  });
  bindOfflineExportButtons();
}

function buildHandoverOfflineHtml(data) {
  const todos = data.todos || [];
  const heirs = data.heirs || [];
  const heirLine =
    heirs
      .map((h) => `${h.name || ""}${h.relation || h.role ? `（${h.relation || h.role}）` : ""}`)
      .filter(Boolean)
      .join("、") || "尚未登记受益人";
  const rows = todos.length
    ? todos
        .map((t, i) => {
          const ops = (t.ops || []).join(" · ") || t.action || "—";
          return `<tr>
            <td>${i + 1}</td>
            <td>${esc(t.title)}</td>
            <td>${esc(ops)}</td>
            <td>${esc(t.beneficiary || "—")}</td>
            <td>${esc(DEPT_SHORT[t.dept] || DEPT_NAME[t.dept] || t.dept || "—")}</td>
            <td>${esc(t.notes || "")}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="6">暂无交割条目</td></tr>`;
  const when = data.generated_at_iso || new Date().toLocaleString("zh-CN", { hour12: false });
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>交割手册 · 电子继承</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;margin:0;padding:24px;color:#1a1a1a;line-height:1.55;background:#faf9f6}
.wrap{max-width:820px;margin:0 auto}
.tips{background:#eef4ef;border:1px solid #d5e4da;border-radius:12px;padding:12px 14px;margin-bottom:18px;font-size:13px;color:#2f4f3e}
.tips strong{display:block;margin-bottom:4px}
h1{font-size:22px;margin:0 0 8px}
.meta{color:#666;font-size:13px;margin-bottom:8px}
table{border-collapse:collapse;width:100%;font-size:13px;background:#fff}
th,td{border:1px solid #ccc;padding:8px;text-align:left;vertical-align:top}
th{background:#f5f5f5}
.disclaimer{margin-top:24px;font-size:12px;color:#888}
.footer-mark{margin-top:20px;padding-top:12px;border-top:1px dashed #ccc;font-size:12px;color:#666}
.toolbar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
.toolbar button{font:inherit;padding:8px 14px;border-radius:10px;border:1px solid #c5d0c8;background:#fff;cursor:pointer}
@media print{.toolbar,.tips{display:none!important} body{padding:0;background:#fff}}
</style></head><body><div class="wrap">
<div class="tips">
  <strong>保存 / 打印 / 转发</strong>
  本页为单文件离线手册：可用浏览器「另存为」保存；打印或导出 PDF；仅转发给指定执行人。默认只含线索与处置动作，不含明文密码。
</div>
<div class="toolbar">
  <button type="button" onclick="window.print()">打印 / 另存 PDF</button>
</div>
<h1>电子继承 · 交割手册</h1>
<div class="meta">品牌：${esc(data.brand || "E-Inherit 交割手册")} · 域名：einherit.cn</div>
<div class="meta">执行人：${esc(data.executor || "未指定")} · 生成：${esc(when)} · 条目 ${todos.length}</div>
<div class="meta">给谁：${esc(heirLine)}</div>
<table><thead><tr><th>#</th><th>事项</th><th>处置动作</th><th>接收人</th><th>部门</th><th>备注/线索</th></tr></thead>
<tbody>${rows}</tbody></table>
<p class="disclaimer">本手册仅供授权执行人参考，不构成法律遗嘱或公证文件。敏感口令请写在密码管理器；此处只保留「如何找到」的线索。</p>
<p class="footer-mark">电子继承 · 仅执行人持有 · 请勿转发群聊或公开渠道 · einherit.cn</p>
</div></body></html>`;
}

async function downloadHandoverOffline() {
  const data = await api("/api/handover");
  const html = buildHandoverOfflineHtml(data);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = (data.generated_at_iso || "").replace(/[^\d]/g, "").slice(0, 12) || "manual";
  a.href = url;
  a.download = `einherit-handover-${stamp}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast("已保存单文件手册（可离线打开）");
}

function bindOfflineExportButtons() {
  ["exportOfflineBtn", "legacyExportOfflineBtn", "handOfflineBtn", "invExportOfflineBtn"].forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn || btn.dataset.boundOffline) return;
    btn.dataset.boundOffline = "1";
    btn.onclick = () => downloadHandoverOffline().catch((e) => toast(e.message));
  });
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function recentRows(items, mapper, emptyText) {
  const rows = (items || []).slice(0, 5).map(mapper).join("");
  return rows || `<p class="muted group-empty">${emptyText}</p>`;
}

async function refreshHome() {
  try {
    const { user } = await api("/api/me");
    const [co, hand, assets, heirs] = await Promise.all([
      api("/api/company"),
      api("/api/handover"),
      api("/api/assets").catch(() => ({ items: [] })),
      api("/api/beneficiaries").catch(() => ({ items: [] })),
    ]);
    const pill = $("#memberPill");
    if (user.is_member) {
      pill.className = "pill member";
      pill.textContent = `会员至 ${user.member_until_iso}`;
    } else {
      pill.className = "pill guest";
      pill.textContent = "未开通会员";
    }
    const clarity = checkinClarity(user);
    const strip = $("#todayCheckin");
    strip.className = `today-checkin tone-${clarity.tone}`;
    $("#todayTitle").textContent = clarity.title;
    $("#todayDetail").textContent = clarity.detail;
    const btn = $("#todayCheckinBtn");
    btn.textContent = clarity.cta.includes("我已安全") ? "我已安全" : clarity.cta;
    if (SLIM) btn.className = clarity.highlightCta ? "btn block cta" : "btn block cta quiet";
    else btn.className = clarity.highlightCta ? "btn sm" : "btn ghost sm";
    btn.onclick = () => doQuickCheckin().catch((e) => toast(e.message));

    const pct = co.progress?.pct ?? 0;
    const filled = co.progress?.filled ?? 0;
    const progressPct = $("#progressPct");
    if (progressPct) progressPct.textContent = `${pct}%`;
    const bar = $("#progressBarFill");
    if (bar) bar.style.width = `${pct}%`;
    const assetN = (assets.items || []).length;
    const handN = hand.item_count != null ? hand.item_count : (hand.todos || []).length;
    const heirN = (heirs.items || []).length;
    $("#homeHint").textContent =
      `备忘 ${assetN} · 交割待办 ${handN} · 执行人 ${heirN} · 五部门 ${filled}/5`;
    syncExportMeta(hand);
    setText("tileInvSub", assetN ? `${assetN} 条备忘` : "记一条备忘线索");
    setText("tileDisSub", handN ? `${handN} 条待办` : "写一条交割待办");
    setText("tileExpSub", handN ? `${handN} 条 · 可离线打开` : "带走离线手册");
  } catch (e) {
    $("#homeHint").textContent = "服务未就绪：" + e.message;
    $("#todayTitle").textContent = "报备状态暂不可用";
    $("#todayDetail").textContent = e.message;
  }
}

async function refreshInventory() {
  const box = $("#inventorySummary");
  if (!box) return;
  try {
    const [assets, legacy, hand] = await Promise.all([
      api("/api/assets"),
      api("/api/legacy"),
      api("/api/handover"),
    ]);
    const aN = (assets.items || []).length;
    const lN = (legacy.items || []).length;
    box.innerHTML = SLIM ? "" : `备忘 ${aN} 条 · 交割待办 ${lN} 条。写好后可随时导出手册。`;
    setText("invCount", aN ? `共 ${aN} 条` : "");
    const rec = $("#invRecent");
    if (rec) {
      rec.innerHTML = recentRows(
        [...(assets.items || [])].reverse(),
        (it) =>
          `<div class="row-item"><div class="ri-main"><strong>${esc(it.platform)}</strong><span class="muted">${esc(
            it.account_hint || it.summary || "—"
          )}</span></div><span class="tag ${actionClass(it.dispose_note)}">${esc(
            String(it.dispose_note || "待定").split(" · ")[0]
          )}</span></div>`,
        "还没有备忘。从上面写第一条。"
      );
    }
    syncExportMeta(hand);
  } catch (e) {
    box.textContent = e.message;
  }
}

async function refreshDisposal() {
  try {
    const { items } = await api("/api/legacy");
    const n = (items || []).length;
    setText("disCount", n ? `共 ${n} 条` : "");
    const rec = $("#disRecent");
    if (rec) {
      rec.innerHTML = recentRows(
        [...(items || [])].reverse(),
        (it) =>
          `<div class="row-item"><div class="ri-main"><strong>${esc(it.title)}</strong><span class="muted">${esc(
            it.beneficiary ? "接收人：" + it.beneficiary : it.category || "—"
          )}</span></div><span class="tag ${actionClass(it.action)}">${esc(it.action)}</span></div>`,
        "还没有待办。从上面写第一条。"
      );
    }
  } catch (e) {
    const rec = $("#disRecent");
    if (rec) rec.innerHTML = `<p class="muted group-empty">${esc(e.message)}</p>`;
  }
}

async function refreshExport() {
  try {
    syncExportMeta(await api("/api/handover"));
  } catch (e) {
    setText("exportMeta", e.message);
  }
}

async function fillDemoData() {
  const assets = [
    { platform: "微信", account_hint: "尾号演示", summary: "日常通讯线索", dispose_note: "销毁", tag: "账号", dept: "admin" },
    { platform: "iPhone", account_hint: "本机", summary: "设备归属演示", dispose_note: "转赠", tag: "设备", dept: "admin" },
    { platform: "某云盘", account_hint: "工作备份", summary: "相册与文档线索", dispose_note: "变现", tag: "虚拟资产", dept: "ip" },
  ];
  const legacies = [
    {
      title: "演示平板",
      category: "电子设备",
      action: "销毁数据后转赠",
      beneficiary: "演示执行人",
      notes: "先清除照片与聊天，再交亲属保管",
      dept: "admin",
      factory_reset: true,
      clear_photos: true,
      clear_chats: true,
    },
    {
      title: "演示社交账号",
      category: "社交账号",
      action: "销毁",
      beneficiary: "演示执行人",
      notes: "交割待办：按平台流程注销，不公开告别",
      dept: "ip",
    },
  ];
  for (const a of assets) {
    await api("/api/assets", { method: "POST", body: JSON.stringify(a) });
  }
  for (const l of legacies) {
    await api("/api/legacy", { method: "POST", body: JSON.stringify(l) });
  }
  await api("/api/beneficiaries", {
    method: "POST",
    body: JSON.stringify({
      name: "演示执行人",
      role: "executor",
      relation: "家人",
      contact: "演示联系方式",
      note: "闲鱼验证演示用执行人",
      passphrase_hint: "生日后四位",
    }),
  });
  toast("演示数据已就绪：3 备忘 · 2 交割 · 1 执行人");
  refreshHome();
  if ($("#inventory")?.classList.contains("active")) refreshInventory();
  if ($("#disposal")?.classList.contains("active")) refreshDisposal();
}

async function refreshSettings() {
  const box = $("#settingsBox");
  if (!box) return;
  box.innerHTML = `
    <div class="card">
      <h3>闲鱼验证版</h3>
      <p class="muted">主路径：今日报备 · 盘点进度 · 写清单 · 导出手册。次要模块在首页「更多」。完整历史壳见 index-full.html。</p>
      <button class="btn block" type="button" id="settingsFillDemo">一键填充演示数据</button>
    </div>
    <div class="card calm-note">
      <button class="btn ghost" data-go="about" type="button">隐私说明</button>
      <button class="btn ghost" data-go="appAbout" type="button">关于与自检</button>
      <a class="btn ghost" href="index-full.html">打开完整历史壳</a>
    </div>`;
  const btn = $("#settingsFillDemo");
  if (btn) btn.onclick = () => fillDemoData().catch((e) => toast(e.message));
}

async function refreshAppAbout() {
  const btn = $("#aboutHealthBtn");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";
  btn.onclick = async () => {
    try {
      const h = await api("/api/health");
      $("#aboutAppVer").textContent = h.version || "—";
      $("#aboutSrvVer").textContent = h.server_version || "—";
      $("#aboutHealthResult").textContent = `就绪 · ${h.app || "电子继承"} · ${
        h.domain || "einherit.cn"
      } · ${h.server_version || ""}`;
      toast("服务就绪");
    } catch (e) {
      $("#aboutHealthResult").textContent = e.message;
      toast(e.message);
    }
  };
}

let _mindmapCache = null;

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function buildMindmapSvg(map, compact) {
  const W = 420;
  const H = compact ? 420 : 460;
  const cx = W / 2;
  const cy = compact ? 118 : 128;
  const R = compact ? 78 : 88;
  const lines = [];
  const nodes = [];

  const center = map.center || { label: "主人", go: "company" };
  for (const n of map.radial || []) {
    const [x, y] = polar(cx, cy, R, Number(n.angle) || 0);
    lines.push(
      `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#c9c2b6" stroke-width="1.6"/>`
    );
    nodes.push(
      `<g class="brain-node" data-go="${esc(n.go || "heirs")}" transform="translate(${x},${y})">
        <circle r="18" fill="#fffcf7" stroke="#5b7f6e" stroke-width="1.6"/>
        <text text-anchor="middle" dy="4" font-size="12" fill="#1c2430" font-family="Songti SC, serif">${esc(n.label)}</text>
      </g>`
    );
  }

  // spine down through 长子 to trunk
  const bridge = map.heir_bridge || { label: "长子", go: "heirs" };
  const trunkY = cy + R + 36;
  const barY = trunkY + 42;
  lines.push(
    `<line x1="${cx}" y1="${cy + 22}" x2="${cx}" y2="${barY}" stroke="#5b7f6e" stroke-width="2"/>`
  );
  nodes.push(
    `<g class="brain-node" data-go="${esc(bridge.go || "heirs")}" transform="translate(${cx},${trunkY})">
      <rect x="-28" y="-12" width="56" height="24" rx="8" fill="#e7efe9" stroke="#3f5e50" stroke-width="1.4"/>
      <text text-anchor="middle" dy="4" font-size="12" fill="#3f5e50" font-family="Songti SC, serif">${esc(bridge.label)}</text>
    </g>`
  );

  const trunk = map.trunk || [];
  const n = Math.max(trunk.length, 1);
  const left = 48;
  const right = W - 48;
  const span = right - left;
  lines.push(
    `<line x1="${left}" y1="${barY}" x2="${right}" y2="${barY}" stroke="#5b7f6e" stroke-width="2"/>`
  );

  trunk.forEach((item, i) => {
    const x = left + (span * (i + 0.5)) / n;
    const leafY = barY + 54;
    lines.push(
      `<line x1="${x}" y1="${barY}" x2="${x}" y2="${leafY - 18}" stroke="#c9c2b6" stroke-width="1.6"/>`
    );
    if (item.kind === "company" || (item.children && item.children.length)) {
      nodes.push(
        `<g class="brain-node" data-go="${esc(item.go || "company")}" transform="translate(${x},${leafY})">
          <circle r="22" fill="#f3ead8" stroke="#b08d57" stroke-width="1.6"/>
          <text text-anchor="middle" dy="4" font-size="11" fill="#7a5d2e" font-family="Songti SC, serif">${esc(item.label)}</text>
        </g>`
      );
      const kids = item.children || [];
      if (kids.length) {
        const subY = leafY + 52;
        const subW = Math.min(90, 36 * kids.length);
        lines.push(
          `<line x1="${x}" y1="${leafY + 22}" x2="${x}" y2="${subY - 18}" stroke="#c9c2b6" stroke-width="1.4"/>`,
          `<line x1="${x - subW / 2}" y1="${subY - 18}" x2="${x + subW / 2}" y2="${subY - 18}" stroke="#c9c2b6" stroke-width="1.4"/>`
        );
        kids.forEach((ch, j) => {
          const cx2 = x - subW / 2 + (subW * (j + 0.5)) / kids.length;
          lines.push(
            `<line x1="${cx2}" y1="${subY - 18}" x2="${cx2}" y2="${subY - 4}" stroke="#c9c2b6" stroke-width="1.4"/>`
          );
          nodes.push(
            `<g class="brain-node" data-go="${esc(ch.go || "company")}" transform="translate(${cx2},${subY + 8})">
              <rect x="-26" y="-11" width="52" height="22" rx="6" fill="#fffcf7" stroke="#5b7f6e" stroke-width="1.2"/>
              <text text-anchor="middle" dy="4" font-size="10" fill="#1c2430">${esc(ch.label)}</text>
            </g>`
          );
        });
      }
    } else if (item.kind === "slot") {
      nodes.push(
        `<g class="brain-node" data-go="${esc(item.go || "legacy")}" transform="translate(${x},${leafY})">
          <line x1="0" y1="-8" x2="0" y2="14" stroke="#c9c2b6" stroke-width="1.6" stroke-dasharray="3 3"/>
          <text text-anchor="middle" y="28" font-size="16" fill="#b0a89c">${esc(item.label || "…")}</text>
        </g>`
      );
    } else {
      nodes.push(
        `<g class="brain-node" data-go="${esc(item.go || "assets")}" transform="translate(${x},${leafY})">
          <rect x="-24" y="-12" width="48" height="24" rx="6" fill="#fffcf7" stroke="#5b7f6e" stroke-width="1.4"/>
          <text text-anchor="middle" dy="4" font-size="11" fill="#1c2430">${esc(item.label)}</text>
        </g>`
      );
    }
  });

  nodes.unshift(
    `<g class="brain-node" data-go="${esc(center.go || "company")}" transform="translate(${cx},${cy})">
      <circle r="26" fill="#5b7f6e" stroke="#3f5e50" stroke-width="2"/>
      <text text-anchor="middle" dy="5" font-size="14" fill="#fff" font-family="Songti SC, serif" font-weight="700">${esc(center.label || "主人")}</text>
    </g>`
  );

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img">
    ${lines.join("")}
    ${nodes.join("")}
  </svg>`;
}

async function renderBrainMap(sel, { compact = false } = {}) {
  const el = $(sel);
  if (!el) return;
  if (!_mindmapCache) {
    const { map } = await api("/api/mindmap");
    _mindmapCache = map;
  }
  el.innerHTML = buildMindmapSvg(_mindmapCache, compact);
}

async function refreshBrain() {
  const { map } = await api("/api/mindmap");
  _mindmapCache = map;
  if ($("#brainNote")) $("#brainNote").textContent = map.note || "";
  await renderBrainMap("#brainMapFull", { compact: false });

  const rows = [];
  rows.push({ key: "center", label: "中心（主人）", value: map.center?.label || "主人" });
  (map.radial || []).forEach((n, i) => {
    rows.push({ key: `radial.${i}`, label: `放射 ${i + 1}`, value: n.label || "" });
  });
  rows.push({ key: "heir_bridge", label: "下承（长子）", value: map.heir_bridge?.label || "长子" });
  (map.trunk || []).forEach((n, i) => {
    rows.push({ key: `trunk.${i}`, label: `资产树 ${i + 1}`, value: n.label || "" });
    (n.children || []).forEach((c, j) => {
      rows.push({ key: `trunk.${i}.child.${j}`, label: `└ 子节点`, value: c.label || "" });
    });
  });
  $("#brainEditList").innerHTML = rows
    .map(
      (r) => `<label class="field"><span class="row-label">${esc(r.label)}</span>
      <input data-brain-key="${esc(r.key)}" value="${esc(r.value)}"/></label>`
    )
    .join("");
}

function applyBrainEdits(map) {
  const next = JSON.parse(JSON.stringify(map));
  $$("[data-brain-key]").forEach((inp) => {
    const key = inp.dataset.brainKey;
    const val = inp.value.trim();
    if (key === "center") next.center.label = val || "主人";
    else if (key === "heir_bridge") next.heir_bridge.label = val || "长子";
    else if (key.startsWith("radial.")) {
      const i = Number(key.split(".")[1]);
      if (next.radial[i]) next.radial[i].label = val;
    } else if (key.includes(".child.")) {
      const m = key.match(/^trunk\.(\d+)\.child\.(\d+)$/);
      if (m && next.trunk[m[1]]?.children?.[m[2]]) next.trunk[m[1]].children[m[2]].label = val;
    } else if (key.startsWith("trunk.")) {
      const i = Number(key.split(".")[1]);
      if (next.trunk[i]) next.trunk[i].label = val;
    }
  });
  return next;
}

async function refreshCheckin() {
  const box = $("#checkinBox");
  box.innerHTML = "<div class='card muted'>加载中…</div>";
  const { user, calls } = await api("/api/checkin/status");
  const clarity = checkinClarity(user);
  const statusHtml = `<div class="status-card tone-${clarity.tone}"><strong>${clarity.title}</strong>${clarity.detail}</div>`;
  const contacts = user.backup_contacts || [];
  const contactHint =
    contacts.length === 0
      ? `<p class="muted">尚未填写备用联系人。报备升级时会先联系您本人，再按序联系备用。</p>`
      : "";
  const contactRows = contacts
    .map(
      (c, i) => `
      <div class="item bk-row" data-i="${i}">
        <label class="field">姓名<input class="bkName" value="${esc(c.name || "")}"/></label>
        <label class="field">关系<input class="bkRel" value="${esc(c.relation || "备用")}"/></label>
        <label class="field">电话<input class="bkPhone" value="${esc(c.phone || "")}"/></label>
      </div>`
    )
    .join("");

  box.innerHTML = SLIM
    ? `
    ${statusHtml}
    <button class="btn block cta" id="doCheckin">我已安全 · 完成报备</button>
    <p class="muted center">漏报先进入冷静期；之后才会先联系您本人，再按序联系备用联系人。</p>
    ${contactHint}
    <details class="fold">
      <summary>报备频率 · 冷静期 · 备用联系人</summary>
      <div class="fold-body">
        <label class="field">间隔（小时）<input type="number" id="intervalHours" value="${user.checkin_interval_hours}" min="1"/></label>
        <label class="field">冷静期（小时）<input type="number" id="graceHours" value="${user.grace_hours || 72}" min="0"/></label>
        <label class="field">交割执行人<input id="executorName" value="${user.executor_name || ""}" placeholder="董事会指定执行人"/></label>
        <button class="btn ghost block" id="saveInterval">保存</button>
        <div class="section-label">备用联系人</div>
        <div id="bkList">${contactRows || ""}</div>
        <div class="item">
          <label class="field">新增姓名<input id="bkNameNew" placeholder="姓名"/></label>
          <label class="field">关系<input id="bkRelNew" placeholder="如：配偶" value="备用"/></label>
          <label class="field">电话<input id="bkPhoneNew" placeholder="手机号"/></label>
        </div>
        <button class="btn ghost block" id="saveBackup">保存备用联系人</button>
      </div>
    </details>
    <details class="fold">
      <summary>外呼记录</summary>
      <div class="fold-body list">${
        (calls || []).length
          ? calls
              .map(
                (c) =>
                  `<div class="item"><span class="tag">${c.result}</span><strong>${c.target}</strong><div class="muted">${c.note}<br/>${fmtTime(c.created_at)}</div></div>`
              )
              .join("")
          : "<p class='muted'>暂无外呼记录</p>"
      }</div>
    </details>
    <details class="fold">
      <summary>演示操作（不影响真实通知）</summary>
      <div class="fold-body">
        <button class="btn ghost block" id="forceOverdue">演示：制造逾期</button>
        <button class="btn ghost block" id="escOk">演示：本人接通</button>
        <button class="btn ghost block" id="escFail">演示：本人未接通</button>
      </div>
    </details>`
    : `
    ${statusHtml}
    <div class="card">
      <h3>一键报备</h3>
      <p class="muted">确认「我还安全」。漏报先进入冷静期；冷静期过后才会联系您本人，再按序联系备用联系人。演示外呼不影响真实通知。</p>
      <div class="row">
        <button class="btn" id="doCheckin">我已安全 · 完成报备</button>
        <button class="btn ghost" id="forceOverdue">演示：制造逾期</button>
      </div>
      <div class="row" style="margin-top:8px">
        <button class="btn secondary" id="escOk">演示：本人接通</button>
        <button class="btn secondary" id="escFail">演示：本人未接通</button>
      </div>
    </div>
    <div class="card">
      <h3>报备频率 / 冷静期 / 执行人</h3>
      <label class="field">间隔（小时）<input type="number" id="intervalHours" value="${user.checkin_interval_hours}" min="1"/></label>
      <label class="field">冷静期（小时）<input type="number" id="graceHours" value="${user.grace_hours || 72}" min="0"/></label>
      <label class="field">交割执行人<input id="executorName" value="${user.executor_name || ""}" placeholder="董事会指定执行人"/></label>
      <button class="btn ghost" id="saveInterval">保存</button>
      <h3 style="margin-top:16px">备用联系人</h3>
      ${contactHint}
      <div id="bkList">${contactRows || ""}</div>
      <div class="item" style="margin-top:8px">
        <label class="field">新增姓名<input id="bkNameNew" placeholder="姓名"/></label>
        <label class="field">关系<input id="bkRelNew" placeholder="如：配偶" value="备用"/></label>
        <label class="field">电话<input id="bkPhoneNew" placeholder="手机号"/></label>
      </div>
      <button class="btn secondary" id="saveBackup" style="margin-top:8px">保存备用联系人</button>
    </div>
    <div class="card">
      <h3>外呼记录</h3>
      <div class="list">${
        (calls || []).length
          ? calls
              .map(
                (c) =>
                  `<div class="item"><span class="tag">${c.result}</span><strong>${c.target}</strong><div class="muted">${c.note}<br/>${fmtTime(c.created_at)}</div></div>`
              )
              .join("")
          : "<p class='muted'>暂无外呼记录</p>"
      }</div>
    </div>`;
  $("#doCheckin").onclick = async () => {
    try {
      await doQuickCheckin();
      refreshCheckin();
    } catch (e) {
      toast(e.message);
    }
  };
  $("#forceOverdue").onclick = async () => {
    await api("/api/checkin/force-overdue", {
      method: "POST",
      body: JSON.stringify({ hours_ago: 48 }),
    });
    toast("已模拟逾期（若仍在冷静期内，外呼不会升级）");
    refreshCheckin();
    refreshHome();
  };
  $("#escOk").onclick = async () => {
    const r = await api("/api/checkin/escalate", {
      method: "POST",
      body: JSON.stringify({ simulate_unreachable: false }),
    });
    toast(r.message);
    refreshCheckin();
  };
  $("#escFail").onclick = async () => {
    const r = await api("/api/checkin/escalate", {
      method: "POST",
      body: JSON.stringify({ simulate_unreachable: true }),
    });
    toast(r.message);
    refreshCheckin();
  };
  $("#saveInterval").onclick = async () => {
    await api("/api/me", {
      method: "POST",
      body: JSON.stringify({
        checkin_interval_hours: Number($("#intervalHours").value || 24),
        grace_hours: Number($("#graceHours").value || 72),
        executor_name: $("#executorName").value,
      }),
    });
    toast("已保存");
    refreshCheckin();
  };
  $("#saveBackup").onclick = async () => {
    try {
      const list = [];
      $$("#bkList .bk-row").forEach((row) => {
        const name = $(".bkName", row).value.trim();
        const phone = $(".bkPhone", row).value.trim();
        const relation = $(".bkRel", row).value.trim() || "备用";
        if (name || phone) list.push({ name, phone, relation });
      });
      const nName = $("#bkNameNew").value.trim();
      const nPhone = $("#bkPhoneNew").value.trim();
      const nRel = $("#bkRelNew").value.trim() || "备用";
      if (nName || nPhone) list.push({ name: nName, phone: nPhone, relation: nRel });
      if (!list.length) {
        toast("可以先留一位备用联系人姓名与电话");
        return;
      }
      await api("/api/me", {
        method: "POST",
        body: JSON.stringify({ backup_contacts: list }),
      });
      toast("备用联系人已保存");
      refreshCheckin();
    } catch (e) {
      toast(e.message);
    }
  };
}

async function refreshLegacy() {
  const { items } = await api("/api/legacy");
  $("#lgList").innerHTML =
    items
      .map((it) => {
        const flags = [
          it.factory_reset ? "出厂重置" : null,
          it.clear_photos ? "清照片" : null,
          it.clear_chats ? "清聊天" : null,
        ]
          .filter(Boolean)
          .map((x) => `<span class="tag">${x}</span>`)
          .join("");
        return `<div class="item">
      <span class="tag">${DEPT_SHORT[it.dept] || DEPT_NAME[it.dept] || it.dept || ""}</span>
      <span class="tag">${it.category}</span>
      <span class="tag ${actionClass(it.action)}">${it.action}</span>
      ${flags}
      <strong>${it.title}</strong>
      <div class="muted">${it.beneficiary ? "接收人：" + it.beneficiary + " · " : ""}${it.notes || ""}</div>
    </div>`;
      })
      .join("") || "<p class='muted'>暂无条目</p>";
}

async function refreshCompany() {
  const data = await api("/api/company");
  const box = $("#companyBox");
  const gaps = data.gaps || [];
  const gapHtml = gaps.length
    ? `<div class="ok" style="margin-top:10px">还差这几块：可先点一下慢慢补。</div>
       <div class="gap-chips">${gaps
         .map(
           (g) =>
             `<button type="button" class="gap-chip" data-gap="${esc(g.id)}">${esc(g.short)}</button>`
         )
         .join("")}
         <button type="button" class="gap-chip" data-go="legacy">去交割</button>
         <button type="button" class="gap-chip" data-go="assets">去备忘</button>
       </div>`
    : `<div class="ok" style="margin-top:10px">五部门都有内容了，随时可再补细。</div>`;
  box.innerHTML = `
    <div class="card">
      <h3>${data.slogan}</h3>
      <p class="muted">用个人公司化语言，慢慢盘点数字家底。</p>
      <div class="progress-bar"><i style="width:${data.progress.pct}%"></i></div>
      <div class="muted">进度 ${data.progress.filled}/5 部门已有内容（交割 ${data.depts.reduce((s,d)=>s+d.legacy_count,0)} · 备忘 ${data.depts.reduce((s,d)=>s+d.asset_count,0)}）</div>
      ${gapHtml}
    </div>
    ${data.depts
      .map(
        (d) => `
      <div class="card" id="dept-${d.id}">
        <h3>${d.name}</h3>
        <p class="muted">${d.blurb} · ${d.examples}</p>
        <div class="muted">交割 ${d.legacy_count} · 备忘 ${d.asset_count}</div>
        <label class="field">补一条盘点
          <input data-dept="${d.id}" class="coTitle" placeholder="标题，如：工资卡尾号"/>
        </label>
        <label class="field"><textarea data-dept="${d.id}" class="coBody" rows="2" placeholder="内容"></textarea></label>
        <button class="btn secondary coAdd" data-dept="${d.id}">写入${d.short || d.name}</button>
        <div class="list" style="margin-top:10px">${
          (d.notes || [])
            .map(
              (n) =>
                `<div class="item"><strong>${n.title}</strong><div class="muted">${n.body || ""}</div></div>`
            )
            .join("") || "<p class='muted'>尚无盘点草稿</p>"
        }</div>
      </div>`
      )
      .join("")}`;

  $$(".coAdd").forEach((btn) => {
    btn.onclick = async () => {
      const dept = btn.dataset.dept;
      const title = $(`.coTitle[data-dept="${dept}"]`).value;
      const body = $(`.coBody[data-dept="${dept}"]`).value;
      await api("/api/company/note", {
        method: "POST",
        body: JSON.stringify({ dept, title, body }),
      });
      toast("已写入部门盘点");
      refreshCompany();
      refreshHome();
    };
  });
  $$("[data-gap]").forEach((btn) => {
    btn.onclick = () => {
      const el = document.getElementById("dept-" + btn.dataset.gap);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  });
}

async function refreshGuard() {
  const data = await api("/api/self-guard");
  const checked = data.items.filter((it) => it.checked);
  const review = $("#guardReview");
  if (review) {
    review.innerHTML = `
      <div class="card">
        <h3>已选动作回顾</h3>
        <div class="progress-bar"><i style="width:${Math.round(((data.progress.done || 0) / 7) * 100)}%"></i></div>
        <div class="muted">${data.progress.done || 0}/7 · 危害序固定：色欲→暴食→贪婪→懒惰→暴怒→嫉妒→傲慢</div>
        <div class="list" style="margin-top:10px">${
          checked.length
            ? checked
                .map(
                  (it) =>
                    `<div class="item"><span class="sin-rank">${it.rank}</span><strong>${it.sin}</strong>
                    <div class="muted">${it.user_note || it.advice}</div></div>`
                )
                .join("")
            : "<p class='muted'>尚未勾选。按危害序逐项看一眼即可，不必一次做完。</p>"
        }</div>
      </div>`;
  }
  $("#guardList").innerHTML = data.items
    .map(
      (it) => `
    <div class="item">
      <div style="display:flex;align-items:center;gap:4px">
        <span class="sin-rank">${it.rank}</span>
        <strong style="margin:0">${it.sin} · ${it.en}</strong>
      </div>
      <div class="muted" style="margin-top:8px">危害：${it.harm}</div>
      <div class="muted">自保：${it.advice}</div>
      <label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px">
        <input type="checkbox" data-rank="${it.rank}" class="sinCheck" ${it.checked ? "checked" : ""}/>
        已纳入我的自保动作
      </label>
    </div>`
    )
    .join("");
  $$(".sinCheck").forEach((cb) => {
    cb.onchange = async () => {
      const item = data.items.find((x) => x.rank === Number(cb.dataset.rank));
      await api("/api/self-guard", {
        method: "POST",
        body: JSON.stringify({
          sin_rank: Number(cb.dataset.rank),
          checked: cb.checked,
          note: cb.checked ? (item?.advice || "") : "",
        }),
      });
      toast(cb.checked ? "已勾选自保" : "已取消");
      refreshGuard();
    };
  });
}

async function refreshHandover() {
  const data = await api("/api/handover");
  const snaps = await api("/api/snapshots").catch(() => ({ items: [] }));
  const exportUrl = API_BASE.replace(/\/$/, "") + "/export/handover.html";
  const prog = data.progress || { pct: 0, filled_types: 0, total_types: 4, by_action: [] };
  const byAction = (prog.by_action || [])
    .map(
      (b) =>
        `<div class="row-line"><span>${b.action}</span><span>${b.filled ? "已有安排" : "暂未填写"} · ${b.count} 条</span></div>`
    )
    .join("");
  $("#handoverBox").innerHTML = `
    <div class="card">
      <h3>${data.brand}</h3>
      <p class="muted">${data.note}</p>
      <div class="stat" style="margin-top:10px">
        <div class="box"><span class="muted">域名</span><b style="font-size:14px">${data.domain}</b></div>
        <div class="box"><span class="muted">执行人</span><b style="font-size:14px">${data.executor}</b></div>
      </div>
      <div style="margin-top:12px">
        <div class="muted">交割完成度（按处置类型）· ${prog.filled_types}/${prog.total_types}</div>
        <div class="progress-bar"><i style="width:${prog.pct || 0}%"></i></div>
        <div class="action-progress">${byAction}</div>
      </div>
      <p class="muted export-hint">单文件可离线打开与转发 · 浏览器「保存 / 打印」· 不含明文密码</p>
      <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">
        <a class="btn" href="${exportUrl}" target="_blank" rel="noopener">打开打印页</a>
        <button class="btn" id="handOfflineBtn" type="button">保存单文件</button>
        <button class="btn ghost" id="snapHand">保存版本快照</button>
        <button class="btn ghost" data-go="legacy" type="button">去补交割</button>
      </div>
    </div>
    <div class="list">${
      data.todos.length
        ? data.todos
            .map(
              (t, i) => `
        <div class="item">
          <span class="tag">待办 ${i + 1}</span>
          <span class="tag">${DEPT_SHORT[t.dept] || DEPT_NAME[t.dept] || t.dept || ""}</span>
          <strong>${t.title}</strong>
          <div class="muted">${(t.ops || []).join(" · ")}</div>
          <div class="muted">${t.notes || ""}</div>
        </div>`
            )
            .join("")
        : "<p class='muted'>尚无交割条目，请先在「电子继承」写入安排</p>"
    }</div>
    <div class="card">
      <h3>历史快照</h3>
      <div class="list">${
        (snaps.items || []).length
          ? snaps.items
              .map(
                (s) =>
                  `<div class="item"><strong>${s.label}</strong><div class="muted">${fmtTime(s.created_at)}</div></div>`
              )
              .join("")
          : "<p class='muted'>尚无快照</p>"
      }</div>
    </div>`;
  const btn = $("#snapHand");
  if (btn) {
    btn.onclick = async () => {
      await api("/api/handover/snapshot", { method: "POST", body: "{}" });
      toast("已保存快照");
      refreshHandover();
    };
  }
  bindOfflineExportButtons();
}

async function refreshAbout() {
  const box = $("#aboutPrivacyBox");
  if (box) {
    box.innerHTML = `
      <div class="card calm-note">
        <h3>信任优先 · 冷清晰</h3>
        <p class="muted">电子继承做旁路托管与交割备忘：帮助你盘点与安排。不制造焦虑，不靠恐吓推动开通。</p>
        <a class="btn ghost" href="privacy.html" target="_blank" rel="noopener">打开完整隐私说明</a>
      </div>
      <div class="card">
        <h3>默认只记线索</h3>
        <p class="muted">资产条目优先写「存在哪里 / 如何找到」，不明文堆放密码。密码请放在你信任的密码管理器里。</p>
      </div>
      <div class="card">
        <h3>报备授权</h3>
        <p class="muted">生存报备需你主动确认。若太久未回应，系统会先尝试联系你本人，再联系你指定的备用联系人，并留出冷静观察——不擅自下结论。</p>
      </div>
      <div class="card">
        <h3>数据存放</h3>
        <p class="muted">演示与验证期数据保存在本服务运行环境的本地库（当前部署机）；敏感备忘以线索为主。不会出售个人信息。</p>
      </div>
      <div class="card">
        <h3>可导出 · 可删除</h3>
        <p class="muted">交割手册可导出为单文件离线打开与转发；你可查阅、更正、导出或删除交割与备忘数据，也可关闭报备、撤回备用联系人授权。</p>
      </div>`;
  }
  const tl = $("#auditTimeline");
  if (tl) {
    try {
      const audit = await api("/api/audit").catch(() => ({ items: [] }));
      const items = audit.items || [];
      tl.innerHTML = items.length
        ? items
            .slice(0, 20)
            .map(
              (a) =>
                `<div class="item"><strong>${esc(a.action || a.kind || "记录")}</strong><div class="muted">${esc(
                  a.detail || a.note || ""
                )} · ${fmtTime(a.created_at || a.at)}</div></div>`
            )
            .join("")
        : "<p class='muted'>暂无操作记录</p>";
    } catch (e) {
      tl.innerHTML = `<p class='muted'>${esc(e.message)}</p>`;
    }
  }
}

async function refreshHeirs() {
  const [bene, emer, audit] = await Promise.all([
    api("/api/beneficiaries"),
    api("/api/emergency"),
    api("/api/audit"),
  ]);
  const sel = $("#emBene");
  if (sel) {
    sel.innerHTML =
      (bene.items || [])
        .map((b) => `<option value="${b.id}">${b.name}（${b.role}）</option>`)
        .join("") || `<option value="">请先添加受益人</option>`;
  }
  const statusLabel = {
    pending: "等待中",
    approved: "已批准",
    denied: "已拒绝",
    auto_granted: "到期自动放行",
  };
  $("#heirsBox").innerHTML = `
    <div class="card"><h3>受益人名单</h3>
      <div class="list">${
        (bene.items || []).length
          ? bene.items
              .map(
                (b) =>
                  `<div class="item"><span class="tag">${b.role}</span><strong>${b.name}</strong>
                  <div class="muted">${b.contact || ""} ${b.note || ""}</div></div>`
              )
              .join("")
          : "<p class='muted'>暂无受益人</p>"
      }</div>
    </div>
    <div class="card"><h3>紧急取用申请</h3>
      <div class="list">${
        (emer.items || []).length
          ? emer.items
              .map(
                (e) => `
        <div class="item">
          <span class="tag">${statusLabel[e.status] || e.status}</span>
          <strong>${e.beneficiary_name || "受益人#" + e.beneficiary_id}</strong>
          <div class="muted">${e.reason || ""} · 等待 ${e.wait_days} 天 · 截止 ${fmtTime(e.decide_by)}</div>
          ${
            e.status === "pending"
              ? `<div class="row" style="margin-top:8px;gap:8px">
                  <button class="btn secondary emDec" data-id="${e.id}" data-ok="1">批准</button>
                  <button class="btn ghost emDec" data-id="${e.id}" data-ok="0">拒绝</button>
                </div>`
              : ""
          }
        </div>`
              )
              .join("")
          : "<p class='muted'>暂无申请</p>"
      }</div>
    </div>
    <div class="card"><h3>审计日志</h3>
      <div class="list">${
        (audit.items || []).length
          ? audit.items
              .slice(0, 12)
              .map(
                (a) =>
                  `<div class="item"><span class="tag">${a.action}</span>
                  <div class="muted">${a.detail || ""} · ${fmtTime(a.created_at)}</div></div>`
              )
              .join("")
          : "<p class='muted'>暂无记录</p>"
      }</div>
    </div>`;
  $$(".emDec").forEach((btn) => {
    btn.onclick = async () => {
      await api("/api/emergency/decide", {
        method: "POST",
        body: JSON.stringify({ id: Number(btn.dataset.id), approve: btn.dataset.ok === "1" }),
      });
      toast(btn.dataset.ok === "1" ? "已批准" : "已拒绝");
      refreshHeirs();
    };
  });
}

async function refreshAssets() {
  const { items } = await api("/api/assets");
  $("#asList").innerHTML =
    items
      .map(
        (it) => `
    <div class="item">
      <span class="tag">${DEPT_SHORT[it.dept] || DEPT_NAME[it.dept] || ""}</span>
      <span class="tag">${it.visibility}</span>
      <strong>${it.platform}</strong>
      <div class="muted">${it.account_hint || ""} · ${it.summary || ""}</div>
      <div class="muted">处置指引：${
        it.dispose_note
          ? esc(it.dispose_note)
          : "尚未填写 — 选销毁 / 转赠 / 变现即可，慢慢来"
      }</div>
    </div>`
      )
      .join("") ||
    "<p class='muted'>暂无备忘。记一笔平台与处置指引就好，不必一次写完。</p>";
}

async function refreshMed(q = "", country = "") {
  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (country) qs.set("country", country);
  const [{ items }, intents] = await Promise.all([
    api("/api/hospitals?" + qs.toString()),
    api("/api/hospitals/intents").catch(() => ({ items: [] })),
  ]);
  const intentBox = $("#medIntents");
  if (intentBox) {
    intentBox.innerHTML =
      (intents.items || []).length
        ? intents.items
            .map(
              (it) => `
        <div class="item">
          <span class="tag">已登记</span>
          <strong>${esc(it.hospital_name || "未指定医院")}</strong>
          <div class="muted">${esc(it.hospital_country || "")} ${esc(it.hospital_city || "")}
            · ${esc(it.note || "")}<br/>${fmtTime(it.created_at)}</div>
        </div>`
            )
            .join("")
        : "<p class='muted'>还没有意向单。筛选医院后点「提交就医意向」即可。</p>";
  }
  $("#medList").innerHTML =
    items
      .map(
        (h) => `
    <div class="item">
      <span class="tag">${h.country}</span>
      ${h.intl ? '<span class="tag">国际患者</span>' : ""}
      <strong>${h.name}</strong>
      <div class="muted">${h.city} · ${h.dept}<br/>${h.tags || ""}</div>
      <div class="row"><button class="btn secondary" data-hid="${h.id}">提交就医意向</button></div>
    </div>`
      )
      .join("") || "<p class='muted'>无匹配医院</p>";

  $$("#medList [data-hid]").forEach((btn) => {
    btn.onclick = async () => {
      const note =
        ($("#medNote") && $("#medNote").value.trim()) || "希望顾问协助评估就医路径";
      await api("/api/hospitals/intent", {
        method: "POST",
        body: JSON.stringify({
          hospital_id: Number(btn.dataset.hid),
          note,
        }),
      });
      toast("意向已提交");
      refreshMed($("#medQ").value.trim(), $("#medCountry").value);
    };
  });
}

async function refreshMember() {
  const { user, ledger } = await api("/api/me");
  $("#memberBox").innerHTML = SLIM
    ? `
    <div class="card price-hero">
      <p class="price-eyebrow">闲鱼验证期 · 预售价（仅展示说明，未接支付）</p>
      <div class="price-steps">
        <div class="price-step on">
          <span class="ps-no">第 1 步</span>
          <b>¥49</b>
          <small>定金 · 先看演示</small>
        </div>
        <span class="price-arrow" aria-hidden="true">→</span>
        <div class="price-step">
          <span class="ps-no">第 2 步</span>
          <b>¥99</b>
          <small>买断 · 定金可抵</small>
        </div>
      </div>
      <p class="muted">不满意演示、觉得不适合，定金按约定原路退。</p>
      <ul class="price-list">
        <li><strong>包含</strong>：Web 版使用权说明 · 一次线上演示答疑 · 正式版同权升级（以成交约定为准）</li>
        <li><strong>不含</strong>：强制差旅预存 · 医旅中介大礼包 · 人工值守上门</li>
        <li><strong>交付物</strong>：数字家底清单 · 温和报备说明 · 可离线转发的交割手册</li>
      </ul>
      <button class="btn block cta" id="presaleExplain" type="button">了解预售（演示 · 未接支付）</button>
    </div>
    <details class="fold price-secondary">
      <summary>旗舰档（次要选项）· ¥365 / 年</summary>
      <div class="fold-body">
        <p class="muted">一天约一块钱的完整年费档，保留为可选旗舰，不再作为验证期主推。演示环境可本地标记开通，便于点通流程。</p>
        <div class="stat">
          <div class="box"><span class="muted">状态</span><b>${user.is_member ? "已开通（演示）" : "未开通"}</b></div>
          <div class="box"><span class="muted">有效期</span><b>${user.member_until_iso || "—"}</b></div>
        </div>
        <button class="btn ghost block" id="payMember" type="button">${user.is_member ? "演示续费旗舰档" : "演示开通旗舰档"}</button>
        <button class="btn ghost block" id="lapseMember" type="button">演示：断缴</button>
        <p class="muted"><strong>年费档 ¥68–¥128 / 年</strong>：规划中的订阅进阶（短信报备通知、多执行人、高级导出与云备份），验证期暂不开放购买。</p>
      </div>
    </details>
    <details class="fold">
      <summary>账单流水（演示）</summary>
      <div class="fold-body list">${
        ledger
          .map(
            (l) =>
              `<div class="item"><span class="tag">${l.kind}</span><strong>${l.note || l.kind}</strong><div class="muted">${fmtMoney(l.amount)} · ${fmtTime(l.created_at)}</div></div>`
          )
          .join("") || "<p class='muted'>暂无</p>"
      }</div>
    </details>`
    : `
    <div class="card price-hero">
      <p class="price-eyebrow">闲鱼验证期 · 预售价（仅展示说明，未接支付）</p>
      <h3>¥49 定金 · 可抵 ¥99 买断</h3>
      <p class="muted">先付定金看演示，合适再结清买断档。不满意演示、觉得不适合，定金按约定原路退。</p>
      <ul class="price-list">
        <li><strong>包含</strong>：当前可演示 Web 版使用权说明 · 一次线上演示答疑 · 正式版同权升级（以成交约定为准）</li>
        <li><strong>不包含</strong>：强制差旅预存 · 医旅中介大礼包 · 人工值守上门</li>
        <li><strong>交付物</strong>：数字家底清单 · 温和报备说明 · 可离线转发的交割手册</li>
      </ul>
      <button class="btn block" id="presaleExplain" type="button">了解预售（演示 · 未接支付）</button>
    </div>
    <div class="card price-secondary">
      <h3>旗舰档（次要选项）· ¥365 / 年</h3>
      <p class="muted">一天约一块钱的完整年费档，保留为可选旗舰，不再作为验证期主推。演示环境可本地标记开通，便于点通流程。</p>
      <div class="stat" style="margin-top:12px">
        <div class="box"><span class="muted">状态</span><b>${user.is_member ? "已开通（演示）" : "未开通"}</b></div>
        <div class="box"><span class="muted">有效期</span><b style="font-size:16px">${user.member_until_iso || "—"}</b></div>
      </div>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">
        <button class="btn ghost" id="payMember" type="button">${user.is_member ? "演示续费旗舰档" : "演示开通旗舰档"}</button>
        <button class="btn ghost" id="lapseMember" type="button">演示：断缴</button>
      </div>
    </div>
    <div class="card calm-note">
      <h3>年费档说明 · ¥68–¥128 / 年</h3>
      <p class="muted">规划中的订阅进阶：短信报备通知、多执行人、手册高级导出与云备份。验证期先只作说明，暂不开放购买。</p>
    </div>
    <div class="card">
      <h3>账单流水（演示）</h3>
      <div class="list">${
        ledger
          .map(
            (l) =>
              `<div class="item"><span class="tag">${l.kind}</span><strong>${l.note || l.kind}</strong><div class="muted">${fmtMoney(l.amount)} · ${fmtTime(l.created_at)}</div></div>`
          )
          .join("") || "<p class='muted'>暂无</p>"
      }</div>
    </div>`;
  const explain = $("#presaleExplain");
  if (explain) {
    explain.onclick = () =>
      toast("预售为展示说明：¥49 定金可抵 ¥99 买断；本页未接真实支付。");
  }
  $("#payMember").onclick = async () => {
    await api("/api/membership/pay", { method: "POST", body: "{}" });
    toast("旗舰档已标记开通（本地演示）");
    refreshMember();
    refreshHome();
  };
  $("#lapseMember").onclick = async () => {
    const r = await api("/api/membership/lapse", { method: "POST", body: "{}" });
    toast(r.message);
    refreshMember();
    refreshHome();
    // 退回状态只读；断缴退款状态机本身未改
  };
}

async function refreshTravel() {
  const { fund, ledger } = await api("/api/travel-fund");
  const threshold = fund.threshold != null ? fund.threshold : 2000;
  const lastRefund = fund.last_refund;
  const refundCard = lastRefund
    ? `<div class="ok">服务版只读参考：最近退回 ${fmtMoney(Math.abs(lastRefund.amount))} · ${fmtTime(lastRefund.created_at)}
        <div class="muted">${esc(lastRefund.note || "")}</div></div>`
    : `<p class="muted" style="margin-top:8px">若将来使用上门服务履约金，断缴后退回状态会在此只读展示（不改退款流程）。</p>`;
  $("#travelBox").innerHTML = `
    <div class="card">
      <h3>上门服务 · 说明</h3>
      <p class="muted">履约金只在你<strong>确实需要上门协助</strong>时再谈，不是开通软件的门槛，也不是闲鱼预售的必选项。</p>
      <ul class="price-list">
        <li>验证期主路径：清单 · 报备 · 交割手册导出——无需先预存。</li>
        <li>上门清数据 / 协助变现等服务：按次沟通范围与费用；服务版场景里履约金建议参考 ≥¥${threshold}。</li>
        <li>未消费余额在约定条件下可原路退回（服务版状态机保留，本页只改展示）。</li>
      </ul>
    </div>
    <div class="card calm-note">
      <h3>与预售的关系</h3>
      <p class="muted">预售不包含强制差旅预存，也不捆医旅大礼包。需要上门时再单独说明即可。</p>
      ${refundCard}
      <details class="travel-demo" style="margin-top:12px">
        <summary>服务版演示记账（非开通门槛）</summary>
        <p class="muted">以下仅为本地演示流水，不影响验证期开通。</p>
        <div class="stat" style="margin-top:8px">
          <div class="box"><span class="muted">演示余额</span><b>${fmtMoney(fund.balance)}</b></div>
          <div class="box"><span class="muted">服务参考</span><b>¥${threshold}</b></div>
        </div>
        <label class="field" style="margin-top:8px">演示金额
          <input type="number" id="travelAmt" value="2000" min="1" step="100"/>
        </label>
        <button class="btn ghost block" id="travelPay" type="button">演示入账</button>
        <div class="list" style="margin-top:10px">${
          ledger
            .filter((l) => String(l.kind).startsWith("travel") || l.kind === "membership")
            .map((l) => {
              const isRefund = l.kind === "travel_refund";
              return `<div class="item ${isRefund ? "ledger-refund" : ""}"><span class="tag">${
                isRefund ? "已原路退回" : l.kind
              }</span><strong>${esc(l.note)}</strong><div class="muted">${fmtMoney(l.amount)} · ${fmtTime(l.created_at)}</div></div>`;
            })
            .join("") || "<p class='muted'>暂无演示流水</p>"
        }</div>
      </details>
    </div>`;
  const pay = $("#travelPay");
  if (pay) {
    pay.onclick = async () => {
      const amount = Number($("#travelAmt").value || 0);
      try {
        await api("/api/travel-fund", {
          method: "POST",
          body: JSON.stringify({ amount, force: amount < 2000 }),
        });
        toast("演示入账成功（非开通门槛）");
        refreshTravel();
      } catch (e) {
        toast(e.message);
      }
    };
  }
}

document.addEventListener("click", (e) => {
  const toggle = e.target.closest(".hub-toggle");
  if (toggle) {
    e.preventDefault();
    const hub = toggle.closest(".hub");
    if (hub) {
      hub.classList.toggle("open");
      const open = hub.classList.contains("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      const chev = toggle.querySelector(".hub-chevron");
      if (chev) chev.textContent = open ? "▾" : "▸";
    }
    return;
  }
  const go = e.target.closest("[data-go]");
  if (go) {
    e.preventDefault();
    const target = go.dataset.go;
    if (target) show(target);
  }
});

$("#lgAdd").onclick = async () => {
  await api("/api/legacy", {
    method: "POST",
    body: JSON.stringify({
      title: $("#lgTitle").value,
      category: $("#lgCat").value,
      action: $("#lgAction").value,
      beneficiary: $("#lgBene").value,
      notes: $("#lgNotes").value,
      dept: $("#lgDept").value,
      factory_reset: $("#lgReset").checked,
      clear_photos: $("#lgPhotos").checked,
      clear_chats: $("#lgChats").checked,
    }),
  });
  $("#lgTitle").value = "";
  $("#lgNotes").value = "";
  toast("已写入交割手册");
  refreshLegacy();
};

$("#asAdd").onclick = async () => {
  try {
    const dispose = ($("#asDispose") && $("#asDispose").value) || "";
    const extra = ($("#asNote") && $("#asNote").value.trim()) || "";
    if (!dispose) {
      toast("请先选择处置指引：销毁、转赠或变现");
      return;
    }
    const dispose_note = extra ? `${dispose} · ${extra}` : dispose;
    await api("/api/assets", {
      method: "POST",
      body: JSON.stringify({
        platform: $("#asPlatform").value,
        account_hint: $("#asHint").value,
        summary: $("#asSummary").value,
        dispose_note,
        dept: $("#asDept").value,
      }),
    });
    toast("备忘已保存");
    $("#asPlatform").value = "";
    if ($("#asNote")) $("#asNote").value = "";
    if ($("#asDispose")) $("#asDispose").value = "";
    refreshAssets();
  } catch (e) {
    toast(e.message);
  }
};

$("#medSearch").onclick = () => refreshMed($("#medQ").value.trim(), $("#medCountry").value);

const SERVICE_LABEL = {
  delete_data: "删除电子数据",
  sell_asset: "变卖电子资产",
  field_visit: "上门执行",
  legal_consult: "法律顾问协办",
};

async function refreshIcu() {
  const data = await api("/api/icu-pack");
  const pack = data.pack || [];
  const ready = !!data.ready;
  const exportUrl = API_BASE.replace(/\/$/, "") + "/export/icu.html";
  $("#icuPreview").innerHTML = pack
    .map(
      (p) => `<div class="item">
      <strong>${p.title}</strong>
      <div class="muted">${p.category} · ${p.action}</div>
      <div class="muted">${p.notes || ""}</div>
    </div>`
    )
    .join("");
  const exportBox = $("#icuExport");
  if (exportBox) {
    exportBox.innerHTML = ready
      ? `<div class="ok">清册已写入。可打开冷静摘要带走打印。</div>
         <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
           <a class="btn" href="${exportUrl}" target="_blank" rel="noopener">打开 / 打印冷静摘要</a>
           <button class="btn ghost" data-go="handover" type="button">查看交割手册</button>
         </div>`
      : `<div class="muted">生成清册后，这里会出现「打开 / 打印冷静摘要」。</div>
         <div class="row" style="margin-top:8px">
           <a class="btn ghost" href="${exportUrl}" target="_blank" rel="noopener">预览摘要模板</a>
         </div>`;
  }
}

async function refreshAftercare() {
  const [{ items, playbook }, av] = await Promise.all([
    api("/api/aftercare"),
    api("/api/auth-video"),
  ]);
  const gate = playbook.auth_video_gate || {};
  const must = (gate.must_include || []).map((x) => `<li>${x}</li>`).join("");
  const latest = av.latest || {};
  const checks = [
    { key: "greeting", label: "问候", ok: !!(latest.has_greeting || (av.items || []).some((x) => x.has_greeting)) },
    { key: "authorize", label: "授权", ok: !!(latest.has_authorize || (av.items || []).some((x) => x.has_authorize)) },
    { key: "plan", label: "思路", ok: !!(latest.has_plan || (av.items || []).some((x) => x.has_plan)) },
  ];
  // Prefer ready flags from status when latest missing fields
  if (av.ready) {
    checks.forEach((c) => (c.ok = true));
  } else if (av.items && av.items[0]) {
    const top = av.items[0];
    checks[0].ok = !!top.has_greeting;
    checks[1].ok = !!top.has_authorize;
    checks[2].ok = !!top.has_plan;
  }
  const nextStep = av.ready
    ? "三勾已齐，可以提交协助工单。"
    : `下一步：补齐「${checks.filter((c) => !c.ok).map((c) => c.label).join("、") || "授权视频"}」后再提交。`;
  const gateBox = $("#acAuthGate");
  if (gateBox) {
    gateBox.innerHTML = `
      <h3>授权视频门槛</h3>
      <p class="muted">${nextStep}</p>
      <div class="auth-gate">
        ${checks
          .map(
            (c) =>
              `<div class="gate-cell ${c.ok ? "ok" : "miss"}"><b>${c.ok ? "✓" : "·"}</b>${c.label}</div>`
          )
          .join("")}
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn ghost" data-go="authvideo" type="button">${av.ready ? "查看授权视频" : "去上传授权视频"}</button>
      </div>`;
  }
  $("#aftercarePlaybook").innerHTML = `
    <h3>商业拆解（已钉进产品）</h3>
    <p class="muted">${playbook.story}</p>
    <div class="ok" style="margin-top:10px">
      <b>${gate.title || "授权说明视频"}</b>
      <div class="muted">${gate.from_frames || ""}</div>
      <ul class="muted" style="padding-left:1.1em;margin:0.4em 0">${must}</ul>
    </div>
    <ul class="muted" style="padding-left:1.1em;margin:0.6em 0 0">
      ${playbook.frames.map((f) => `<li><b>${f.t}</b> → ${f.map}</li>`).join("")}
    </ul>`;
  const addBtn = $("#acAdd");
  if (addBtn) {
    addBtn.disabled = !av.ready;
    addBtn.title = av.ready ? "" : "请先完成授权视频三勾";
  }
  $("#acList").innerHTML = items.length
    ? items
        .map(
          (it) => `<div class="item">
      <strong>${it.title}</strong>
      <div class="muted">${SERVICE_LABEL[it.service_type] || it.service_type}
        · ${it.city || "未填城市"}
        · 差旅预算 ${fmtMoney(it.travel_budget)}
        · ${it.coop_state}
        · ${it.status}</div>
      <div class="muted">${it.visit_pref || ""} ${it.notes || ""}</div>
    </div>`
        )
        .join("")
    : `<div class="empty">暂无协助工单</div>`;
}

async function refreshExecutor() {
  const { items } = await api("/api/executor-lead").catch(() => ({ items: [] }));
  const box = $("#exList");
  if (!box) return;
  box.innerHTML = (items || []).length
    ? items
        .map(
          (it) => `<div class="item">
      <span class="tag">已登记</span>
      <strong>${esc(it.name)}</strong>
      <div class="muted">${esc(it.city || "")} · ${esc(it.phone || "")}<br/>${esc(it.note || "")}
        · ${fmtTime(it.created_at)}</div>
    </div>`
        )
        .join("")
    : `<p class="muted">尚无加盟意向。提交后会在此显示「已登记」。</p>`;
}

async function refreshAuthVideo() {
  const st = await api("/api/auth-video");
  $("#authScript").innerHTML = (st.script || [])
    .map((s) => `<li><b>${s.title}</b><div class="muted">${s.hint}</div></li>`)
    .join("");
  $("#avStatus").textContent = st.ready
    ? "✅ 授权视频已通过门槛，可去提交协助工单"
    : st.gate || "请上传含三段内容的视频";
  $("#avList").innerHTML = (st.items || []).length
    ? st.items
        .map(
          (it) => `<div class="item">
      <span class="tag">${it.status}</span>
      <strong>${it.original_name || it.filename}</strong>
      <div class="muted">问候${it.has_greeting ? "✓" : "✗"} · 授权${it.has_authorize ? "✓" : "✗"} · 思路${it.has_plan ? "✓" : "✗"}
        · ${fmtTime(it.created_at)}</div>
      <div class="muted">${it.note || ""}</div>
    </div>`
        )
        .join("")
    : `<div class="empty">尚未上传授权视频</div>`;
}

$("#avUpload").onclick = async () => {
  try {
    const file = $("#avFile").files?.[0];
    if (!file) throw new Error("请先选择视频文件");
    if (!$("#avGreet").checked || !$("#avAuth").checked || !$("#avPlan").checked) {
      throw new Error("请勾选确认：问候、对我司授权、处置思路均已录进视频");
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("has_greeting", "1");
    fd.append("has_authorize", "1");
    fd.append("has_plan", "1");
    fd.append("note", $("#avNote").value || "");
    const url = API_BASE.replace(/\/$/, "") + "/api/auth-video";
    const res = await fetch(url, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    toast(data.message || "已上传");
    $("#avFile").value = "";
    refreshAuthVideo();
  } catch (e) {
    toast(e.message);
  }
};

$("#icuApply").onclick = async () => {
  try {
    const r = await api("/api/icu-pack", {
      method: "POST",
      body: JSON.stringify({ beneficiary: $("#icuBene").value }),
    });
    toast(r.message || "已写入");
    await refreshIcu();
  } catch (e) {
    toast(e.message);
  }
};

$("#acAdd").onclick = async () => {
  try {
    const av = await api("/api/auth-video");
    if (!av.ready) {
      toast("请先完成授权视频（问候 / 授权 / 思路）");
      show("authvideo");
      return;
    }
    await api("/api/aftercare", {
      method: "POST",
      body: JSON.stringify({
        service_type: $("#acType").value,
        title: $("#acTitle").value,
        city: $("#acCity").value,
        visit_pref: $("#acPref").value,
        travel_budget: Number($("#acTravel").value || 0),
        coop_state: $("#acCoop").value,
        notes: $("#acNotes").value,
      }),
    });
    toast("协助工单已提交");
    $("#acTitle").value = "";
    refreshAftercare();
  } catch (e) {
    toast(e.message);
  }
};

$("#exAdd").onclick = async () => {
  try {
    await api("/api/executor-lead", {
      method: "POST",
      body: JSON.stringify({
        name: $("#exName").value,
        city: $("#exCity").value,
        phone: $("#exPhone").value,
        note: $("#exNote").value,
      }),
    });
    toast("加盟意向已登记");
    $("#exName").value = "";
    $("#exPhone").value = "";
    $("#exNote").value = "";
    refreshExecutor();
  } catch (e) {
    toast(e.message);
  }
};

$("#bnAdd").onclick = async () => {
  try {
    await api("/api/beneficiaries", {
      method: "POST",
      body: JSON.stringify({
        name: $("#bnName").value,
        role: $("#bnRole").value,
        contact: $("#bnContact").value,
        note: $("#bnNote").value,
      }),
    });
    toast("受益人已保存");
    $("#bnName").value = "";
    refreshHeirs();
  } catch (e) {
    toast(e.message);
  }
};

$("#emReq").onclick = async () => {
  try {
    await api("/api/emergency/request", {
      method: "POST",
      body: JSON.stringify({
        beneficiary_id: Number($("#emBene").value || 0),
        wait_days: Number($("#emWait").value || 7),
        reason: $("#emReason").value,
      }),
    });
    toast("紧急取用已进入等待期");
    refreshHeirs();
  } catch (e) {
    toast(e.message);
  }
};

$("#brainSave").onclick = async () => {
  try {
    if (!_mindmapCache) {
      const { map } = await api("/api/mindmap");
      _mindmapCache = map;
    }
    const next = applyBrainEdits(_mindmapCache);
    const r = await api("/api/mindmap", {
      method: "POST",
      body: JSON.stringify({ map: next }),
    });
    _mindmapCache = r.map;
    toast("图谱已保存");
    refreshBrain();
  } catch (e) {
    toast(e.message);
  }
};

$("#brainReset").onclick = async () => {
  try {
    const r = await api("/api/mindmap", {
      method: "POST",
      body: JSON.stringify({ reset: true }),
    });
    _mindmapCache = r.map;
    toast("已恢复手绘默认结构");
    refreshBrain();
  } catch (e) {
    toast(e.message);
  }
};

const fillDemoBtn = $("#fillDemoBtn");
if (fillDemoBtn) {
  fillDemoBtn.onclick = () => fillDemoData().catch((e) => toast(e.message));
}
bindOfflineExportButtons();

function syncSeg(segId, val) {
  const seg = document.getElementById(segId);
  if (!seg) return;
  $$("button", seg).forEach((b) => {
    const on = b.dataset.val === val;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
}

[["invAsSeg", "invAsDispose"], ["invLgSeg", "invLgAction"]].forEach(([segId, inputId]) => {
  const seg = document.getElementById(segId);
  const input = document.getElementById(inputId);
  if (!seg || !input) return;
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-val]");
    if (!b) return;
    input.value = b.dataset.val;
    syncSeg(segId, b.dataset.val);
  });
  syncSeg(segId, input.value);
});

const invAsAdd = $("#invAsAdd");
if (invAsAdd) {
  invAsAdd.onclick = async () => {
    try {
      const dispose = ($("#invAsDispose") && $("#invAsDispose").value) || "";
      if (!dispose) {
        toast("请先选择处置意向");
        return;
      }
      await api("/api/assets", {
        method: "POST",
        body: JSON.stringify({
          platform: $("#invAsPlatform").value,
          account_hint: $("#invAsHint").value,
          summary: "清单入口录入",
          dispose_note: dispose,
          dept: "admin",
        }),
      });
      $("#invAsPlatform").value = "";
      $("#invAsHint").value = "";
      $("#invAsDispose").value = "";
      syncSeg("invAsSeg", "");
      toast("备忘已保存");
      refreshInventory();
    } catch (e) {
      toast(e.message);
    }
  };
}

const invLgAdd = $("#invLgAdd");
if (invLgAdd) {
  invLgAdd.onclick = async () => {
    try {
      await api("/api/legacy", {
        method: "POST",
        body: JSON.stringify({
          title: $("#invLgTitle").value,
          category: "其他",
          action: $("#invLgAction").value,
          beneficiary: $("#invLgBene").value,
          notes: $("#invLgNotes").value,
          dept: "admin",
        }),
      });
      $("#invLgTitle").value = "";
      $("#invLgBene").value = "";
      $("#invLgNotes").value = "";
      toast("交割待办已写入");
      refreshInventory();
      refreshDisposal();
    } catch (e) {
      toast(e.message);
    }
  };
}

async function refreshEnvFooter() {
  const badge = $("#envBadge");
  const foot = $("#envFooter");
  if (!badge) return;
  try {
    const h = await api("/api/health");
    const host = location.hostname || "local";
    const isLocal = host === "127.0.0.1" || host === "localhost";
    badge.textContent = isLocal
      ? `本地演示 · ${h.version || "0.5"} · ${h.domain || "einherit.cn"}`
      : `在线 · ${h.version || "0.5"} · ${h.domain || "einherit.cn"}`;
    if (foot) {
      foot.classList.toggle("env-dev", isLocal);
      foot.classList.toggle("env-prod", !isLocal);
    }
  } catch (e) {
    badge.textContent = "服务未就绪";
  }
}

/* 冻结说明：演示壳不再加载 round*.js；完整叠加见 index-full.html */
refreshHome();
refreshAppAbout();
refreshEnvFooter();
