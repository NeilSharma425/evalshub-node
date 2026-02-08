# evalshub

EvalsHub SDK for automatic tracing of OpenAI chat completion calls. Wrap your OpenAI client once and every call is sent to EvalsHub for observability and evaluation.

## Install

```bash
npm add evalshub openai
```

## Environment variables

- **EVALSHUB_API_KEY** (required) – Your EvalsHub API key (from project setup).
- **EVALSHUB_PROJECT_ID** (required) – Your EvalsHub project ID.
- **EVALSHUB_BASE_URL** (optional) – API base URL. Defaults to `https://evalshub.ai`. Set to `http://localhost:3000` for local development.

## Usage

Wrap your OpenAI client so that each `chat.completions.create` call is traced:

```javascript
import { wrapOpenAI } from "evalshub";
import OpenAI from "openai";

const openai = wrapOpenAI(new OpenAI());

async function main() {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "What is 1+1?" }],
  });
  console.log(response.choices[0].message.content);
}

main();
```

Tracing is fire-and-forget by default so your app latency is not affected. Each request sends model, messages, response text, and latency to EvalsHub.

### Options

You can pass options instead of (or in addition to) environment variables:

```javascript
const openai = wrapOpenAI(new OpenAI(), {
  apiKey: process.env.EVALSHUB_API_KEY,
  projectId: process.env.EVALSHUB_PROJECT_ID,
  baseUrl: "https://evalshub.ai",
  flush: false,  // set true to await the ingest request before resolving
});
```

## License

MIT
