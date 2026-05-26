# Video Structure Engine - 爆款结构迁移引擎

AIGC 短视频爆款结构迁移引擎。分析参考视频的结构模式（节奏、卖点、转场等），基于原始结构蓝图生成全新内容的视频脚本与时间线。

## 工作流程

```
上传参考视频 → AI 结构分析 → 结构审查编辑 → AI 内容迁移 → 视频合成输出
```

| 步骤 | 说明 |
|------|------|
| **1. 创建项目** | 每个项目独立存储素材、分析数据和输出文件 |
| **2. 视频分析** | 6 阶段流水线：元数据提取 → 音频/场景检测 → 语音转文字 → 节拍检测 → 关键帧视觉分析 → LLM 结构组装 |
| **3. 结构审查** | 可视化展示 hook、problem、transition、product-show、proof、cta 等结构段落，支持编辑 |
| **4. 内容迁移** | 输入新主题/产品，LLM 基于原始结构模板生成全新时间线，支持自然语言 AI 编辑 |
| **5. 视频合成** | 多轨道合成，支持转场特效、ASS 字幕、音频混音，输出 MP4/MOV |

## 技术栈

**后端:** Node.js + Express + TypeScript
**前端:** React 18 + Vite + Tailwind CSS + Zustand
**AI:** 火山引擎豆包 API（通过 OpenAI SDK 兼容调用）
**视频处理:** FFmpeg（fluent-ffmpeg）
**项目管理:** npm workspaces monorepo

## 快速开始

### 环境要求

- Node.js
- FFmpeg（通过 npm 包自动安装，也可通过环境变量指定路径）

### 安装

```bash
npm install
```

### 配置

在项目根目录创建 `.env` 文件：

```env
DOUBAO_API_KEY=your_api_key_here
# 以下为可选配置
PORT=3001
DOUBAO_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
DOUBAO_MODEL=doubao-seed-2.0-lite
```

> 未配置 `DOUBAO_API_KEY` 时，AI 功能将使用模拟数据。

### 开发

```bash
npm run dev          # 同时启动后端 (3001) 和前端 (5173)
npm run dev:backend  # 仅后端
npm run dev:frontend # 仅前端
```

### 构建与部署

```bash
npm run build        # shared → backend → frontend
npm run start -w backend   # 生产模式启动
```

## 项目结构

```
├── packages/shared/       # 共享类型定义与工具函数
├── backend/               # Express API 服务
│   ├── src/routes/        # RESTful 路由（项目、分析、AI、合成）
│   ├── src/services/
│   │   ├── ai/            # LLM 调用、提示词、视觉分析、结构解析
│   │   ├── media/         # FFmpeg 封装、场景检测、节拍检测、语音识别
│   │   └── composition/   # 视频合成、滤镜图编译、字幕、转场、混音
│   └── src/workers/       # 6 阶段分析流水线
├── frontend/              # React SPA
│   └── src/pages/         # 5 个核心页面
└── data/                  # 项目数据、上传文件、临时处理目录
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3001` | 后端服务端口 |
| `DOUBAO_API_KEY` | — | 豆包 API Key（AI 功能必需） |
| `DOUBAO_BASE_URL` | `https://ark.cn-beijing.volces.com/api/v3` | LLM API 地址 |
| `DOUBAO_MODEL` | `doubao-seed-2.0-lite` | LLM 模型名称 |
| `FFMPEG_PATH` | 自动检测 | ffmpeg 可执行文件路径 |
| `FFPROBE_PATH` | 自动检测 | ffprobe 可执行文件路径 |
| `CORS_ORIGIN` | `http://localhost:5173` | 跨域允许来源 |
