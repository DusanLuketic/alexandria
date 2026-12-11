import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { resolveDataRoot } from '../dataRoot.ts'
import { createAlexandriaServer } from './alexandriaServer'

try {
  await createAlexandriaServer(resolveDataRoot()).connect(new StdioServerTransport())
} catch (error) {
  console.error('The Alexandria MCP server did not start:', error)
  process.exit(1)
}
