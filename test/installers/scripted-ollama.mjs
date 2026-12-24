// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import http from 'node:http';

export const MODEL = 'scripted:7b';
export const PAGE = 'https://example.com/';
const QUOTE = 'This domain is for use in documentation examples';

const produced = () => ({
  agent: 'scripted',
  agent_version: '0',
  created_at: new Date().toISOString(),
});

const brief = () => ({
  account_id: 'example.com',
  sources: [
    {
      id: 's1',
      title: 'Example Domain',
      origin: 'web',
      url: PAGE,
      retrieved_at: new Date().toISOString(),
    },
  ],
  claims: [{ id: 'c1', text: QUOTE, source_ids: ['s1'], quote: QUOTE }],
  unknowns: [],
  produced_by: produced(),
});

/** The writer's instructions name the contact to write to. */
const draft = (messages) => ({
  id: 'draft',
  account_id: 'example.com',
  contact_id: JSON.stringify(messages).match(/contact_id=([\w-]+)/)?.[1],
  channel: 'email',
  subject: 'Documentation examples',
  body: 'Your domain is for use in documentation examples.',
  claim_ids: ['c1'],
  produced_by: produced(),
});

function reply({ messages, tools = [] }) {
  const names = tools.map((tool) => tool.function.name);
  const url = names.includes('fetch_url') ? PAGE : 'https://www.camel-ai.org';
  if (names.length && !messages.some(({ role }) => role === 'tool'))
    return {
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: 'call_1',
          type: 'function',
          function: {
            name: names.includes('fetch_url') ? 'fetch_url' : names[0],
            arguments: JSON.stringify({ url }),
          },
        },
      ],
    };
  if (names.includes('fetch_url'))
    return { role: 'assistant', content: JSON.stringify(brief()) };
  return {
    role: 'assistant',
    content: names.length
      ? 'Tool execution completed successfully!'
      : JSON.stringify(draft(messages)),
  };
}

/** Answers on Ollama's address as Ollama does, with fixed replies. */
export function startScriptedOllama() {
  const server = http.createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    if (request.url === '/api/tags')
      return response.end(JSON.stringify({ models: [{ name: MODEL }] }));
    let text = '';
    for await (const part of request) text += part;
    const message = reply(JSON.parse(text));
    response.end(
      JSON.stringify({
        id: 'scripted',
        object: 'chat.completion',
        created: 1,
        model: MODEL,
        choices: [
          {
            index: 0,
            message,
            finish_reason: message.tool_calls ? 'tool_calls' : 'stop',
          },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      })
    );
  });
  return new Promise((resolve) =>
    server.listen(11434, '127.0.0.1', () => resolve(server))
  );
}
