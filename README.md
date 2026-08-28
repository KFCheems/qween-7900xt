# 极限本地大模型部署（llama.cpp + Vulkan + AMD RX 7900 XT）

一个**可移植、可复用**的本地 LLM 部署项目。clone 下来 → 下载模型 → 直接运行。

## 快速获取（推荐：直接下载发布版）

不需要 clone 源码或编译，直接从 GitHub Release 下载即用：

- **安装版** `Qween-LLM-Setup-v1.0.0.exe`（约 11MB，双击安装到 `C:\llm` 并自动首次自检）
- **便携版** `qween-7900xt-v1.0.0-win64-portable.zip`（约 23MB，解压即用）

> 发布地址：<https://github.com/KFCheems/qween-7900xt/releases>
> 发布包由 `build-release.bat` 生成（依赖 7-Zip），每次更新后重新打包上传即可。

```
公网用户
   │
   ▼
https://ai.qqking.top  (Cloudflare Tunnel)
   │
   ▼
127.0.0.1:8080  public proxy (Node.js, 自动压缩超长上下文 + 鉴权)
   │
   ▼
127.0.0.1:8081  llama-server (Qwen3.8-27B + mmproj, 识图)
```

## 目录结构

```
├── bin\               预编译好的 llama.cpp 可执行文件（随仓库提交，无需编译）
│   ├── llama-server.exe / llama-cli.exe / llama-bench.exe
│   └── *.dll          (ggml-vulkan.dll 等)
├── models\            模型目录（git 忽略，clone 后自行下载，见 MODELS.md）
├── config.bat         本地密钥配置（git 忽略，含 API Key）
├── config.example.bat 配置模板（随仓库提交）
├── proxy.js           公网 API 代理（自动压缩上下文 + 鉴权 + 识图适配）
├── server.bat         本地 Qwen3.6 文字服务（127.0.0.1:8080）
├── server_3.8.bat     Qwen3.8 识图服务（127.0.0.1:8081，公网上游）
├── server_more.bat    带 --metrics 的 Qwen3.6 服务变体
├── proxy.bat          启动公网代理（127.0.0.1:8080）
├── start_public.bat   一键启动整套公网架构（server_3.8 + proxy）
├── stop_public.bat    停止 8080 / 8081
├── chat.bat           本地交互式聊天（llama-cli，Qwen3.6）
├── bench.bat          性能测试（llama-bench）
├── setup.bat          首次使用检查（bin/模型/config）
└── build-release.bat  打包发布版（便携 zip + 安装 exe，依赖 7-Zip）
```

## 硬件

- CPU: AMD Ryzen 7 9800X3D (8C/16T)
- GPU: AMD Radeon RX 7900 XT (20GB VRAM, Vulkan: gfx1100)
- 内存: 32GB
- 系统: Windows 11 x64

> 脚本里 `-dev Vulkan0 -ngl 999 -fa on` 针对 RX 7900 XT 调优；其他 Vulkan 显卡也能跑，视显存调整 `-c`。

## 重装电脑 / 全新机器 使用流程

1. **装环境**（一次性）：
   - Windows 11 + 显卡驱动（AMD Adrenalin，自带 Vulkan 运行时）
   - [Node.js](https://nodejs.org)（`proxy.js` 需要，`node -v` 验证）
   - Git
2. **clone 本项目**（私有仓库）到任意目录，例如 `C:\llm`
   ```
   git clone <你的私有仓库地址> C:\llm
   ```
3. **下载模型**：按 `MODELS.md` 把 3 个 `.gguf` 文件放进 `models\`（约 35GB）。
4. **配置密钥**：把 `config.example.bat` 复制为 `config.bat`，填上你自己的 API Key。
   > 脚本默认读取 `%~dp0config.bat`，所有路径都相对脚本自身，项目放哪都能跑。
5. **运行** `setup.bat` 自检，然后 `start_public.bat`（或 `server.bat` / `chat.bat`）。

> 不需要安装 Vulkan SDK / MSVC / 编译 llama.cpp —— `bin\` 里已经是编译好的 Vulkan 版本。

## 快速开始

```bat
:: 1) 首次自检
setup.bat

:: 2) 启动整套公网架构（Qwen3.8 识图 + 自动压缩代理）
start_public.bat

:: 3) 本地文字聊天（Qwen3.6）
chat.bat

:: 4) 本地单服务（Qwen3.6，127.0.0.1:8080）
server.bat

:: 5) 停止公网服务
stop_public.bat
```

## API Key

密钥保存在 git 忽略的 `config.bat`（用 `config.example.bat` 复制而来）。调用时必须在请求头带：

```
Authorization: Bearer <你的 AUTH_TOKEN>
```

生成新 Key（PowerShell）：

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
-join ($bytes | ForEach-Object { $_.ToString('x2') })
```

## API 用法

### 文字聊天（Chat Completions）

```bash
curl http://127.0.0.1:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <AUTH_TOKEN>" \
  -d '{
    "model": "qwen3.8-uncensored",
    "messages": [{"role": "user", "content": "你好"}],
    "max_tokens": 512
  }'
```

### Responses 协议（OpenAI 新版）

```bash
curl http://127.0.0.1:8080/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <AUTH_TOKEN>" \
  -d '{
    "model": "qwen3.8-uncensored",
    "input": "你好",
    "max_output_tokens": 512
  }'
```

识图 Responses 格式（`image_url` 既支持字符串，也支持 Chat Completions 风格的 `{"url":"..."}` 对象）：

```bash
curl http://127.0.0.1:8080/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <AUTH_TOKEN>" \
  -d '{
    "model": "qwen3.8-uncensored",
    "input": [{
      "role": "user",
      "content": [
        {"type": "input_text", "text": "这张图里有什么？"},
        {"type": "input_image", "image_url": "https://example.com/image.jpg"}
      ]
    }],
    "max_output_tokens": 512
  }'
```

### 识图（Chat Completions 风格）

```bash
curl http://127.0.0.1:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <AUTH_TOKEN>" \
  -d '{
    "model": "qwen3.8-uncensored",
    "messages": [{
      "role": "user",
      "content": [
        {"type": "text", "text": "这张图里有什么？"},
        {"type": "image_url", "image_url": {"url": "https://example.com/image.jpg"}}
      ]
    }],
    "max_tokens": 512
  }'
```

也支持 base64 data URL：`{"type":"image_url","image_url":{"url":"data:image/png;base64,...."}}`

### 自动压缩长上下文

- 代理会在请求超过模型上下文（当前 `98304` tokens）时，自动保留 system 和最近对话，丢弃/截断更早内容。
- 可调参数在 `config.bat` / `proxy.bat`：
  - `MAX_CTX`：模型上下文上限，默认 `98304`
  - `SAFETY`：未指定 `max_output_tokens` 时预留的输出 token 数，默认 512（`proxy.js` 中）
  - 如果请求里带了 `max_output_tokens` / `max_tokens`，代理自动按 `98304 - 输出 - 128` 动态压缩输入。

## 显存 / 上下文实测（RX 7900 XT 20GB）

| 上下文 | 并发槽位 | 显存占用 | 剩余显存 | 结论 |
|---|---|---|---|---|
| 8192 | 4（旧配置） | 18.09 GB | ~2.3 GB | 上下文小，并发多 |
| 16384 | 1 | 15.56 GB | ~4.4 GB | 更省显存 |
| 32768 | 1 | 18.47 GB | ~1.5 GB | 可稳定运行 |
| 49152 | 1 | 18.41 GB | ~1.6 GB | 可运行 |
| 65536 | 1 | 18.99 GB | ~1.0 GB | 可运行 |
| 98304（当前） | 1 | 19.22 GB | ~0.76 GB | 当前采用，兼顾长度与稳定 |
| 131072 | 1 | 19.82 GB | ~0.16 GB | 能跑但余量极小，识图/长文有 OOM 风险 |

当前配置：`-c 98304 --parallel 1`

## 调优参数

- `-dev Vulkan0`: 只使用 RX 7900 XT
- `-ngl 999`: 尽可能把所有层放到显存
- `-fa on`: Flash Attention
- `-ctk q8_0 -ctv q8_0`: KV Cache 量化，降低显存/内存占用
- `--image-min-tokens 1024`: Qwen-VL 识图建议开启
- `-c 98304`: 当前上下文长度（单槽）
- `--parallel 1`: 单并发槽位，省显存以换取更大上下文

## 常见问题

- **模型不存在**：`.bat` 会报 `ERROR: model not found`，按 `MODELS.md` 下载到 `models\`。
- **代理 401**：`config.bat` 里 `AUTH_TOKEN` 和请求头不一致。
- **显存不足 OOM**：把 `MAX_CTX` / `-c` 调小（参考上面的表格）。
- **Cloudflare 隧道**：外部域名通过隧道指向 `127.0.0.1:8080`（本项目不含隧道配置，可自行用 cloudflared 维护）。
