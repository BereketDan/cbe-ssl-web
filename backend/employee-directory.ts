import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Headers, Injectable, Logger, NotFoundException, Param, Patch, Post, Query, ServiceUnavailableException, UnauthorizedException, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { AuthService } from './auth-service';
import { isEmployeeRecordId } from '../lib/employee-record';

type NameUpdate = { revision: string; firstName: string; middleName: string | null; lastName: string };

@Injectable()
export class EmployeeDirectory implements OnModuleDestroy {
  private readonly logger = new Logger(EmployeeDirectory.name);
  private readonly tenant = process.env.ERP_TENANT_ID?.trim();
  private readonly pool = process.env.ERP_DATABASE_URL
    ? new Pool({ connectionString: process.env.ERP_DATABASE_URL, max: 5, connectionTimeoutMillis: 3000, statement_timeout: 5000 })
    : undefined;

  constructor() {
    this.pool?.on('error', () => this.logger.warn('An idle ERP database connection closed.'));
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }

  async list(subject: string, search: string, department: string, page: number) {
    return this.read('SELECT erp.employee_directory($1::uuid, $2::text, $3::text, $4::text, $5::integer) AS payload',
      [subject, search, department, page]);
  }

  async profile(subject: string, employeeId: string) {
    const profile = await this.read('SELECT erp.employee_profile($1::uuid, $2::text, $3::uuid) AS payload', [subject, employeeId]);
    if (profile === null) throw new NotFoundException('Employee record not found.');
    return profile;
  }

  async name(subject: string, employeeId: string, update?: NameUpdate) {
    const payload = await this.read(
      'SELECT erp.employee_name_edit($1::uuid, $2::text, $3::uuid, $4::uuid, $5::text, $6::text, $7::text) AS payload',
      [subject, employeeId, update?.revision ?? null, update?.firstName ?? null, update?.middleName ?? null, update?.lastName ?? null],
    );
    if (payload === null) throw new NotFoundException('Employee record not found.');
    if (payload.conflict) throw new ConflictException('Employee name has changed.');
    return payload;
  }

  async onboarding(subject: string, submission?: Record<string, string>) {
    return this.read('SELECT erp.employee_onboarding($1::uuid, $2::text, $3::jsonb) AS payload',
      [subject, submission ? JSON.stringify(submission) : null]);
  }

  private async read(query: string, values: (string | number | null)[]) {
    if (!this.pool || !this.tenant || !isEmployeeRecordId(this.tenant)) {
      throw new ServiceUnavailableException('Employee records are unavailable.');
    }
    try {
      const result = await this.pool.query(query, [this.tenant, ...values]);
      return result.rows[0].payload;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '42501') throw new ForbiddenException('Workforce access denied.');
      if (['22023', '22P02', '22007', '22008', '22001', '23502', '23514'].includes(code ?? '')) {
        throw new BadRequestException('Invalid request parameters.');
      }
      if (code === '23505') throw new ConflictException('Staff ID or work email is already in use.');
      this.logger.warn('An ERP employee query failed.');
      throw new ServiceUnavailableException('Employee records are unavailable.');
    }
  }
}

function textFilter(value: unknown, maximum: number) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > maximum || value.includes('\0')) {
    throw new BadRequestException('Invalid directory filters.');
  }
  return value.trim();
}

function namePart(value: unknown, required: true): string;
function namePart(value: unknown, required: false): string | null;
function namePart(value: unknown, required: boolean) {
  if (!required && value === null) return null;
  if (typeof value !== 'string' || /\p{Cc}/u.test(value)) throw new BadRequestException('Invalid employee name.');
  const name = value.trim();
  if ((required && !name) || name.length > 100) throw new BadRequestException('Invalid employee name.');
  return name || null;
}

@Controller('erp/employees')
export class EmployeeDirectoryController {
  constructor(private readonly auth: AuthService, private readonly directory: EmployeeDirectory) {}

  @Get()
  async list(@Headers('authorization') authorization: string | undefined, @Query('q') q: unknown,
    @Query('department') department: unknown, @Query('page') page: unknown) {
    const user = await this.requireUser(authorization);
    if (page !== undefined && (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) {
      throw new BadRequestException('Invalid directory page.');
    }
    return this.directory.list(user.id, textFilter(q, 120), textFilter(department, 160), Number(page ?? 1));
  }

  @Get(':employeeId')
  async profile(@Headers('authorization') authorization: string | undefined, @Param('employeeId') employeeId: string) {
    const user = await this.requireUser(authorization);
    if (!isEmployeeRecordId(employeeId)) throw new BadRequestException('Invalid employee ID.');
    return this.directory.profile(user.id, employeeId);
  }

  @Get('onboarding/options')
  async onboardingOptions(@Headers('authorization') authorization: string | undefined) {
    const user = await this.requireUser(authorization);
    return this.directory.onboarding(user.id);
  }

  @Post()
  async onboard(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    const user = await this.requireUser(authorization);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Invalid employee input.');
    const fields = { subsidiary: 36, branch: 36, position: 36, grade: 36, staffId: 10, firstName: 100,
      middleName: 100, lastName: 100, sex: 24, workEmail: 254, employmentType: 16, startDate: 10, contractEnd: 10 };
    const input = body as Record<string, unknown>;
    const submission: Record<string, string> = {};
    for (const [key, limit] of Object.entries(fields)) {
      const value = input[key] ?? (key === 'middleName' || key === 'contractEnd' ? '' : undefined);
      if (typeof value !== 'string' || value.length > limit || /\p{Cc}/u.test(value)) {
        throw new BadRequestException('Invalid employee input.');
      }
      submission[key] = value.trim();
    }
    submission.staffId = submission.staffId.toUpperCase();
    return this.directory.onboarding(user.id, submission);
  }

  @Get(':employeeId/name')
  async name(@Headers('authorization') authorization: string | undefined, @Param('employeeId') employeeId: string) {
    const user = await this.requireUser(authorization);
    if (!isEmployeeRecordId(employeeId)) throw new BadRequestException('Invalid employee ID.');
    return this.directory.name(user.id, employeeId);
  }

  @Patch(':employeeId/name')
  async updateName(@Headers('authorization') authorization: string | undefined, @Param('employeeId') employeeId: string,
    @Body() body: Partial<NameUpdate> | null) {
    const user = await this.requireUser(authorization);
    if (!isEmployeeRecordId(employeeId) || !body || typeof body !== 'object' || Array.isArray(body)
      || typeof body.revision !== 'string' || !isEmployeeRecordId(body.revision)
      || Object.keys(body).some(key => !['revision', 'firstName', 'middleName', 'lastName'].includes(key))) {
      throw new BadRequestException('Invalid employee name update.');
    }
    return this.directory.name(user.id, employeeId, {
      revision: body.revision,
      firstName: namePart(body.firstName, true),
      middleName: namePart(body.middleName ?? null, false),
      lastName: namePart(body.lastName, true),
    });
  }

  private async requireUser(authorization?: string) {
    const token = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(authorization ?? '')?.[1];
    const user = await this.auth.sessionUser(token);
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
