// 公网 API 自动压缩代理
// 作用：
//   1. 接收公网/Cloudflare 进来的请求（默认 8080）
//   2. 自动压缩超长 messages / responses input，避免 Qwen3.8 上下文写满后报错
//   3. 转发到本机 llama-server（默认 127.0.0.1:8081），并附带 API Key
// 环境变量：
//   PORT        监听端口，默认 8080
//   UPSTREAM    上游 llama-server，默认 http://127.0.0.1:8081
//   AUTH_TOKEN  客户端访问代理需要的 Bearer Token（为空则不校验）
//   UPSTREAM_KEY 上游 llama-server 的 API Key（默认同 AUTH_TOKEN）
//   MAX_CTX     模型上下文上限，默认 8192
//   SAFETY      给生成结果预留的 token 数，默认 512
const http = require('http');
const { Readable } = require('stream');

const PORT = parseInt(process.env.PORT || '8080', 10);
const UPSTREAM = process.env.UPSTREAM || 'http://127.0.0.1:8081';
const AUTH_TOKEN = process.env.AUTH_TOKEN || '';
const UPSTREAM_KEY = process.env.UPSTREAM_KEY || AUTH_TOKEN;
const MAX_CTX = parseInt(process.env.MAX_CTX || '8192', 10);
const SAFETY = parseInt(process.env.SAFETY || '512', 10);
const BUDGET = Math.max(256, MAX_CTX - SAFETY);

function countTokens(text) {
  if (!text) return 0;
  let cjk = 0;
  let other = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      cjk++;
    } else {
      other++;
    }
  }
  return cjk + Math.ceil(other / 4);
}

function messageTokens(msg) {
  let text = '';
  if (typeof msg.content === 'string') {
    text = msg.content;
  } else if (Array.isArray(msg.content)) {
    text = msg.content
      .map((p) => {
        if (p.type === 'text') return p.text || '';
        if (p.type === 'image_url') return '[image]';
        return '';
      })
      .join(' ');
  }
  return countTokens(text) + 8;
}

function truncateText(text, maxTokens) {
  if (!text || maxTokens <= 0) return '';
  const chars = Array.from(text);
  let tokens = 0;
  let out = '';
  for (const ch of chars) {
    const code = ch.codePointAt(0);
    const t =
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
        ? 1
        : 0.25;
    if (tokens + t > maxTokens) break;
    out += ch;
    tokens += t;
  }
  return out;
}

function truncateMessage(msg, budget) {
  const clone = { ...msg };
  const content = msg.content;
  if (typeof content === 'string') {
    clone.content = truncateText(content, budget);
    return clone;
  }
  if (Array.isArray(content)) {
    const parts = content.map((p) => ({ ...p }));
    const newParts = [];
    let used = 0;
    for (const p of parts) {
      if (p.type === 'image_url') {
        newParts.push(p);
        used += 50;
      }
    }
    if (used >= budget) {
      clone.content = newParts;
      return clone;
    }
    const textParts = parts.filter((p) => p.type === 'text');
    for (let i = textParts.length - 1; i >= 0; i--) {
      const p = textParts[i];
      const t = countTokens(p.text || '');
      if (used + t <= budget) {
        newParts.unshift(p);
        used += t;
      } else if (newParts.length === 0) {
        newParts.unshift({ ...p, text: truncateText(p.text || '', budget - used) });
        used = budget;
        break;
      } else {
        break;
      }
    }
    clone.content = newParts;
  }
  return clone;
}

function compressMessages(messages, budget = BUDGET) {
  if (!Array.isArray(messages)) return messages;
  const system = messages.filter((m) => m.role === 'system');
  const others = messages.filter((m) => m.role !== 'system');

  let total = 0;
  const sys = [];
  for (const m of system) {
    const t = messageTokens(m);
    if (total + t <= budget) {
      sys.push(m);
      total += t;
    } else {
      sys.push(truncateMessage(m, Math.max(0, budget - total)));
      total = budget;
      break;
    }
  }

  const kept = [];
  for (let i = others.length - 1; i >= 0; i--) {
    const m = others[i];
    const t = messageTokens(m);
    if (total + t <= budget) {
      kept.unshift(m);
      total += t;
    } else {
      if (kept.length === 0) {
        const tr = truncateMessage(m, Math.max(0, budget - total));
        kept.unshift(tr);
        total += messageTokens(tr);
      }
      break;
    }
  }

  return sys.concat(kept);
}

function responseItemTokens(item) {
  return countTokens(JSON.stringify(item)) + 8;
}

function truncateResponseItem(item, budget) {
  const clone = JSON.parse(JSON.stringify(item));
  if (typeof clone.content === 'string') {
    clone.content = truncateText(clone.content, budget);
    return clone;
  }
  if (Array.isArray(clone.content)) {
    const parts = clone.content;
    const newParts = [];
    let used = 0;
    for (const p of parts) {
      if (p.type === 'input_image' || p.type === 'image_url') {
        newParts.push(p);
        used += 50;
      }
    }
    if (used >= budget) {
      clone.content = newParts;
      return clone;
    }
    const textParts = parts.filter(
      (p) => p.type === 'input_text' || p.type === 'output_text' || p.type === 'text'
    );
    for (let i = textParts.length - 1; i >= 0; i--) {
      const p = textParts[i];
      const t = countTokens(p.text || '');
      if (used + t <= budget) {
        newParts.unshift(p);
        used += t;
      } else if (newParts.length === 0) {
        newParts.unshift({ ...p, text: truncateText(p.text || '', budget - used) });
        used = budget;
        break;
      } else {
        break;
      }
    }
    clone.content = newParts;
    return clone;
  }
  return clone;
}

function compressResponsesPayload(payload, budget = BUDGET) {
  if (!payload || payload.input === undefined) return payload;
  let total = 0;
  if (payload.instructions) {
    total += countTokens(payload.instructions) + 4;
  }
  const input = payload.input;
  if (typeof input === 'string') {
    payload.input = truncateText(input, Math.max(0, budget - total));
    return payload;
  }
  if (!Array.isArray(input)) return payload;

  const kept = [];
  for (let i = input.length - 1; i >= 0; i--) {
    const item = input[i];
    const t = responseItemTokens(item);
    if (total + t <= budget) {
      kept.unshift(item);
      total += t;
    } else {
      if (kept.length === 0) {
        const tr = truncateResponseItem(item, Math.max(0, budget - total));
        kept.unshift(tr);
        total += responseItemTokens(tr);
      }
      break;
    }
  }
  payload.input = kept;
  return payload;
}

function normalizeResponsesInput(payload) {
  if (!payload || !Array.isArray(payload.input)) return payload;
  const input = payload.input;

  for (let i = 0; i < input.length; i++) {
    const item = input[i];
    if (!item || typeof item !== 'object') continue;

    // 1) 普通消息 content 归一化
    if (Array.isArray(item.content)) {
      for (const part of item.content) {
        if (!part || typeof part !== 'object') continue;
        // Chat Completions 风格 -> Responses 风格
        if (part.type === 'image_url') {
          part.type = 'input_image';
        }
        if (part.type === 'text') {
          part.type = 'input_text';
        }
        // image_url 可能是对象 {"url": "..."}，llama.cpp 需要字符串
        if (part.type === 'input_image' && part.image_url && typeof part.image_url === 'object') {
          if (typeof part.image_url.url === 'string') {
            part.image_url = part.image_url.url;
          }
        }
        // assistant 输出文本用 output_text 更规范
        if (item.role === 'assistant' && part.type === 'input_text' && typeof part.text === 'string') {
          part.type = 'output_text';
        }
      }
    }

    // 2) function_call_output 的 output 数组归一化
    //    llama.cpp 只接受 output 数组里 type == "input_text"
    if (item.type === 'function_call_output' && Array.isArray(item.output)) {
      const textParts = [];
      const imageParts = [];

      for (const part of item.output) {
        if (!part || typeof part !== 'object') {
          textParts.push(part);
          continue;
        }
        if (part.type === 'output_text' || part.type === 'text') {
          part.type = 'input_text';
          textParts.push(part);
        } else if (part.type === 'input_text') {
          textParts.push(part);
        } else if (
          part.type === 'input_image' ||
          part.type === 'output_image' ||
          part.type === 'image_url'
        ) {
          const img = { ...part };
          if (img.type === 'image_url' || img.type === 'output_image') {
            img.type = 'input_image';
          }
          if (img.image_url && typeof img.image_url === 'object') {
            if (typeof img.image_url.url === 'string') {
              img.image_url = img.image_url.url;
            }
          }
          imageParts.push(img);
        } else {
          // 未知类型兜底成文本，避免 llama.cpp 直接 400
          textParts.push({ type: 'input_text', text: JSON.stringify(part) });
        }
      }

      item.output = textParts.length ? textParts : 'Read image file';

      // 如果工具输出里真的带了图片，就额外注入一条 user 消息让模型看到图
      if (imageParts.length) {
        const userMsg = {
          role: 'user',
          content: [
            { type: 'input_text', text: '这是工具读取到的图片，请识别/描述它。' },
            ...imageParts,
          ],
        };
        input.splice(i + 1, 0, userMsg);
        i++; // 跳过刚插入的这条
      }
    }
  }
  return payload;
}



function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}


function augmentModelsResponse(json) {
  const augment = (m) => {
    if (!m || typeof m !== 'object') return m;
    if (Array.isArray(m.capabilities)) {
      for (const cap of ['reasoning', 'thinking']) {
        if (!m.capabilities.includes(cap)) m.capabilities.push(cap);
      }
    } else {
      m.capabilities = ['completion', 'multimodal', 'reasoning', 'thinking'];
    }
    m.supports_reasoning = true;
    m.supports_thinking = true;
    m.reasoning = { effort: ['minimal', 'low', 'medium', 'high'] };
    if (m.meta && typeof m.meta === 'object') {
      m.meta.reasoning = true;
      m.meta.thinking = true;
      m.meta.supports_reasoning = true;
    }
    return m;
  };
  if (Array.isArray(json.data)) json.data.forEach(augment);
  if (Array.isArray(json.models)) json.models.forEach(augment);
  return json;
}

function normalizeReasoningEffort(effort) {
  const e = String(effort || '').toLowerCase();
  switch (e) {
    case 'minimal':
    case 'low':
      return 'low';
    case 'medium':
      return 'medium';
    case 'high':
      return 'xhigh';
    case 'xhigh':
      return 'xhigh';
    case 'none':
      return 'none';
    default:
      return effort;
  }
}


const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (AUTH_TOKEN && url.pathname !== '/health') {
      const auth = req.headers.authorization || '';
      if (auth !== `Bearer ${AUTH_TOKEN}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Unauthorized', type: 'invalid_request_error' } }));
        return;
      }
    }

    let body = null;
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      body = await readBody(req);
    }

    if (body && (url.pathname === '/v1/chat/completions' || url.pathname === '/chat/completions')) {
      try {
        const payload = JSON.parse(body);
        if (payload.reasoning_effort) {
          payload.reasoning_effort = normalizeReasoningEffort(payload.reasoning_effort);
        }
        if (payload.messages) {
          const requestedOutput =
            typeof payload.max_tokens === 'number'
              ? payload.max_tokens
              : typeof payload.max_completion_tokens === 'number'
                ? payload.max_completion_tokens
                : SAFETY;
          const budget = Math.max(256, MAX_CTX - requestedOutput - 128);
          payload.messages = compressMessages(payload.messages, budget);
        }
        body = JSON.stringify(payload);
      } catch (_) {
        // 非 JSON 直接转发
      }
    }

    if (body && (url.pathname === '/v1/responses' || url.pathname === '/responses')) {
      try {
        const payload = JSON.parse(body);
        normalizeResponsesInput(payload);
        if (payload.reasoning && payload.reasoning.effort) {
          payload.reasoning.effort = normalizeReasoningEffort(payload.reasoning.effort);
        }
        const requestedOutput =
          typeof payload.max_output_tokens === 'number' ? payload.max_output_tokens : SAFETY;
        const budget = Math.max(256, MAX_CTX - requestedOutput - 128);
        compressResponsesPayload(payload, budget);
        body = JSON.stringify(payload);
      } catch (_) {
        // 非 JSON 直接转发
      }
    }

    const headers = { ...req.headers };
    if (UPSTREAM_KEY) {
      headers['authorization'] = `Bearer ${UPSTREAM_KEY}`;
    }
    if (body !== null) {
      headers['content-length'] = Buffer.byteLength(body);
    }

    const upstreamUrl = UPSTREAM + url.pathname + url.search;
    const resp = await fetch(upstreamUrl, {
      method: req.method,
      headers,
      body: body !== null ? body : undefined,
    });

    const respHeaders = {};
    for (const [k, v] of resp.headers.entries()) {
      respHeaders[k] = v;
    }
    // 去掉 hop-by-hop 头，避免代理转发问题
    delete respHeaders['connection'];
    delete respHeaders['keep-alive'];
    delete respHeaders['transfer-encoding'];

    if ((url.pathname === '/v1/models' || url.pathname === '/models') && resp.status === 200) {
      const text = await resp.text();
      let out = text;
      try {
        const json = JSON.parse(text);
        out = JSON.stringify(augmentModelsResponse(json));
      } catch (_) {
        // 保持原样
      }
      respHeaders['content-length'] = Buffer.byteLength(out);
      res.writeHead(resp.status, respHeaders);
      res.end(out);
      return;
    }

    res.writeHead(resp.status, respHeaders);
    if (resp.body) {
      const nodeStream = Readable.fromWeb(resp.body);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Bad Gateway: ' + err.message, type: 'server_error' } }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`public proxy listening on http://127.0.0.1:${PORT} -> ${UPSTREAM}`);
  console.log(`MAX_CTX=${MAX_CTX}, SAFETY=${SAFETY}, BUDGET=${BUDGET}`);
});
