# Parallel Lives — 平行人生模拟器

输入你的人物画像，看看 10 条平行人生轨迹如何展开。

基于智谱 GLM-5V-Turbo（Coding Plan）生成，每条轨迹包含完整的评分、时间线叙事和人生反思。

## 快速开始

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env，填入智谱 API Key（coding plan 端点）

# 启动服务
npm start

# 访问 http://localhost:8501
```

## 架构

```
前端 (SPA) ──HTTP──▶ Express 后端
                         │
                    ┌────┼────────┬──────────┐
                    ▼    ▼        ▼          ▼
                 画像校验  分叉生成   约束检查   LLM 调用
                 profile  fork_    constraint llm_client
                          generator
                                         │
                                    GLM-5V-Turbo
                                  (coding plan)
```

### 核心模块

| 模块 | 文件 | 职责 |
|------|------|------|
| 服务端 | `server.js` | Express 路由、异步任务管理 |
| LLM 客户端 | `lib/llm_client.js` | API 调用、JSON 提取与修复、单次调用+降级策略 |
| 画像管理 | `lib/profile.js` | Schema 校验、3 个预设画像 |
| 分叉生成 | `lib/fork_generator.js` | 6 个关键分叉点 + 机遇事件的确定性算法 |
| 约束层 | `lib/constraint.js` | 时间线完整性 / 性格连贯性 / 多样性校验 |

### 生成流程

1. **输入** — 用户填写画像或选择预设（小镇青年 / 一线城市中产 / 跨界探索者）
2. **分叉** — 基于画像属性 + 轨迹索引，确定性算法为每条轨迹生成不同的选择组合（6 个关键节点）
3. **生成** — 单次 API 调用输出完整 JSON（label / 7 维评分 / 反思 / 5 段 timeline），截断时自动降级为两阶段并行
4. **约束** — 后处理校验，记录但不阻断
5. **展示** — 前端渲染雷达图、时间线卡片

### 预设画像

| 预设 | 特征 |
|------|------|
| 小镇青年 | 内向执着，学术强社交弱，韧性高风险低 |
| 一线城市中产子女 | 外向理想主义，资源丰富但期望压力大 |
| 跨界探索者 | 冒险独立，高风险偏好，放任型教养 |

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/generate` | 启动 10 条轨迹异步生成任务 |
| GET | `/api/status/:taskId` | 查询任务进度 |
| GET | `/api/result/:taskId` | 获取生成结果 |
| POST | `/api/generate-one` | 生成单条轨迹（调试用） |
| GET | `/api/presets` | 获取预设列表 |

## 技术栈

- **后端**: Node.js + Express 5
- **前端**: 原生 HTML/CSS/JS（粒子背景 + 雷达图）
- **LLM**: 智谱 GLM-5V-Turbo (Coding Plan)
- **测试**: Vitest + Supertest

## 测试

```bash
npm test           # 运行全部测试
npm run test:watch # 监听模式
```

25 个测试覆盖：画像校验、分叉生成多样性、约束检查、API 端点。

## License

ISC
