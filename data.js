// id | logo | name | category | publisher | surface | role | summary | qualification | primary source
const records = `
codex|codex.svg|Codex CLI|agent|OpenAI|Terminal|Repository work|Inspects a codebase, edits files, and runs commands from your terminal.|Review proposed changes and configure approval and sandbox settings before use.|https://developers.openai.com/codex/cli
claude-code|claudecode.svg|Claude Code|agent|Anthropic|Terminal and editor|Repository work|Works across a codebase from the terminal and supports extensibility through MCP and skills.|Tool access is controlled by permissions. Review approvals before granting write access.|https://code.claude.com/docs/en/overview
gemini-cli|geminicli.svg|Gemini CLI|agent|Google|Terminal|Repository work|An open-source terminal agent with built-in tools, extensions, and support for MCP servers.|Available capabilities depend on configuration and the selected authentication method.|https://geminicli.com/docs/
aider|aider.png|Aider|agent|Aider contributors|Terminal|Git-aware editing|Pairs with you in a local Git repository and can create commits for edits.|Model access and cost depend on the backend you configure.|https://aider.chat/docs/
cursor|cursor.svg|Cursor Agent|agent|Cursor|Editor|Repository work|Explores a codebase and makes changes from an editor chat interface.|Tool behavior depends on the selected mode and workspace settings.|https://cursor.com/docs/agent/overview
copilot|githubcopilot.svg|GitHub Copilot CLI|agent|GitHub|Terminal|Repository work|Provides a terminal coding agent that can call configured MCP tools.|Availability depends on account and organization settings.|https://docs.github.com/en/copilot/how-tos/copilot-cli
gpt-mini|openai.svg|GPT-5 mini|model|OpenAI|Hosted API|Text generation|A smaller GPT-5 model intended for well-defined tasks and precise prompts.|The cited model page is the authority for supported endpoints and pricing.|https://developers.openai.com/api/docs/models/gpt-5-mini
gemini-flash|gemini.svg|Gemini 2.5 Flash|model|Google|Hosted API|Multimodal input|A Gemini model for low-latency, high-volume workloads with multimodal inputs.|Check the model page for current availability and lifecycle information.|https://ai.google.dev/gemini-api/docs/models
qwen|qwen.svg|Qwen3-8B|model|Qwen|Downloadable weights|Text generation|An open-weight Qwen3 checkpoint with thinking and non-thinking modes.|Local memory requirements vary with quantization, context length, and runtime.|https://huggingface.co/Qwen/Qwen3-8B
deepseek|deepseek.svg|DeepSeek-R1|model|DeepSeek|Downloadable weights|Reasoning|A reasoning model released alongside smaller distilled checkpoints.|Distilled models are separate checkpoints. Check the individual model card.|https://github.com/deepseek-ai/DeepSeek-R1
llama|meta.svg|Llama 3.3 70B Instruct|model|Meta|Downloadable weights|Text generation|A multilingual instruction-tuned text model in the Llama family.|Subject to Meta's Llama license and acceptable use policy.|https://huggingface.co/meta-llama/Llama-3.3-70B-Instruct
ollama|ollama.svg|Ollama|tool|Ollama|Local runtime|Model serving|Runs supported local models and exposes a local HTTP API for applications.|Performance and model fit depend on local hardware and quantization.|https://docs.ollama.com/
llama-cpp|llama-cpp.svg|llama.cpp|tool|ggml-org|Local runtime|Model serving|Provides C and C++ model inference with GGUF support and multiple hardware backends.|Use a compatible checkpoint and backend for your machine.|https://github.com/ggml-org/llama.cpp
playwright|playwright.svg|Playwright|tool|Microsoft|Test library|Browser testing|Automates Chromium, Firefox, and WebKit through a browser testing library.|Local browser binaries must match the installed Playwright version.|https://playwright.dev/docs/intro
vscode|vscode.svg|Visual Studio Code|tool|Microsoft|Editor|Workspace|An editor that can expose configured MCP tools to its agent features.|Review server trust prompts and workspace-level settings.|https://code.visualstudio.com/docs/copilot/chat/mcp-servers
inspector|mcp.svg|MCP Inspector|tool|Model Context Protocol|Development utility|Protocol debugging|An interactive utility for inspecting and testing MCP servers.|Keep local debugging interfaces private and treat server output as untrusted data.|https://modelcontextprotocol.io/docs/tools/inspector
context7|context7.svg|Context7|mcp|Upstash|Remote or local server|Documentation retrieval|Provides library documentation and examples to compatible AI tools over MCP.|Check that returned documentation matches the version used by your project.|https://github.com/upstash/context7
github-mcp|github.svg|GitHub MCP Server|mcp|GitHub|Remote or local server|Repository access|Exposes supported GitHub operations such as issue, pull request, and repository actions.|Use the smallest available toolset and permissions for the task.|https://github.com/github/github-mcp-server
playwright-mcp|playwright.svg|Playwright MCP|mcp|Microsoft|Local server|Browser interaction|Makes browser operations available to agents, including actions based on accessibility snapshots.|Browser actions can affect signed-in state. Use an isolated profile for evaluation.|https://github.com/microsoft/playwright-mcp
filesystem|mcp.svg|Filesystem MCP|mcp|Model Context Protocol|Local server|File access|A reference server for reading and writing within allowed directories.|Limit allowed directories to the workspace required for the task.|https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem
fetch|mcp.svg|Fetch MCP|mcp|Model Context Protocol|Local server|Web retrieval|Fetches web pages and converts content into a readable format for clients.|Retrieved pages are external input and may contain misleading instructions.|https://github.com/modelcontextprotocol/servers/tree/main/src/fetch
skill-format|agentskills.svg|Agent Skills|skill|Agent Skills contributors|Open specification|Portable instructions|Defines a skill directory with SKILL.md and optional scripts, references, or assets.|Host support and skill installation procedures vary across clients.|https://agentskills.io/specification
frontend|anthropic.svg|Frontend Design|skill|Anthropic|Skill package|Interface design|Provides structured guidance for designing distinctive frontend interfaces.|Review bundled instructions before installing any third-party skill.|https://github.com/anthropics/skills/tree/main/skills/frontend-design
hf-skills|huggingface.svg|Hugging Face Skills|skill|Hugging Face|Skill collection|Model workflows|Supplies task-specific instructions for Hub and machine-learning workflows.|Inspect each skill for prerequisites and any external actions it may request.|https://huggingface.co/docs/hub/agents-skills
mcp|mcp.svg|Model Context Protocol|integration|Model Context Protocol|Open specification|Tool interoperability|Defines how a host and its clients communicate with servers that expose tools, resources, or prompts.|Host features and permitted capabilities vary by implementation.|https://modelcontextprotocol.io/docs/learn/architecture
hf-hub|huggingface.svg|Hugging Face Hub|integration|Hugging Face|Web platform|Model distribution|Hosts model repositories, datasets, and Spaces, with documentation for agent integrations.|Individual repositories may have access gates and different licenses.|https://huggingface.co/docs/hub/index
`.trim().split('\n');

export const checked = '2026-12-15';
export const categories = {
  all: 'All entries', model: 'Models', agent: 'Coding agents', tool: 'Dev tools',
  mcp: 'MCP servers', skill: 'Skills', integration: 'Integrations'
};

export const entries = records.map(record => {
  const [id, logo, name, category, publisher, surface, role, summary, caveat, source] = record.split('|');
  return { id, logo, name, category, publisher, surface, role, summary, caveat, source };
});

export const links = [
  ['mcp','codex','Client supports MCP','https://developers.openai.com/codex/mcp'],
  ['mcp','claude-code','Client supports MCP','https://code.claude.com/docs/en/mcp'],
  ['mcp','gemini-cli','Client supports MCP','https://geminicli.com/docs/tools/mcp-server/'],
  ['mcp','copilot','Client supports MCP','https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers'],
  ['mcp','cursor','Client supports MCP','https://cursor.com/docs/context/mcp'],
  ['mcp','vscode','Editor supports MCP','https://code.visualstudio.com/docs/copilot/chat/mcp-servers'],
  ['mcp','context7','Server implements MCP'], ['mcp','github-mcp','Server implements MCP'],
  ['mcp','filesystem','Reference MCP server'], ['mcp','fetch','Reference MCP server'],
  ['mcp','playwright-mcp','Server implements MCP'], ['mcp','inspector','Inspects MCP servers'],
  ['playwright','playwright-mcp','Browser automation provided by Playwright'],
  ['skill-format','frontend','Uses the SKILL.md format'], ['skill-format','hf-skills','Implements the skills format'],
  ['skill-format','gemini-cli','Client supports Agent Skills','https://geminicli.com/docs/cli/skills/'],
  ['skill-format','claude-code','Client supports Agent Skills','https://code.claude.com/docs/en/skills'],
  ['skill-format','codex','Client supports Agent Skills','https://developers.openai.com/codex/skills'],
  ['hf-hub','hf-skills','Provides Hub workflows'], ['hf-hub','qwen','Hosts checkpoint'],
  ['hf-hub','llama','Hosts checkpoint'], ['qwen','ollama','Available as a local model','https://ollama.com/library/qwen3'],
  ['deepseek','ollama','Available as a local model','https://ollama.com/library/deepseek-r1'],
  ['aider','ollama','Supports the Ollama provider','https://aider.chat/docs/llms/ollama.html']
].map(([from,to,label,source]) => ({from,to,label,source:source || entries.find(e=>e.id===to).source}));

export const routes = {
  browser: {name:'Test a web app', note:'Pair repeatable browser tests with guided browser interaction. Keep test credentials isolated.', steps:[['playwright','Write the regression suite'],['playwright-mcp','Inspect an unfamiliar browser flow'],['mcp','Connect the browser tool to a client']]},
  local: {name:'Run a model locally', note:'Select a checkpoint, pick a compatible runtime, and evaluate on your own hardware.', steps:[['hf-hub','Locate a checkpoint and read its license'],['qwen','Review the checkpoint and fit'],['ollama','Choose the local runtime']]},
  docs: {name:'Work from current docs', note:'Use a coding client and a documentation server. Verify snippets against your pinned dependency version.', steps:[['codex','Open the repository in a coding client'],['mcp','Check the client’s connection settings'],['context7','Retrieve the library documentation']]},
  skills: {name:'Package reusable guidance', note:'Document the workflow, review included scripts, and verify how your client discovers skills.', steps:[['skill-format','Read the portable format'],['frontend','Study a published skill'],['claude-code','Check how the client loads skills']]}
};
