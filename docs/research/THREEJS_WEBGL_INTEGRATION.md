# GlobeConomy · Three.js / WebGL 整合研究

> 调研日：2026-12-01（Asia/Shanghai）  
> 分支：`cursor/open-api-wave3-e21e`  
> 结论先行：**不必另起一套 WebGL 引擎**；产品已通过 `react-globe.gl → globe.gl → three-globe → three` 跑在 WebGL 上。整合重点是「受控地深入 Three.js 能力」，而不是替换地球库。

---

## 1. 现状栈（已在仓库内）

| 层 | 包 / 文件 | 版本（锁文件） | 职责 |
|----|-----------|----------------|------|
| React 封装 | `react-globe.gl` | 2.38.0 | `GlobeView` 组件入口 |
| 场景壳 | `globe.gl` | 2.46.2 | 相机、controls、renderer、图层 props |
| 地球数据层 | `three-globe` | 2.45.6 | polygons / points / rings / arcs |
| 渲染器 | `three` | 0.187.0 | WebGLRenderer + 场景图 |
| 产品入口 | `components/globe/GlobeView.tsx` | — | 色阶、心跳、星座弧、Live 点环 |

依赖关系：

```
Next.js (client) ──► react-globe.gl ──► globe.gl
                                           ├─ three-render-objects (WebGLRenderer)
                                           └─ three-globe (Mesh / GeoJSON)
                                                └─ three
```

当前已用能力（声明式 props，未直接 `import * as THREE`）：

- 贴图球：`globeImageUrl` / `bumpImageUrl`
- 国家 choropleth：`polygonsData` + altitude / color
- Live：`pointsData` / `ringsData`（地震、天气、ISS）
- 星座：`arcsData`
- 相机：`pointOfView`、`controls().autoRotate`

缺口（需求/竞品已写，代码未做）：

- WebGL 失败时的 2D/列表降级（`docs/REQUIREMENTS.md`、`docs/UX-INTERACTION.md`）
- 自定义材质 / 云层 / 真正的 `THREE.Object3D` 层
- `renderer` 能力探测与 powerPreference / pixelRatio 治理

---

## 2. Three.js 能「怎么整合进来」——四条路径

### Path A · 声明式图层（优先，低风险）

继续用 `react-globe.gl` 自带图层，把开放数据变成点/环/弧/六边形。

适合：IMF 增速热力、Fear&Greed 标注、首都 UV、贸易弧、商品脉冲。

**不引入新引擎**；与现有 `buildGlobeLiveLayers` 同模式扩展。

### Path B · Custom / Objects 层（推荐深化）

官方 API（类型已在 `react-globe.gl.d.ts`）：

| API | 用途 |
|-----|------|
| `customLayerData` + `customThreeObject` + `customThreeObjectUpdate` | 按数据造 `THREE.Mesh`，用 `getCoords(lat,lng,alt)` 贴地 |
| `objectsData` + `objectThreeObject` | 类似，面向「物体层」语义 |
| `globeMaterial` | 替换/增强地球球体贴图材质 |
| `onGlobeReady` | 挂载完成后安全拿 `scene()` / `renderer()` |

示例模式（产品内建议封装，勿散落在 JSX）：

```tsx
import * as THREE from "three";
import type { GlobeMethods } from "react-globe.gl";

customLayerData={markers}
customThreeObject={(d) =>
  new THREE.Mesh(
    new THREE.SphereGeometry(d.radius),
    new THREE.MeshLambertMaterial({ color: d.color, transparent: true }),
  )
}
customThreeObjectUpdate={(obj, d) => {
  Object.assign(obj.position, globeRef.current!.getCoords(d.lat, d.lng, d.alt));
}}
```

适合：ISS 实体模型、首都「光柱」、宏观冲击波、可点击 3D 标记。

### Path C · 直接改 Scene / Renderer（中风险，需纪律）

```ts
const globe = globeRef.current;
const scene = globe.scene();       // THREE.Scene
const renderer = globe.renderer(); // THREE.WebGLRenderer
const controls = globe.controls(); // OrbitControls
scene.add(cloudsMesh);             // 如官方 clouds 例
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
```

适合：云层球、大气散射后处理、共享灯光、性能钳制。

纪律：

1. 只在 `onGlobeReady` 之后操作。  
2. 卸载时 `scene.remove` + `geometry/material.dispose`。  
3. 不要另起第二个 `WebGLRenderer` 抢同一 canvas。  
4. React 状态更新仍应 ≤ ~1 Hz（现有 `useGlobeLiveData` 节流）；帧循环用 `requestAnimationFrame` 改 Three 对象，勿每帧 `setState`。

### Path D · 自研 Three 地球（不推荐近期）

重写 globe.gl 能带来最大控制，但与需求「经济工作台 ≠ 花哨 WebGL 演示站」冲突，且要重做交互、多边形拾取、i18n tooltip、Workers 包体。仅当 Path B/C 证明瓶颈时再评估 `react-three-fiber`。

---

## 3. 推荐整合架构（产品内）

```
components/globe/GlobeView.tsx          # 仍是唯一地球挂载点
lib/globe/three-bridge.ts               # scene/renderer 访问 + dispose 助手
lib/globe/layers/*.ts                   # 数据 → points/rings/customLayer
lib/globe/webgl-capability.ts           # WebGL1/2 探测 → 降级开关
components/globe/GlobeFallback2D.tsx    # 无 WebGL：榜单 + 简化地图
```

分层原则：

1. **数据层**（open APIs / deep.json）不依赖 Three。  
2. **投影层**（`buildGlobeLiveLayers` 等）只产出纯 JSON 图层描述。  
3. **渲染层** 才 `import three`；custom mesh 工厂集中在 `lib/globe/layers`。  
4. Explorer 继续 `dynamic(() => import GlobeView)`，避免 SSR 碰 WebGL。

---

## 4. 分期落地（与「每 4 小时一批」对齐）

| 批次 | 内容 | 风险 |
|------|------|------|
| **W0（研究）** | 本文档；确认栈与 API | **已完成** |
| **W1** | `webgl-capability` + `GlobeFallback2D`（`?nowebgl=1`） | **已完成（本批）** |
| **W2** | `onGlobeReady` DPR 钳制（≤1.5）；云层 mesh 仍待 | **DPR 已完成；云层下一批** |
| **W3** | `customLayer`：ISS 实体 / 首都光柱（接 living / ISS API） | 中 |
| **W4** | `globeMaterial` 夜景/日照（可接 sunrise API） | 中高 |
| **W5** | 可选：轻量后处理（bloom）开关键；默认关，避软件渲染卡顿 | 高 |

每批仍须：声明来源诚实、尊重 `prefers-reduced-motion`、不阻塞 `/api/*` 开放数据整合。

---

## 5. 性能与部署注意（Workers / vinext）

- Three + three-globe 已在客户端包内；**不要**在 Server Component / Route Handler 里 import `three`。  
- Cloudflare Workers 只托管静态/SSR；WebGL 仅浏览器执行。  
- 软件 WebGL（云测常见）极慢：必须 `setPixelRatio` 上限、减少 polygon transition、Live 层节流。  
- vinext/Workers 包体：custom mesh 几何复用（共享 `SphereGeometry`），避免每国一个 geometry。

---

## 6. 验收清单（整合成功的定义）

1. 有 WebGL：地球仍由 `react-globe.gl` 驱动；至少 1 个 Path B 或 C 的自定义 Three 物体上线。  
2. 无 WebGL / 强制降级：可搜索国家、看 KPI、进工作台（不白屏）。  
3. `import 'three'` 仅出现在 `components/globe/**` 与 `lib/globe/**`。  
4. 卸载无泄漏（Chrome Performance 中 GPU 内存不持续爬升）。  
5. 开放数据图层更新不导致每帧 React commit。

---

## 7. 决策摘要

| 问题 | 答案 |
|------|------|
| 要不要新装 Three？ | **已装** `three@0.187`；直接用 |
| 要不要换 R3F？ | **现阶段否** |
| 整合入口？ | `GlobeView` + Path B/C API |
| 与开放 API 关系？ | API → JSON 图层描述 → Three/globe props；勿在 fetch 里碰 WebGL |
| 下一步实现？ | W1 能力探测 + 降级，再 W2 bridge/云层 |

参考：

- https://vasturiano.github.io/react-globe.gl/  
- https://github.com/vasturiano/react-globe.gl/blob/master/example/custom-layer/index.html  
- 需求约束：`docs/REQUIREMENTS.md` §8、`docs/UX-INTERACTION.md` WebGL 降级条
