# 3D 装箱工具

一个基于 Web 的三维装箱优化工具，用于将产品高效装入集装箱、包装箱或托盘，实时 3D 可视化装箱过程，支持多容器自动分配和方案分享。

![image](./image/index.png)
## 功能概览

| 功能模块 | 说明 |
|---------|------|
| 产品管理 | 定义产品编码、尺寸（长×宽×高）、颜色、旋转约束，支持 JSON 批量导入/导出 |
| 容器管理 | 定义海运柜（20GP/40GP/40HQ）、普通包装箱、托盘等容器规格，内置常用模板 |
| 装箱计算 | 选择容器和产品，一键计算最优装箱方案，自动分配多个容器直到全部装完 |
| 3D 可视化 | 实时渲染装箱结果，支持旋转/缩放视角，逐步动画演示，悬停查看详情 |
| 方案保存 | 将装箱结果保存到本地，随时查看历史方案 |
| 分享链接 | 生成压缩链接，系统外用户无需安装任何软件即可通过浏览器查看完整 3D 方案 |

## 实现原理

### 装箱算法：EB-AFIT

核心算法移植自 [3DContainerPacking](https://github.com/davidmchapman/3DContainerPacking) 开源项目，原始论文来自美国空军技术学院 Erhan Baltacioglu（2001 年）。

**算法流程：**

1. **容器旋转试探** — 将容器在 6 种方向上旋转（长/宽/高互换），每种方向独立求解，取最优结果
2. **候选层生成** — 遍历所有产品的可用尺寸，生成候选层厚度列表，按与其它产品的尺寸差异评估排序
3. **逐层装箱** — 每层使用 ScrapPad 链表管理 XZ 平面的空隙：
   - 找到 Z 方向最小的空隙（`findSmallestZ`）
   - 在空隙中寻找最佳匹配产品（`findBox` + `analyzeBox`）
   - 优先选择完全适配层厚的产品（精确匹配 > 近似匹配）
   - 放置产品后更新空隙链表
4. **层中层优化** — 当某个产品超出当前层厚时，在超出的空间中启动子层装箱
5. **重力沉降** — 装箱完成后执行后处理，确保每个产品下方都有支撑面，消除悬空

**旋转约束处理：**

| 约束类型 | 说明 |
|---------|------|
| `all` | 6 种旋转方向均可（默认） |
| `horizontal-only` | 产品高度必须保持竖直，仅允许水平面内旋转 |
| `no-rotation` | 不允许旋转，长宽高必须与容器轴对齐 |

旋转约束是容器变体感知的：算法在不同容器方向下会正确映射产品的物理高度到对应的内部坐标轴。

**多容器自动分配：**

当单个容器装不完所有产品时，自动将剩余产品装入下一个同类型容器，循环直到全部装完或无法再装入更多产品。

### 技术架构

```
┌─────────────────────────────────────────────────┐
│                   浏览器端（纯前端）                │
├──────────┬──────────┬───────────┬───────────────┤
│ React 19 │ Ant Design│ Three.js  │ React Router  │
│ TypeScript│ 6.x      │ R3F/Drei  │ v7 (Hash)     │
├──────────┴──────────┴───────────┴───────────────┤
│              Web Worker (装箱计算)                 │
│         EB-AFIT 算法 + 重力沉降后处理              │
├─────────────────────────────────────────────────┤
│     localStorage (产品/容器/方案持久化)             │
│     lz-string (分享链接 URL 压缩)                  │
└─────────────────────────────────────────────────┘
```

- **前端框架**：React 19 + TypeScript，Vite 构建
- **UI 组件库**：Ant Design 6.x（中文本地化）
- **3D 渲染**：Three.js 通过 React Three Fiber (`@react-three/fiber`) 和辅助库 (`@react-three/drei`)
- **路由**：React Router v7，使用 HashRouter 确保分享链接兼容任意静态托管
- **状态管理**：React Context + useReducer
- **数据持久化**：浏览器 localStorage（无需后端服务器）
- **并发处理**：装箱算法在 Web Worker 中运行，不阻塞 UI
- **分享编码**：lz-string 压缩 JSON 至 URL 安全字符串

### 项目结构

```
src/
├── App.tsx                      # 根组件，路由配置
├── main.tsx                     # 入口文件
├── types/
│   └── index.ts                 # TypeScript 类型定义
├── components/
│   ├── PackingScene.tsx          # 3D 场景渲染（容器线框 + 产品方块）
│   ├── PlanViewer.tsx            # 多容器装箱结果查看器
│   ├── AnimationControls.tsx     # 动画播放控制
│   ├── PackingReport.tsx         # 装箱统计报表
│   ├── StepsList.tsx             # 装箱步骤列表
│   ├── ProductForm.tsx           # 产品编辑表单
│   └── ContainerForm.tsx         # 容器编辑表单
├── pages/
│   ├── ProductsPage.tsx          # 产品管理页
│   ├── ContainersPage.tsx        # 容器管理页
│   ├── PackingPage.tsx           # 装箱计算页
│   ├── PlansPage.tsx             # 历史方案页
│   └── SharePage.tsx             # 分享链接查看页
├── store/
│   ├── ProductContext.tsx         # 产品状态管理
│   ├── ContainerContext.tsx       # 容器状态管理
│   └── AppProvider.tsx           # 全局 Provider
├── utils/
│   ├── packingEngine.ts          # EB-AFIT 装箱算法核心
│   ├── planShare.ts              # 方案存储 + 分享链接编解码
│   ├── storage.ts                # localStorage 工具函数
│   ├── containerTemplates.ts     # 预置容器模板
│   └── usePackingWorker.ts       # Web Worker 通信 Hook
└── workers/
    └── packingWorker.ts          # 装箱计算 Web Worker 入口
```

### 坐标系

3D 场景使用 Three.js 标准右手坐标系：

| 轴 | 方向 | 对应容器尺寸 |
|----|------|-------------|
| X | 水平右方 | 内部长度 (innerLength) |
| Y | 竖直上方 | 内部高度 (innerHeight) |
| Z | 水平前方 | 内部宽度 (innerWidth) |

产品放置坐标 `(x, y, z)` 表示产品左下后角的位置（单位：mm）。

## 运行环境

### 系统要求

- **Node.js** >= 18.0
- **npm** >= 9.0（或 pnpm / yarn）
- 现代浏览器（Chrome 90+、Edge 90+、Firefox 90+、Safari 15+）

### 依赖清单

| 包名 | 版本 | 用途 |
|------|------|------|
| react | ^19.2 | UI 框架 |
| react-dom | ^19.2 | React DOM 渲染 |
| react-router-dom | ^7.13 | 前端路由 |
| antd | ^6.3 | UI 组件库 |
| three | ^0.183 | 3D 渲染引擎 |
| @react-three/fiber | ^9.5 | React Three.js 绑定 |
| @react-three/drei | ^10.7 | Three.js 辅助组件 |
| uuid | ^13.0 | 唯一 ID 生成 |
| lz-string | ^1.5 | 字符串压缩（分享链接） |
| typescript | ^6.0 | 类型系统 |
| vite | ^8.0 | 构建工具 |

## 运行步骤

### 1. 克隆/下载项目

```bash
git clone <repository-url>
cd 3DPackage
```

### 2. 安装依赖

```bash
npm install
```

### 3. 启动开发服务器

```bash
npm run dev
```

浏览器自动打开或手动访问 `http://localhost:5173`

### 4. 生产构建

```bash
npm run build
```

构建产物输出到 `dist/` 目录，可部署到任意静态文件服务器。

### 5. 预览生产构建

```bash
npm run preview
```

## 使用指南

### 第一步：添加产品

1. 进入「产品管理」页面
2. 点击「添加产品」，输入产品编码、名称、长/宽/高（mm）
3. 设置旋转规则：
   - **允许旋转**：产品可以任意方向放置（最优利用率）
   - **仅水平旋转**：产品高度保持竖直（适用于不可倒置的物品）
   - **不允许旋转**：产品方向固定
4. 支持 JSON 批量导入

### 第二步：添加容器

1. 进入「容器管理」页面
2. 可从预置模板快速添加（20GP/40GP/40HQ 海运柜、标准/欧标托盘）
3. 也可自定义容器名称、类型、内部尺寸

### 第三步：装箱计算

1. 进入「装箱计算」页面
2. 选择目标容器
3. 添加待装产品并设置数量
4. 点击「开始装箱」
5. 系统自动计算，如果一个容器装不完，会自动使用多个容器
6. 查看 3D 装箱结果，播放逐步动画
7. 切换容器选项卡查看不同容器的装箱详情

### 第四步：保存和分享

- **保存**：点击「保存方案」，输入方案名称
- **分享**：点击「分享链接」，链接自动复制到剪贴板，发送给任何人即可查看
- **导出**：在报表中导出 JSON 或 CSV 文件
- **历史**：在「历史方案」页面查看所有保存的方案

## 内置容器模板

| 名称 | 类型 | 内部尺寸 (mm) |
|------|------|--------------|
| 20GP 海运柜 | 海运柜 | 5898 × 2352 × 2393 |
| 40GP 海运柜 | 海运柜 | 12032 × 2352 × 2393 |
| 40HQ 海运柜 | 海运柜 | 12032 × 2352 × 2698 |
| 标准托盘 (1200×1000) | 托盘 | 1200 × 1000 × 1500 |
| 欧标托盘 (1200×800) | 托盘 | 1200 × 800 × 1500 |

## 部署说明

本项目为纯前端应用，构建后为静态文件，可部署到：

- **Nginx / Apache** — 将 `dist/` 目录作为网站根目录
- **GitHub Pages / Vercel / Netlify** — 直接部署 `dist/` 目录
- **Docker** — 使用 nginx 镜像挂载 `dist/` 目录

由于使用 HashRouter（`#/path` 格式），无需配置服务端 URL 重写，分享链接在任何静态托管环境下均可正常工作。

## 算法参考

- **EB-AFIT 原始论文**：Baltacioglu, E. (2001). *The Distributer's Three-Dimensional Pallet-Packing Problem*. Air Force Institute of Technology.
- **C# 开源实现**：[davidmchapman/3DContainerPacking](https://github.com/davidmchapman/3DContainerPacking)

## 许可证

MIT
