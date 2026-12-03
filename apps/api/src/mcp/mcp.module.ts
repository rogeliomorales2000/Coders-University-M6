import { Module } from '@nestjs/common';
import {
  CreateMcpServerUseCase,
  DeleteMcpServerUseCase,
  GetMcpServerUseCase,
  ListMcpServersUseCase,
  UpdateMcpServerUseCase,
} from './application/use-cases/mcp-server.use-cases.js';
import { TestMcpConnectionUseCase } from './application/use-cases/test-mcp-connection.use-case.js';
import { CallMcpToolUseCase } from './application/use-cases/call-mcp-tool.use-case.js';
import {
  CALL_MCP_TOOL_USE_CASE,
  CREATE_MCP_SERVER_USE_CASE,
  DELETE_MCP_SERVER_USE_CASE,
  GET_MCP_SERVER_USE_CASE,
  LIST_MCP_SERVERS_USE_CASE,
  TEST_MCP_CONNECTION_USE_CASE,
  UPDATE_MCP_SERVER_USE_CASE,
} from './application/use-cases/tokens.js';
import { CREDENTIAL_CIPHER } from './domain/credential-cipher.js';
import { MCP_CLIENT } from './domain/mcp-client.js';
import { MCP_SERVER_REPOSITORY } from './domain/mcp-server.repository.js';
import {
  AesGcmCredentialCipher,
  requireEncryptionKey,
} from './infrastructure/aes-gcm-credential-cipher.js';
import { PrismaMcpServerRepository } from './infrastructure/prisma-mcp-server.repository.js';
import { SdkMcpClient } from './infrastructure/sdk-mcp-client.js';
import { McpServersController } from './interface/http/mcp-servers.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [McpServersController],
  providers: [
    {
      provide: CREDENTIAL_CIPHER,
      useFactory: () => new AesGcmCredentialCipher(requireEncryptionKey()),
    },
    { provide: MCP_CLIENT, useClass: SdkMcpClient },
    { provide: MCP_SERVER_REPOSITORY, useClass: PrismaMcpServerRepository },
    {
      provide: CREATE_MCP_SERVER_USE_CASE,
      useFactory: (
        repository: PrismaMcpServerRepository,
        cipher: AesGcmCredentialCipher,
      ) => new CreateMcpServerUseCase(repository, cipher),
      inject: [MCP_SERVER_REPOSITORY, CREDENTIAL_CIPHER],
    },
    {
      provide: LIST_MCP_SERVERS_USE_CASE,
      useFactory: (repository: PrismaMcpServerRepository) =>
        new ListMcpServersUseCase(repository),
      inject: [MCP_SERVER_REPOSITORY],
    },
    {
      provide: GET_MCP_SERVER_USE_CASE,
      useFactory: (repository: PrismaMcpServerRepository) =>
        new GetMcpServerUseCase(repository),
      inject: [MCP_SERVER_REPOSITORY],
    },
    {
      provide: UPDATE_MCP_SERVER_USE_CASE,
      useFactory: (
        repository: PrismaMcpServerRepository,
        cipher: AesGcmCredentialCipher,
      ) => new UpdateMcpServerUseCase(repository, cipher),
      inject: [MCP_SERVER_REPOSITORY, CREDENTIAL_CIPHER],
    },
    {
      provide: DELETE_MCP_SERVER_USE_CASE,
      useFactory: (repository: PrismaMcpServerRepository) =>
        new DeleteMcpServerUseCase(repository),
      inject: [MCP_SERVER_REPOSITORY],
    },
    {
      provide: TEST_MCP_CONNECTION_USE_CASE,
      useFactory: (
        repository: PrismaMcpServerRepository,
        cipher: AesGcmCredentialCipher,
        client: SdkMcpClient,
      ) => new TestMcpConnectionUseCase(repository, cipher, client),
      inject: [MCP_SERVER_REPOSITORY, CREDENTIAL_CIPHER, MCP_CLIENT],
    },
    {
      provide: CALL_MCP_TOOL_USE_CASE,
      useFactory: (
        repository: PrismaMcpServerRepository,
        cipher: AesGcmCredentialCipher,
        client: SdkMcpClient,
      ) => new CallMcpToolUseCase(repository, cipher, client),
      inject: [MCP_SERVER_REPOSITORY, CREDENTIAL_CIPHER, MCP_CLIENT],
    },
  ],
  exports: [MCP_SERVER_REPOSITORY, MCP_CLIENT, CREDENTIAL_CIPHER],
})
export class McpModule {}
