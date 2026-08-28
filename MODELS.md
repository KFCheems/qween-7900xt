# 需要下载的模型 (Models to download)

Clone 之后，你**只需要**把这 3 个文件放进 `models\` 目录，即可直接运行（预编译好的 `bin\` 已随仓库提供）。

| 文件 | 大小 | 用途 |
|---|---|---|
| `Qwen3.6-35B-A3B-UD-IQ4_XS.gguf` | ~17.7 GB | 文字主力（本地/可切换） |
| `Qwen3.8-27B-Uncensored-Q4_K_M.gguf` | ~16.8 GB | 当前公网 API 主模型（默认，带识图） |
| `mmproj-Qwen3.8-27B-Uncensored-f16.gguf` | ~0.93 GB | Qwen3.8 的识图投影（mmproj） |

## 下载方式

- 优先用你下载时的原始来源（Hugging Face / ModelScope / 作者发布页），保持文件名一致。
- `Qwen3.6-35B-A3B-UD` 为官方 `Qwen3.6-35B-A3B` 系列，可在 `ggml-org/Qwen3.6-35B-A3B-UD-GGUF` 等社区仓库找到（IQ4_XS 量化）。
- Uncensored（无审查）模型不在官方仓库，请在可信作者发布页获取，并自行核实来源与哈希。

## 校验

下载后可用 `bin\llama-gguf-hash.exe`（如需要）或文件大小对比确认完整性：
- `Qwen3.6-35B-A3B-UD-IQ4_XS.gguf` ≈ 17,730,509,792 B
- `Qwen3.8-27B-Uncensored-Q4_K_M.gguf` ≈ 16,810,714,496 B
- `mmproj-Qwen3.8-27B-Uncensored-f16.gguf` ≈ 931,145,984 B
