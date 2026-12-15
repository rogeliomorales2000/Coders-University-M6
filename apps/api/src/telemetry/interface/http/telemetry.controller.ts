import { Controller, Get } from '@nestjs/common';
import { AgentTelemetryService } from '../../application/agent-telemetry.service.js';

@Controller('agents/telemetry')
export class TelemetryController {
  constructor(private readonly telemetry: AgentTelemetryService) {}

  @Get('snapshot')
  async snapshot() {
    return this.telemetry.getSnapshot();
  }
}
