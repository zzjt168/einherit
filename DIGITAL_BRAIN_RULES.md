# DIGITAL_BRAIN_RULES

> 本文件由数字大脑仓 **[zzjt168/zreodanao](https://github.com/zzjt168/zreodanao)** 的模板同步而来（或手工粘贴）。  
> 源模板：`zreodanao/templates/DIGITAL_BRAIN_RULES.md`  
> 同步说明：`zreodanao/docs/brain-to-project-sync.md`  
> **不要**在本文件写入密钥、token、密码或身份证号。

## 给 Cursor / 本地 AI（本仓库会话优先读）

1. **先读本文件**，再读数字大脑人格镜像（若本机已配置路径）。  
2. 人格镜像：  
   - 本机：`$MY_DIGITAL_BRAIN_PATH/core/persona-mirror.md`  
   - GitHub：[`core/persona-mirror.md`](https://github.com/zzjt168/zreodanao/blob/main/core/persona-mirror.md)  
3. 需要检索记忆 / 项目背景时调用：`brain-query <关键词>`（脚本在数字大脑仓 `scripts/brain-query.sh`）。  
4. UI / 前端 / 界面改版时，再加载 Apple HIG 执行引擎（apple-design-skill 系统提示）：  
   - 本机：`$MY_DIGITAL_BRAIN_PATH/docs/prompts/apple-design-skill-system-prompt.md`  
   - GitHub：[`docs/prompts/apple-design-skill-system-prompt.md`](https://github.com/zzjt168/zreodanao/blob/main/docs/prompts/apple-design-skill-system-prompt.md)  
   - 规则归档：`$MY_DIGITAL_BRAIN_PATH/research/ui-ux/apple-hig-auto-rule.md`

## 硬约束（摘自数字大脑，业务仓必须遵守）

- 回答符合 persona-mirror 的决策规则、输出风格与避坑红线；不确定标「未证实」，勿编造履历。  
- 不要要求用户重复介绍已在数字大脑中的信息。  
- 禁止索要或提交密钥、支付信息、身份证号等敏感隐私。  
- 业务仓自己的 `DESIGN.md` / `.cursorrules` / 产品铁律仍然有效；本文件是**跨仓人格与 HIG 入口**，不替代项目设计规范。

## Mac Cursor 建议前置规则（需用户在本机粘贴；云端不代配）

把下面整段放进本仓库 Cursor Rules / 项目规则**最前**（与数字大脑系统提示前缀兼容）：

```text
打开本仓库时：先读仓库根目录 DIGITAL_BRAIN_RULES.md，再读 $MY_DIGITAL_BRAIN_PATH/core/persona-mirror.md（若该环境变量已配置）。
检索用 brain-query；做 UI 时再读 apple-design-skill 系统提示（见 DIGITAL_BRAIN_RULES.md 链接）。
遵守本仓 DESIGN.md / 产品铁律；不要编造履历；不要索要或提交密钥。
```

## 同步

- 手动：从 zreodanao 复制本模板覆盖本文件。  
- 脚本（本机路径存在时）：`bash $MY_DIGITAL_BRAIN_PATH/scripts/sync-digital-brain-rules.sh`  
- 索引：`$MY_DIGITAL_BRAIN_PATH/projects/external-repos-index.md`
