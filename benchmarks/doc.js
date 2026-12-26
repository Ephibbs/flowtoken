// A fixed, realistic LLM answer: headings, prose, lists, a table and code. Repeated sections make it as long as needed.
const section = (n) => `## ${n}. How the request reaches the server

When a browser opens a connection it first resolves the **host name**, then negotiates TLS, and only then sends the request. Most of the *perceived* latency comes from those round trips, not from the \`fetch\` call itself, which is why [connection reuse](https://example.com/reuse) matters so much in practice.

- Resolve the address and cache it for the lifetime of the record
- Open one connection and keep it alive between requests
- Send the headers early, so the server can start work before the body arrives

\`\`\`javascript
async function load(url, { retries = 3 } = {}) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch(url, { keepalive: true });
    if (response.ok) return response.json();
    await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 100));
  }
  throw new Error("Could not load " + url);
}
\`\`\`

| Step | Typical time | Can be cached |
| --- | --- | --- |
| DNS lookup | 20 ms | yes |
| TLS handshake | 60 ms | partly |
| First byte | 120 ms | no |

The table shows why the first request is the slow one. After that, the connection is warm and the remaining cost is the time the server needs to produce an answer.

`;
export const doc = (chars) => { let s = "", n = 1; while (s.length < chars) s += section(n++); return s.slice(0, chars); };
// About four characters per token, the usual rule of thumb for English.
export const chunks = (text, size = 4) => { const out = []; for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size)); return out; };
