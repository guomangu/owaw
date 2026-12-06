import { join } from 'node:path'
import { writeJsonFile } from '../fs-util.mjs'

export const MCP_FILE = '.mcp.json'

/** `realstack mcp configure` : écrit .mcp.json pointant vers l'endpoint MCP du serveur. */
export async function mcpConfigureCommand({ cwd = process.cwd(), baseUrl }) {
  const url = `${baseUrl.replace(/\/$/, '')}/api/v1/mcp`
  const config = {
    mcpServers: {
      realstack: { type: 'http', url },
    },
  }
  const path = join(cwd, MCP_FILE)
  await writeJsonFile(path, config)
  return { path, url }
}
