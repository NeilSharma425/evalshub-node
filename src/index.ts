export interface EvalsHubOptions {
  apiKey?: string
  projectId?: string
  baseUrl?: string
  /** If true, await the ingest request before resolving (default: false, fire-and-forget) */
  flush?: boolean
}

const defaultBaseUrl = 'https://evalshub.ai'

function getIngestUrl(baseUrl: string): string {
  const url = baseUrl.replace(/\/$/, '')
  return url + '/api/sdk/ingest'
}

function sendIngest(
  baseUrl: string,
  apiKey: string,
  payload: Record<string, unknown>,
  flush: boolean
): void | Promise<void> {
  const url = getIngestUrl(baseUrl)
  const promise = fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  }).then(() => {}).catch((err) => {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[evalshub] Ingest failed:', err)
    }
  })
  return flush ? promise : undefined
}

type CreateParams = Record<string, unknown> & { model?: string; messages?: unknown[] }
type CreateResult = { choices?: Array<{ message?: { content?: string } }> }

/**
 * Wraps an OpenAI client so that each chat.completions.create call is traced to EvalsHub.
 * Options can be omitted and read from env: EVALSHUB_API_KEY, EVALSHUB_PROJECT_ID, EVALSHUB_BASE_URL.
 */
export function wrapOpenAI<T extends { chat: { completions: { create: (params: CreateParams) => Promise<CreateResult> } } }>(
  client: T,
  options?: EvalsHubOptions
): T {
  const apiKey: string | undefined = options?.apiKey ?? (typeof process !== 'undefined' ? process.env?.EVALSHUB_API_KEY : undefined)
  const projectId: string | undefined = options?.projectId ?? (typeof process !== 'undefined' ? process.env?.EVALSHUB_PROJECT_ID : undefined)
  const baseUrl: string = options?.baseUrl ?? (typeof process !== 'undefined' ? process.env?.EVALSHUB_BASE_URL : undefined) ?? defaultBaseUrl
  const flush = options?.flush ?? false

  const originalCreate = client.chat.completions.create.bind(client.chat.completions)

  const wrappedCreate = async (params: CreateParams): Promise<CreateResult> => {
    const start = Date.now()
    const result = await originalCreate(params)
    const latencyMs = Date.now() - start

    if (apiKey && projectId) {
      const responseText =
        result?.choices?.[0]?.message?.content != null
          ? String(result.choices[0].message.content)
          : ''
      const payload = {
        projectId,
        model: params?.model ?? '',
        messages: params?.messages ?? [],
        response: responseText,
        latencyMs,
      }
      const send = sendIngest(baseUrl, apiKey, payload, flush)
      if (flush && send) await send
    }

    return result
  }

  const wrappedCompletions = {
    ...client.chat.completions,
    create: wrappedCreate,
  }

  const wrappedChat = {
    ...client.chat,
    completions: wrappedCompletions,
  }

  return {
    ...client,
    chat: wrappedChat,
  } as T
}
