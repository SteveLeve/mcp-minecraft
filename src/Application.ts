import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ServerManager } from "./ServerManager.js";
import { ProtocolHandler } from "./ProtocolHandler.js";
import { MCPHandler } from "./MCPHandler.js";
import path from 'path';

interface ApplicationConfig {
  serverJarPath: string;
}

export class Application {
  private serverManager: ServerManager;
  private protocolHandler: ProtocolHandler;
  private mcpHandler: MCPHandler;
  private transport: StdioServerTransport | null = null;

  constructor(config: ApplicationConfig) {
    const serverPath = path.resolve(config.serverJarPath);
    
    // Initialize with config from CLI
    this.serverManager = new ServerManager({
      maxPlayers: 10,
      port: 25565,
      serverJarPath: serverPath,
      memoryAllocation: '2G',
      username: 'MCPBot',
      version: '1.21'
    });

    this.protocolHandler = new ProtocolHandler({
      host: 'localhost',
      port: 25565,
      username: 'MCPBot',
      version: '1.21'
    });

    this.mcpHandler = new MCPHandler(this.protocolHandler);

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.serverManager.on('log', (message: string) => {
      process.stderr.write(`[ServerManager] ${message}\n`);
    });

    this.serverManager.on('error', (error: Error) => {
      process.stderr.write(`[ServerManager] Error: ${error.message}\n`);
    });

    this.protocolHandler.on('chat', ({ username, message }: { username: string; message: string }) => {
      process.stderr.write(`[Chat] <${username}> ${message}\n`);
    });

    this.protocolHandler.on('error', (error: Error) => {
      process.stderr.write(`[ProtocolHandler] Error: ${error.message}\n`);
    });
  }

  public async start(): Promise<void> {
    // Start MCP server first - use only stdout for MCP communication
    this.transport = new StdioServerTransport();
    await this.mcpHandler.getServer().connect(this.transport);

    // Start Minecraft server
    await this.serverManager.start();

    // Wait a bit for the server to initialize
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Connect bot
    await this.protocolHandler.connect();
  }

  public async stop(): Promise<void> {
    // Close MCP transport
    if (this.mcpHandler && this.transport) {
      try {
        await this.mcpHandler.getServer().close();
      } catch {
        // ignore close errors
      }
      this.transport = null;
    }

    // Disconnect bot
    await this.protocolHandler.disconnect();

    // Stop Minecraft server
    await this.serverManager.stop();
  }
}
