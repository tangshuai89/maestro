// ─────────────────────────────────────────────────────────────
// AETHER — Figma **节点构建**插件（源码；code.js 是它的生成物）
//
// 干什么：把 `docs/figma-component-refs/spec.json` 采来的**真机规格**，
//        在 Figma 里重建出对应的 COMPONENT 节点（`02 · Components` 页）。
//
// 为什么需要它：仓库里有 24 个代码组件在设计稿上**没有节点**（specs/figma-diff 的乙层）。
//   回填时不能凭想象画 —— 画出来的稿子只是猜测，不会兑现成代码。
//   ⇒ 先用 Playwright 真跑一遍拿规格（scripts/figma-component-capture.mjs），
//     再由本插件把规格**照着建出来**。
//
// ⚠️ 与 `figma-write-plugin`（契约写入）的区别：
//   · 那个：改**已存在**节点的 description / 隐藏 TEXT 载体
//   · 这个：**新建**节点（createFrame / createRectangle / createText / createNodeFromSvg）
//   ⇒ 两个插件分开，避免把已验证的写入通道搅浑。
//
// 为什么是「本地开发插件」而不是 MCP 写工具：
//   · 官方：「Creating a development plugin is supported on any plan」
//   · 写入权限 = 你自己对文件的编辑权，不看席位、不吃 MCP 配额
//   ⇒ 不必等席位升级。
//
// ⚠️ 运行前提（与写入插件同一套实测踩过的坑）：
//   ① 必须用 **Figma 桌面 App**（浏览器版读不到本地 manifest.json）
//   ② 必须处于 **Design 模式**
//   ③ 目标文件必须 **editable**
//   ④ 改 TEXT 节点内容前必须 **loadFontAsync**
//
// 幂等：目标页上**已有同名 COMPONENT** ⇒ 跳过，不重复建、不覆盖。
//
// 关联：scripts/lib/figma-node-plan.mjs（计划生成）· scripts/figma-node-plan.mjs（生成器）
//       · scripts/figma-component-capture.mjs（规格采集）· specs/figma-diff/tasks.md I8
// ─────────────────────────────────────────────────────────────

// ⚠️ 下面这行由生成器替换（不要手改 code.js，要改 plugin.src.js）
const PLAN = {
  "generatedFrom": "docs/figma-component-refs/spec.json",
  "targetPage": "02 · Components",
  "components": [
    {
      "name": "Modal/Shortcut",
      "title": "快捷键速查",
      "reactPath": "packages/renderer/src/components/modals/ShortcutModal.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 576,
        "h": 481,
        "fill": {
          "r": 14,
          "g": 8,
          "b": 38,
          "a": 1
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 24,
          "y": 24,
          "w": 528,
          "h": 18,
          "text": "快捷键",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 3,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 24,
          "y": 48,
          "w": 528,
          "h": 20,
          "text": "App 内的快捷键，以及 App 不在前台也能用的全局热键",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "Inter"
            },
            {
              "start": 4,
              "end": 12,
              "family": "PingFang SC"
            },
            {
              "start": 12,
              "end": 17,
              "family": "Inter"
            },
            {
              "start": 17,
              "end": 29,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "mb-1.5 text-xs",
          "x": 24,
          "y": 84,
          "w": 528,
          "h": 16,
          "text": "播放",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 rounded",
          "x": 30,
          "y": 109,
          "w": 36,
          "h": 16,
          "text": "Space",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "JetBrains Mono",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "JetBrains Mono"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 84,
          "y": 106,
          "w": 468,
          "h": 20,
          "text": "播放 / 暂停",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            },
            {
              "start": 2,
              "end": 5,
              "family": "Inter"
            },
            {
              "start": 5,
              "end": 7,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "ml-1 text-xs",
          "x": 157,
          "y": 109,
          "w": 330,
          "h": 15,
          "text": "（仅极简模式；焦点在输入框里时不生效（空格要用来打字））",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 28,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "mb-1.5 text-xs",
          "x": 24,
          "y": 147,
          "w": 528,
          "h": 16,
          "text": "界面",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 rounded",
          "x": 30,
          "y": 172,
          "w": 22,
          "h": 16,
          "text": "⌘⇧M",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "JetBrains Mono",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 3,
              "family": "JetBrains Mono"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 70,
          "y": 169,
          "w": 482,
          "h": 20,
          "text": "迷你 / 完整界面切换",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            },
            {
              "start": 2,
              "end": 5,
              "family": "Inter"
            },
            {
              "start": 5,
              "end": 11,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 rounded",
          "x": 30,
          "y": 197,
          "w": 22,
          "h": 16,
          "text": "⌘⇧L",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "JetBrains Mono",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 3,
              "family": "JetBrains Mono"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 70,
          "y": 194,
          "w": 482,
          "h": 20,
          "text": "极简 / 完整界面切换",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            },
            {
              "start": 2,
              "end": 5,
              "family": "Inter"
            },
            {
              "start": 5,
              "end": 11,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 rounded",
          "x": 30,
          "y": 222,
          "w": 22,
          "h": 16,
          "text": "Esc",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "JetBrains Mono",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 3,
              "family": "JetBrains Mono"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 70,
          "y": 219,
          "w": 482,
          "h": 20,
          "text": "退出极简模式，回到完整界面",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 13,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "mb-1.5 text-xs",
          "x": 24,
          "y": 260,
          "w": 528,
          "h": 16,
          "text": "桌面",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 rounded",
          "x": 30,
          "y": 285,
          "w": 22,
          "h": 16,
          "text": "⌘⇧D",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "JetBrains Mono",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 3,
              "family": "JetBrains Mono"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 70,
          "y": 282,
          "w": 482,
          "h": 20,
          "text": "桌面歌词浮窗开关",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 8,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "mb-1.5 text-xs",
          "x": 24,
          "y": 323,
          "w": 528,
          "h": 16,
          "text": "全局热键",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-xs text-muted-foreground",
          "x": 24,
          "y": 345,
          "w": 528,
          "h": 16,
          "text": "当前环境没有全局热键（浏览器 dev 模式）",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 14,
              "family": "PingFang SC"
            },
            {
              "start": 14,
              "end": 19,
              "family": "Inter"
            },
            {
              "start": 19,
              "end": 22,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "mt-1.5 text-xs",
          "x": 24,
          "y": 367,
          "w": 528,
          "h": 16,
          "text": "全局热键在 App **不在前台**时也能用。",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            },
            {
              "start": 5,
              "end": 12,
              "family": "Inter"
            },
            {
              "start": 12,
              "end": 16,
              "family": "PingFang SC"
            },
            {
              "start": 16,
              "end": 18,
              "family": "Inter"
            },
            {
              "start": 18,
              "end": 23,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "mb-1.5 text-xs",
          "x": 24,
          "y": 403,
          "w": 528,
          "h": 16,
          "text": "媒体键",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 3,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-xs text-muted-foreground",
          "x": 24,
          "y": 425,
          "w": 528,
          "h": 32,
          "text": "耳机线控 / 键盘上的播放、上一首、下一首键，以及 macOS 锁屏控制，走系统媒体通道 （）—— 与上面的全局热键是**两条不同的路**。",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            },
            {
              "start": 4,
              "end": 7,
              "family": "Inter"
            },
            {
              "start": 7,
              "end": 25,
              "family": "PingFang SC"
            },
            {
              "start": 25,
              "end": 32,
              "family": "Inter"
            },
            {
              "start": 32,
              "end": 44,
              "family": "PingFang SC"
            },
            {
              "start": 44,
              "end": 45,
              "family": "Inter"
            },
            {
              "start": 45,
              "end": 47,
              "family": "PingFang SC"
            },
            {
              "start": 47,
              "end": 50,
              "family": "Inter"
            },
            {
              "start": 50,
              "end": 59,
              "family": "PingFang SC"
            },
            {
              "start": 59,
              "end": 61,
              "family": "Inter"
            },
            {
              "start": 61,
              "end": 67,
              "family": "PingFang SC"
            },
            {
              "start": 67,
              "end": 69,
              "family": "Inter"
            },
            {
              "start": 69,
              "end": 70,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "code",
          "x": 36,
          "y": 442,
          "w": 158,
          "h": 14,
          "text": "navigator.mediaSession",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "monospace",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 22,
              "family": "monospace"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 544,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 559,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/ShortcutModal.tsx\n  props: { open: boolean, onClose: function }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "shortcut-modal",
        "viewport": null,
        "note": "**静态内容**，无数据依赖 ⇒ 规格最可信，可直接当基准。"
      }
    },
    {
      "name": "Modal/RecentlyPlayed",
      "title": "最近播放",
      "reactPath": "packages/renderer/src/components/modals/RecentlyPlayedModal.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 672,
        "h": 236,
        "fill": {
          "r": 14,
          "g": 8,
          "b": 38,
          "a": 1
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 24,
          "y": 24,
          "w": 624,
          "h": 18,
          "text": "最近播放",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 24,
          "y": 48,
          "w": 624,
          "h": 20,
          "text": "2 首 · 最多保留 200 首",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 3,
              "family": "PingFang SC"
            },
            {
              "start": 3,
              "end": 6,
              "family": "Inter"
            },
            {
              "start": 6,
              "end": 10,
              "family": "PingFang SC"
            },
            {
              "start": 10,
              "end": 15,
              "family": "Inter"
            },
            {
              "start": 15,
              "end": 16,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-xs text-muted-foreground",
          "x": 600,
          "y": 84,
          "w": 48,
          "h": 16,
          "text": "清空历史",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "w-full truncate",
          "x": 32,
          "y": 122,
          "w": 520,
          "h": 19,
          "text": "示例曲目",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "w-full truncate",
          "x": 32,
          "y": 141,
          "w": 520,
          "h": 16,
          "text": "示例歌手",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 text-xs",
          "x": 560,
          "y": 132,
          "w": 47,
          "h": 16,
          "text": "2 小时前",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 5,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 text-xs",
          "x": 615,
          "y": 132,
          "w": 25,
          "h": 16,
          "text": "3:35",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "Inter"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "w-full truncate",
          "x": 32,
          "y": 171,
          "w": 520,
          "h": 19,
          "text": "另一首示例",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "w-full truncate",
          "x": 32,
          "y": 190,
          "w": 520,
          "h": 16,
          "text": "另一位歌手",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 text-xs",
          "x": 560,
          "y": 181,
          "w": 47,
          "h": 16,
          "text": "5 小时前",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 5,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 text-xs",
          "x": 614,
          "y": 181,
          "w": 26,
          "h": 16,
          "text": "3:09",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "Inter"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 640,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 655,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/RecentlyPlayedModal.tsx\n  props: { open: boolean, onClose: function, entries: PlayHistoryItem[], loading?: boolean, onPlay: function, onClear: function }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "recently-played-modal",
        "viewport": null,
        "note": "数据来自 `GET /music/history` ⇒ `{ entries: [...] }`（**不是裸数组**）。"
      }
    },
    {
      "name": "Modal/QueuePanel",
      "title": "播放队列",
      "reactPath": "packages/renderer/src/components/modals/QueuePanel.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 672,
        "h": 155,
        "fill": {
          "r": 14,
          "g": 8,
          "b": 38,
          "a": 1
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 24,
          "y": 24,
          "w": 624,
          "h": 18,
          "text": "播放队列",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 24,
          "y": 48,
          "w": 624,
          "h": 20,
          "text": "1 首 · 总时长 3:35",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 3,
              "family": "PingFang SC"
            },
            {
              "start": 3,
              "end": 6,
              "family": "Inter"
            },
            {
              "start": 6,
              "end": 9,
              "family": "PingFang SC"
            },
            {
              "start": 9,
              "end": 14,
              "family": "Inter"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "flex items-center",
          "x": 24,
          "y": 84,
          "w": 624,
          "h": 47,
          "fill": {
            "r": 0,
            "g": 225,
            "b": 255,
            "a": 0.25
          },
          "stroke": null,
          "radius": 8,
          "opacity": null,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "w-6 shrink-0",
          "x": 32,
          "y": 100,
          "w": 24,
          "h": 16,
          "text": "▶",
          "color": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 1,
              "family": "Inter"
            }
          ],
          "align": "right",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "w-full truncate",
          "x": 64,
          "y": 90,
          "w": 518,
          "h": 19,
          "text": "示例曲目",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "w-full truncate",
          "x": 64,
          "y": 109,
          "w": 518,
          "h": 16,
          "text": "示例歌手",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 text-xs",
          "x": 590,
          "y": 100,
          "w": 25,
          "h": 16,
          "text": "3:35",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "Inter"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 rounded",
          "x": 627,
          "y": 100,
          "w": 9,
          "h": 16,
          "text": "×",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 1,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 640,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 655,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/QueuePanel.tsx\n  props: { open: boolean, onClose: function, items: UnifiedSearchItem[] | undefined, currentIndex: number, onJump: function, onRemove: function }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "queue-panel",
        "viewport": null,
        "note": "⚠️ `.queue-btn` 在 `queueCount===0` 时是 **disabled** ⇒ 必须先播一首歌把队列填上。"
      }
    },
    {
      "name": "Modal/NLPlaylist",
      "title": "自然语言歌单",
      "reactPath": "packages/renderer/src/components/modals/NLPlaylistModal.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 672,
        "h": 314,
        "fill": {
          "r": 14,
          "g": 8,
          "b": 38,
          "a": 1
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 24,
          "y": 24,
          "w": 624,
          "h": 18,
          "text": "✨ NL 歌单",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            },
            {
              "start": 5,
              "end": 7,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 24,
          "y": 48,
          "w": 624,
          "h": 20,
          "text": "说一句话，DeepSeek 解析意图 → 生成可播队列 → 一键存为本地歌单",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            },
            {
              "start": 5,
              "end": 14,
              "family": "Inter"
            },
            {
              "start": 14,
              "end": 18,
              "family": "PingFang SC"
            },
            {
              "start": 18,
              "end": 21,
              "family": "Inter"
            },
            {
              "start": 21,
              "end": 27,
              "family": "PingFang SC"
            },
            {
              "start": 27,
              "end": 30,
              "family": "Inter"
            },
            {
              "start": 30,
              "end": 38,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "flex min-h-[80px]",
          "x": 24,
          "y": 84,
          "w": 624,
          "h": 80,
          "fill": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "stroke": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1,
            "width": 1
          },
          "radius": 8,
          "opacity": null,
          "shadow": "rgb(4, 4, 17) 0px 0px 0px 2px, rgb(0, 225, 255) 0px 0px 0px 4px, rgba(0, 0, 0, 0) 0px 0px 0px 0px"
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 36,
          "y": 184,
          "w": 120,
          "h": 16,
          "text": "放点适合夜跑的电子乐",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 10,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 186,
          "y": 184,
          "w": 108,
          "h": 16,
          "text": "周末慵懒的中文民谣",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 9,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 324,
          "y": 184,
          "w": 144,
          "h": 16,
          "text": "九十年代摇滚，排除周杰伦",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 12,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 36,
          "y": 214,
          "w": 244,
          "h": 16,
          "text": "像 Deadmau5 那种 prog house，节奏快一点",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 1,
              "family": "PingFang SC"
            },
            {
              "start": 1,
              "end": 11,
              "family": "Inter"
            },
            {
              "start": 11,
              "end": 13,
              "family": "PingFang SC"
            },
            {
              "start": 13,
              "end": 24,
              "family": "Inter"
            },
            {
              "start": 24,
              "end": 30,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-xs text-muted-foreground",
          "x": 24,
          "y": 262,
          "w": 34,
          "h": 16,
          "text": "0/500",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "inline-flex items-center · 底",
          "x": 492,
          "y": 250,
          "w": 60,
          "h": 40,
          "fill": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "stroke": null,
          "radius": 8,
          "opacity": null,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 508,
          "y": 258,
          "w": 28,
          "h": 24,
          "text": "关闭",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "inline-flex items-center · 底",
          "x": 560,
          "y": 250,
          "w": 88,
          "h": 40,
          "fill": {
            "r": 0,
            "g": 225,
            "b": 255,
            "a": 1
          },
          "stroke": null,
          "radius": 8,
          "opacity": 0.5,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 576,
          "y": 258,
          "w": 56,
          "h": 24,
          "text": "生成队列",
          "color": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": 0.5
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 640,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 655,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/NLPlaylistModal.tsx\n  props: { open: boolean, onClose: function, onPlay: function, onAppendQueue?: function, onNeedKey?: function, queueLength?: number }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "nl-playlist-modal",
        "viewport": null,
        "note": "⚠️ 截到的是**空态（还没发请求）**：真正跑 DeepSeek 需要用户自己的 key ⇒ 生成态机器造不出来。"
      }
    },
    {
      "name": "Modal/RemotePlaylist",
      "title": "远端歌单导入",
      "reactPath": "packages/renderer/src/components/modals/RemotePlaylistModal.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 560,
        "h": 165,
        "fill": {
          "r": 40,
          "g": 44,
          "b": 54,
          "a": 0.5
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 20,
          "y": 20,
          "w": 520,
          "h": 18,
          "text": "从平台歌单导入",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 7,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 20,
          "y": 44,
          "w": 520,
          "h": 20,
          "text": "粘贴歌单链接或末段 id。读取到的歌单会保持平台上的原顺序，不做跨平台去重。",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 9,
              "family": "PingFang SC"
            },
            {
              "start": 9,
              "end": 12,
              "family": "Inter"
            },
            {
              "start": 12,
              "end": 38,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "flex h-9",
          "x": 20,
          "y": 78,
          "w": 452,
          "h": 36,
          "fill": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "stroke": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1,
            "width": 1
          },
          "radius": 8,
          "opacity": null,
          "shadow": "rgb(4, 4, 17) 0px 0px 0px 2px, rgb(0, 225, 255) 0px 0px 0px 4px, rgba(0, 0, 0, 0) 0px 0px 0px 0px"
        },
        {
          "kind": "rect",
          "name": "inline-flex items-center · 底",
          "x": 480,
          "y": 76,
          "w": 60,
          "h": 40,
          "fill": {
            "r": 0,
            "g": 225,
            "b": 255,
            "a": 1
          },
          "stroke": null,
          "radius": 8,
          "opacity": 0.5,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 496,
          "y": 84,
          "w": 28,
          "h": 24,
          "text": "读取",
          "color": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": 0.5
        },
        {
          "kind": "text",
          "name": "rp-hint",
          "x": 20,
          "y": 128,
          "w": 520,
          "h": 17,
          "text": "QQ / Deezer 的「歌单目录」接口已不可用，所以要从浏览器地址栏复制链接。",
          "color": {
            "r": 238,
            "g": 241,
            "b": 247,
            "a": 0.34
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 11,
            "lineHeight": 16.5,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 12,
              "family": "Inter"
            },
            {
              "start": 12,
              "end": 41,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 528,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 543,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/RemotePlaylistModal.tsx\n  props: { open: boolean, onClose: function, onPlay: function, onAppendQueue?: function }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "remote-playlist-modal",
        "viewport": null,
        "note": "⚠️ 截到的是**空态（还没填链接）**。"
      }
    },
    {
      "name": "Modal/PlaylistManager",
      "title": "歌单管理",
      "reactPath": "packages/renderer/src/components/modals/PlaylistManagerModal.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 672,
        "h": 474,
        "fill": {
          "r": 14,
          "g": 8,
          "b": 38,
          "a": 1
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 24,
          "y": 24,
          "w": 624,
          "h": 18,
          "text": "✨ NL 歌单",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            },
            {
              "start": 5,
              "end": 7,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 24,
          "y": 48,
          "w": 624,
          "h": 20,
          "text": "说一句话，DeepSeek 解析意图 → 生成可播队列 → 一键存为本地歌单",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            },
            {
              "start": 5,
              "end": 14,
              "family": "Inter"
            },
            {
              "start": 14,
              "end": 18,
              "family": "PingFang SC"
            },
            {
              "start": 18,
              "end": 21,
              "family": "Inter"
            },
            {
              "start": 21,
              "end": 27,
              "family": "PingFang SC"
            },
            {
              "start": 27,
              "end": 30,
              "family": "Inter"
            },
            {
              "start": 30,
              "end": 38,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "flex min-h-[80px]",
          "x": 24,
          "y": 84,
          "w": 624,
          "h": 80,
          "fill": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "stroke": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1,
            "width": 1
          },
          "radius": 8,
          "opacity": null,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 36,
          "y": 184,
          "w": 120,
          "h": 16,
          "text": "放点适合夜跑的电子乐",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 10,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 186,
          "y": 184,
          "w": 108,
          "h": 16,
          "text": "周末慵懒的中文民谣",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 9,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 324,
          "y": 184,
          "w": 144,
          "h": 16,
          "text": "九十年代摇滚，排除周杰伦",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 12,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "rounded-full border",
          "x": 36,
          "y": 214,
          "w": 244,
          "h": 16,
          "text": "像 Deadmau5 那种 prog house，节奏快一点",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 1,
              "family": "PingFang SC"
            },
            {
              "start": 1,
              "end": 11,
              "family": "Inter"
            },
            {
              "start": 11,
              "end": 13,
              "family": "PingFang SC"
            },
            {
              "start": 13,
              "end": 24,
              "family": "Inter"
            },
            {
              "start": 24,
              "end": 30,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-xs text-muted-foreground",
          "x": 24,
          "y": 262,
          "w": 34,
          "h": 16,
          "text": "0/500",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "inline-flex items-center · 底",
          "x": 492,
          "y": 250,
          "w": 60,
          "h": 40,
          "fill": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "stroke": null,
          "radius": 8,
          "opacity": null,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 508,
          "y": 258,
          "w": 28,
          "h": 24,
          "text": "关闭",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "inline-flex items-center · 底",
          "x": 560,
          "y": 250,
          "w": 88,
          "h": 40,
          "fill": {
            "r": 0,
            "g": 225,
            "b": 255,
            "a": 1
          },
          "stroke": null,
          "radius": 8,
          "opacity": 0.5,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 576,
          "y": 258,
          "w": 56,
          "h": 24,
          "text": "生成队列",
          "color": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": 0.5
        },
        {
          "kind": "text",
          "name": "text-sm font-medium",
          "x": 36,
          "y": 326,
          "w": 56,
          "h": 20,
          "text": "我的歌单",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 596,
          "y": 318,
          "w": 28,
          "h": 36,
          "text": "刷新",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "flex-1 truncate",
          "x": 36,
          "y": 371,
          "w": 480,
          "h": 19,
          "text": "深夜通勤（1）",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            },
            {
              "start": 5,
              "end": 6,
              "family": "Inter"
            },
            {
              "start": 6,
              "end": 7,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 536,
          "y": 362,
          "w": 28,
          "h": 36,
          "text": "管理",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 596,
          "y": 362,
          "w": 28,
          "h": 36,
          "text": "删除",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "flex-1 truncate",
          "x": 36,
          "y": 411,
          "w": 480,
          "h": 19,
          "text": "清醒一下（0）",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "PingFang SC"
            },
            {
              "start": 5,
              "end": 6,
              "family": "Inter"
            },
            {
              "start": 6,
              "end": 7,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": 0.5
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 536,
          "y": 402,
          "w": 28,
          "h": 36,
          "text": "管理",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 596,
          "y": 402,
          "w": 28,
          "h": 36,
          "text": "删除",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 640,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 655,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/PlaylistManagerModal.tsx\n  props: { open: boolean, onClose: function, playlist: Playlist | null, ops: object, onPlay: function }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "playlist-manager-modal",
        "viewport": null,
        "note": "⚠️ 这是**叠在 NL 弹窗之上的第二层弹窗** ⇒ 截图时底下那层还在（Z 序要对）。「我的歌单」区块只在 `pl.playlists.length > 0` 时渲染 ⇒ fixture 必须非空。"
      }
    },
    {
      "name": "Modal/AddToPlaylist",
      "title": "加入歌单",
      "reactPath": "packages/renderer/src/components/modals/AddToPlaylistDialog.tsx",
      "page": "02 · Components",
      "frame": {
        "w": 448,
        "h": 244,
        "fill": {
          "r": 14,
          "g": 8,
          "b": 38,
          "a": 1
        },
        "radius": 10,
        "stroke": null
      },
      "children": [
        {
          "kind": "text",
          "name": "text-lg font-semibold",
          "x": 24,
          "y": 24,
          "w": 400,
          "h": 18,
          "text": "加到歌单",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "SemiBold",
            "size": 18,
            "lineHeight": 18,
            "lineHeightUnit": "px",
            "letterSpacing": -0.45
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-sm text-muted-foreground",
          "x": 24,
          "y": 48,
          "w": 400,
          "h": 20,
          "text": "示例曲目 — 示例歌手",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            },
            {
              "start": 4,
              "end": 7,
              "family": "Inter"
            },
            {
              "start": 7,
              "end": 11,
              "family": "PingFang SC"
            }
          ],
          "align": "left",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 32,
          "y": 90,
          "w": 328,
          "h": 20,
          "text": "深夜通勤",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-muted-foreground",
          "x": 88,
          "y": 91,
          "w": 34,
          "h": 17,
          "text": "（1）",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 1,
              "family": "PingFang SC"
            },
            {
              "start": 1,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 3,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "shrink-0 text-xs",
          "x": 368,
          "y": 92,
          "w": 48,
          "h": 16,
          "text": "已在歌单",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 12,
            "lineHeight": 16,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "min-w-0 flex-1",
          "x": 32,
          "y": 134,
          "w": 311,
          "h": 20,
          "text": "清醒一下",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "text-muted-foreground",
          "x": 88,
          "y": 135,
          "w": 37,
          "h": 17,
          "text": "（0）",
          "color": {
            "r": 151,
            "g": 163,
            "b": 180,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 1,
              "family": "PingFang SC"
            },
            {
              "start": 1,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 3,
              "family": "PingFang SC"
            }
          ],
          "align": "start",
          "opacity": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 363,
          "y": 126,
          "w": 41,
          "h": 36,
          "text": "+ 加入",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 4,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "rect",
          "name": "inline-flex items-center · 底",
          "x": 289,
          "y": 184,
          "w": 135,
          "h": 36,
          "fill": {
            "r": 4,
            "g": 4,
            "b": 17,
            "a": 1
          },
          "stroke": null,
          "radius": 8,
          "opacity": null,
          "shadow": null
        },
        {
          "kind": "text",
          "name": "inline-flex items-center",
          "x": 301,
          "y": 184,
          "w": 111,
          "h": 36,
          "text": "+ 新建歌单并加入",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Medium",
            "size": 14,
            "lineHeight": 20,
            "lineHeightUnit": "px",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 2,
              "family": "Inter"
            },
            {
              "start": 2,
              "end": 9,
              "family": "PingFang SC"
            }
          ],
          "align": "center",
          "opacity": null
        },
        {
          "kind": "svg",
          "name": "svg",
          "x": 416,
          "y": 16,
          "w": 16,
          "h": 16,
          "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"rgb(255, 255, 255)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-x h-4 w-4\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>"
        },
        {
          "kind": "text",
          "name": "sr-only",
          "x": 431,
          "y": 15,
          "w": 1,
          "h": 1,
          "text": "Close",
          "color": {
            "r": 255,
            "g": 255,
            "b": 255,
            "a": 1
          },
          "font": {
            "family": "Inter",
            "style": "Regular",
            "size": 13.3333,
            "lineHeight": null,
            "lineHeightUnit": "normal",
            "letterSpacing": 0
          },
          "runs": [
            {
              "start": 0,
              "end": 5,
              "family": "Inter"
            }
          ],
          "align": "center",
          "opacity": null
        }
      ],
      "contract": "---\nAI_CONTRACT:\n  react: packages/renderer/src/components/modals/AddToPlaylistDialog.tsx\n  props: { open: boolean, onClose: function, track: UnifiedSearchItem | null }\n  a11y: { role: dialog, keyboard: [Escape] }\n  states: []\n  tokens: []\n  bindings: []\n  draft: true\n---",
      "source": {
        "recipe": "add-to-playlist-dialog",
        "viewport": null,
        "note": "歌单列表来自 server `/library/playlists`（**无 `/music` 前缀**，见 api.ts:465 注释）。"
      }
    }
  ],
  "skipped": [],
  "stats": {
    "components": 7,
    "nodes": 103,
    "skipped": 0
  }
};

// ⚠️ 下面这行由生成器替换 —— 构建号（= 计划内容的哈希前 8 位）
//    用来一眼看出 Figma 跑的是磁盘上这份还是缓存里的旧版
//    （Figma 会缓存已导入的开发插件！改完 code.js 必须重新导入）。
const BUILD = 'd59cf840';

const BUILD_NOTE = 'AETHER 节点构建';

/** 字体解析缓存：同一个 (family, style) 只 load 一次。 */
const fontCache = new Map();

/** 计划里用到的字体与实际加载到的字体不一致 ⇒ 记下来，通知里点名。 */
const fontFallbacks = [];

// ─────────────────────────────────────────────────────────────
// 颜色 / 阴影
// ─────────────────────────────────────────────────────────────

/** {r,g,b,a} → Figma 的 SolidPaint。 */
function solidPaint(c, opacity) {
  if (!c) return [];
  const a = c.a === undefined ? 1 : c.a;
  return [
    {
      type: 'SOLID',
      color: { r: c.r / 255, g: c.g / 255, b: c.b / 255 },
      opacity: opacity === undefined || opacity === null ? a : a * opacity,
    },
  ];
}

/**
 * 解析 CSS `box-shadow` → Figma 的 DROP_SHADOW effect。
 *
 * 只认常见的 `rgba(r,g,b,a) Xpx Ypx Zpx` 形态（采集端 computed style 就是这个形态）。
 * 认不出 ⇒ 返回 null（**不猜**：猜错的阴影比没有阴影更糟）。
 */
function parseShadow(shadow) {
  if (!shadow) return null;
  const m = /rgba?\(([^)]+)\)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(shadow);
  if (!m) return null;
  const p = m[1].split(',').map((s) => parseFloat(s.trim()));
  const alpha = p.length > 3 ? p[3] : 1;
  return {
    type: 'DROP_SHADOW',
    color: { r: (p[0] || 0) / 255, g: (p[1] || 0) / 255, b: (p[2] || 0) / 255 },
    opacity: alpha,
    offset: { x: parseFloat(m[2]) || 0, y: parseFloat(m[3]) || 0 },
    radius: parseFloat(m[4]) || 0,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  };
}

// ─────────────────────────────────────────────────────────────
// 字体
// ─────────────────────────────────────────────────────────────

/**
 * 找一个能加载的字体。
 *
 * ⚠️ 官方：loadFontAsync **不会**从网络下载字体 ⇒ 只能用编辑器里已有的。
 *   manifest 文档说「we preload the Inter font for use in plugins」⇒ Inter 基本能成。
 *   PingFang SC 是 macOS 自带 ⇒ 桌面端有。
 */
async function pickAnyFont() {
  const tries = [
    { family: 'Inter', style: 'Regular' },
    { family: 'PingFang SC', style: 'Regular' },
    { family: 'JetBrains Mono', style: 'Regular' },
  ];
  for (const f of tries) {
    try {
      await figma.loadFontAsync(f);
      return f;
    } catch (e) {
      /* 下一个 */
    }
  }
  try {
    const available = await figma.listAvailableFontsAsync();
    for (const f of available ?? []) {
      const name = f?.fontName;
      if (!name) continue;
      try {
        await figma.loadFontAsync(name);
        return name;
      } catch (e) {
        /* 下一个 */
      }
    }
  } catch (e) {
    /* listAvailableFontsAsync 不可用 */
  }
  return null;
}

/**
 * 解析计划里要的字体 → 实际能用的。
 *
 * 降级链：精确 (family, style) → 同 family 的 Regular → 任意可用字体。
 * 降级了要**记下来**（通知里点名）—— 不然用户以为字重是对的。
 */
async function resolveFont(family, style) {
  const key = family + '|' + style;
  if (fontCache.has(key)) return fontCache.get(key);

  const familyFallbacks = ['Regular', 'Medium', 'SemiBold', 'Bold', 'Light'];
  let resolved = null;
  for (const s of [style, ...familyFallbacks]) {
    try {
      await figma.loadFontAsync({ family, style: s });
      resolved = { family, style: s };
      break;
    } catch (e) {
      /* 下一个 */
    }
  }
  if (!resolved) {
    resolved = await pickAnyFont();
    // ⚠️ **连兜底都没有时也要记**（actual=null）：
    //    这时每个文字节点都会建失败 ⇒ 用户必须知道是「整个文件没有可用字体」，
    //    而不是看到一堆莫名其妙的文字节点失败。
    fontFallbacks.push({ family, style, actual: resolved ?? null });
  } else if (resolved.style !== style) {
    fontFallbacks.push({ family, style, actual: resolved });
  }
  fontCache.set(key, resolved);
  return resolved;
}

// ─────────────────────────────────────────────────────────────
// 建节点
// ─────────────────────────────────────────────────────────────

/** 建一个矩形。 */
function buildRect(child) {
  const r = figma.createRectangle();
  r.name = child.name;
  r.resize(Math.max(1, child.w), Math.max(1, child.h));
  r.x = child.x;
  r.y = child.y;
  if (child.fill) r.fills = solidPaint(child.fill, child.opacity);
  else r.fills = [];
  if (child.stroke) {
    r.strokes = solidPaint(child.stroke);
    r.strokeWeight = child.stroke.width || 1;
  } else {
    r.strokes = [];
  }
  r.cornerRadius = child.radius || 0;
  if (child.opacity !== null && child.opacity !== undefined) r.opacity = child.opacity;
  const sh = parseShadow(child.shadow);
  if (sh) r.effects = [sh];
  return r;
}

/** 建一个文字节点（含中英分段字体）。 */
async function buildText(child) {
  const t = figma.createText();
  t.name = child.name;
  // ⚠️ **官方要求：改 fontName / characters 前必须先 loadFontAsync**
  //    （「Calling this function is necessary to modify any property of a text node
  //      that may cause the rendered text to change, including .characters」）
  //    ⇒ **不能先写个占位字体**（那会抛 "Font not loaded"）。
  //    ⇒ 顺序必须是：加载字体 → 设 fontName → 设 characters → 设字号/行高。
  const primary = await resolveFont(child.font.family, child.font.style);
  if (!primary) throw new Error(`没有可用字体（${child.font.family} ${child.font.style}）`);
  t.fontName = primary;
  t.characters = child.text;
  // ⚠️ **中英分段**：Inter 没有中文字形 ⇒ 整段都用 Inter 的话中文是豆腐块。
  //    ⇒ CJK 段换成 PingFang SC（setRangeFontName 要在 characters 设好之后调）。
  for (const run of child.runs ?? []) {
    if (run.family === primary.family) continue;
    const rf = await resolveFont(run.family, primary.style);
    if (!rf) continue;
    try {
      t.setRangeFontName(run.start, run.end, rf);
    } catch (e) {
      /* 某些版本对越界 range 会抛；跳过这一段 */
    }
  }
  t.fontSize = child.font.size;
  if (child.font.lineHeight !== null && child.font.lineHeight !== undefined) {
    t.lineHeight =
      child.font.lineHeightUnit === 'ratio'
        ? { value: child.font.lineHeight, unit: 'PERCENT' }
        : { value: child.font.lineHeight, unit: 'PIXELS' };
  }
  if (child.font.letterSpacing)
    t.letterSpacing = { value: child.font.letterSpacing, unit: 'PIXELS' };
  if (child.color) t.fills = solidPaint(child.color);
  t.textAutoResize = 'NONE';
  t.resize(Math.max(1, child.w), Math.max(1, child.h));
  t.x = child.x;
  t.y = child.y;
  if (child.align && child.align !== 'start') {
    t.textAlignHorizontal = child.align === 'center' ? 'CENTER' : 'RIGHT';
  }
  return t;
}

/** 建一个 SVG 节点。 */
function buildSvg(child) {
  const n = figma.createNodeFromSvg(child.svg);
  n.name = child.name;
  n.resize(Math.max(1, child.w), Math.max(1, child.h));
  n.x = child.x;
  n.y = child.y;
  return n;
}

// ─────────────────────────────────────────────────────────────
// 主流程
// ─────────────────────────────────────────────────────────────

/** 在页面里按名字找节点（只找顶层与一层子节点，够用且快）。 */
function findByName(page, name) {
  const direct = page.children?.find((c) => c.name === name);
  if (direct) return direct;
  for (const c of page.children ?? []) {
    const hit = (c.children ?? []).find((x) => x.name === name);
    if (hit) return hit;
  }
  return null;
}

async function main() {
  const report = { created: [], skipped: [], failed: [], fontFallbacks: [] };

  // 目标节点在别的页上 ⇒ 必须先载入所有页（dynamic-page 模式的硬要求）
  try {
    await figma.loadAllPagesAsync();
  } catch (e) {
    report.failed.push({ name: '(loadAllPagesAsync)', error: String(e) });
  }

  // 找目标页（找不到就建一个）
  const targetName = PLAN.targetPage ?? '02 · Components';
  let page = (figma.root.children ?? []).find((p) => p.name === targetName);
  if (!page) {
    page = figma.createPage();
    page.name = targetName;
  }

  for (const comp of PLAN.components ?? []) {
    try {
      // 幂等：同名节点已存在 ⇒ 跳过（不重复建、不覆盖）
      const existing = findByName(page, comp.name);
      if (existing) {
        report.skipped.push({ name: comp.name, reason: 'already-exists', id: existing.id });
        continue;
      }

      // COMPONENT（不是 FRAME）：COMPONENT 有 `description` ⇒ 契约直接写进去
      const frame = figma.createComponent();
      frame.name = comp.name;
      frame.resize(Math.max(1, comp.frame.w), Math.max(1, comp.frame.h));
      if (comp.frame.fill) frame.fills = solidPaint(comp.frame.fill);
      else frame.fills = [];
      if (comp.frame.stroke) {
        frame.strokes = solidPaint(comp.frame.stroke);
        frame.strokeWeight = comp.frame.stroke.width || 1;
      }
      frame.cornerRadius = comp.frame.radius || 0;
      frame.clipsContent = true;
      page.appendChild(frame);

      for (const child of comp.children ?? []) {
        try {
          let node;
          if (child.kind === 'rect') node = buildRect(child);
          else if (child.kind === 'svg') node = buildSvg(child);
          else if (child.kind === 'text') node = await buildText(child);
          else continue;
          frame.appendChild(node);
        } catch (e) {
          report.failed.push({
            name: `${comp.name} / ${child.name}`,
            error: String(e && e.message ? e.message : e),
          });
        }
      }

      // 契约写进 description（COMPONENT 有这个属性）
      frame.description = comp.contract;

      report.created.push({
        name: comp.name,
        id: frame.id,
        nodes: (comp.children ?? []).length,
        size: `${comp.frame.w}x${comp.frame.h}`,
      });
    } catch (e) {
      report.failed.push({
        name: comp.name,
        error: String(e && e.message ? e.message : e),
      });
    }
  }

  report.fontFallbacks = fontFallbacks;

  const summary =
    `AETHER 节点构建：新建 ${report.created.length} · 跳过 ${report.skipped.length} · 失败 ${report.failed.length}` +
    `　构建号 ${BUILD}`;
  figma.notify(summary);
  console.log('[aether-node-builder] ' + JSON.stringify(report));

  const failedNames = report.failed.map((f) => f.name).join('、');
  const fbNote = report.fontFallbacks.length
    ? `　字体降级 ${report.fontFallbacks.length} 处：${report.fontFallbacks
        .map((f) =>
          f.actual
            ? `${f.family}/${f.style}→${f.actual.family}/${f.actual.style}`
            : `${f.family}/${f.style}→**无任何可用字体**`,
        )
        .join('、')}`
    : '';
  figma.closePlugin((failedNames ? `${summary}　失败：${failedNames}` : summary) + fbNote);
}

main().catch((e) => {
  figma.notify(`AETHER 节点构建异常：${String(e && e.message ? e.message : e)}`);
  figma.closePlugin(`AETHER 节点构建异常：${String(e && e.message ? e.message : e)}`);
});
