import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  AgentConfigNotFoundError,
  AgentConfigVersionConflictError,
  AgentNameConflictError,
  AgentNotFoundError,
} from '../agents/domain/agent.errors.js';
import {
  AgentInactiveError,
  AgentWithoutActiveConfigError,
  ChatModelError,
  ChatModelUnavailableError,
  ConversationBusyError,
  ConversationNotFoundError,
  NoEligibleAgentError,
} from '../chat/domain/chat.errors.js';
import {
  McpConnectionError,
  McpServerNameConflictError,
  McpServerNotFoundError,
} from '../mcp/domain/mcp-server.errors.js';
import {
  EmailAlreadyInUseError,
  InvalidCredentialsError,
} from '../auth/domain/auth.errors.js';
import {
  ApiKeyAlreadyRevokedError,
  ApiKeyLimitExceededError,
  ApiKeyNotFoundError,
} from '../api-keys/domain/api-key.errors.js';

const STATUS_BY_ERROR = new Map<unknown, number>([
  [AgentNotFoundError, HttpStatus.NOT_FOUND],
  [AgentConfigNotFoundError, HttpStatus.NOT_FOUND],
  [ConversationNotFoundError, HttpStatus.NOT_FOUND],
  [McpServerNotFoundError, HttpStatus.NOT_FOUND],
  [ApiKeyNotFoundError, HttpStatus.NOT_FOUND],
  [NoEligibleAgentError, HttpStatus.NOT_FOUND],
  [EmailAlreadyInUseError, HttpStatus.CONFLICT],
  [InvalidCredentialsError, HttpStatus.UNAUTHORIZED],
  [AgentNameConflictError, HttpStatus.CONFLICT],
  [McpServerNameConflictError, HttpStatus.CONFLICT],
  [AgentConfigVersionConflictError, HttpStatus.CONFLICT],
  [AgentInactiveError, HttpStatus.CONFLICT],
  [AgentWithoutActiveConfigError, HttpStatus.CONFLICT],
  [ConversationBusyError, HttpStatus.CONFLICT],
  [ApiKeyAlreadyRevokedError, HttpStatus.CONFLICT],
  [ApiKeyLimitExceededError, HttpStatus.CONFLICT],
  [ChatModelUnavailableError, HttpStatus.SERVICE_UNAVAILABLE],
  [ChatModelError, HttpStatus.BAD_GATEWAY],
  [McpConnectionError, HttpStatus.BAD_GATEWAY],
]);

const MESSAGE_BY_STATUS: Record<number, string> = {
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.BAD_GATEWAY]: 'Bad Gateway',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'Service Unavailable',
};

@Catch(
  AgentNotFoundError,
  AgentConfigNotFoundError,
  ConversationNotFoundError,
  AgentNameConflictError,
  AgentConfigVersionConflictError,
  AgentInactiveError,
  AgentWithoutActiveConfigError,
  ConversationBusyError,
  ChatModelUnavailableError,
  ChatModelError,
  McpServerNotFoundError,
  McpServerNameConflictError,
  McpConnectionError,
  EmailAlreadyInUseError,
  InvalidCredentialsError,
  ApiKeyNotFoundError,
  ApiKeyAlreadyRevokedError,
  ApiKeyLimitExceededError,
  NoEligibleAgentError,
)
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: Error, host: ArgumentsHost) {
    const status =
      STATUS_BY_ERROR.get(exception.constructor) ??
      HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      this.logger.error(exception.message, exception.stack);
    }

    const response = host.switchToHttp().getResponse<Response>();

    response.status(status).json({
      statusCode: status,
      message: [exception.message],
      error: MESSAGE_BY_STATUS[status] ?? 'Internal Server Error',
    });
  }
}
