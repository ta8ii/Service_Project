import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model } from 'mongoose';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ChangePasswordDto, UpdateProfileDto } from './dto/update-profile.dto';
import { User, UserDocument } from './schemas/user.schema';

const BCRYPT_ROUNDS = 10;
const PROFILE_FIELDS = ['studentId', 'faculty', 'major', 'year', 'phone', 'bio'] as const;

// Trims strings and drops empty values, so "" never ends up in the database
function clean<T extends object>(fields: T) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    const v = typeof value === 'string' ? value.trim() : value;
    if (v !== '' && v !== null && v !== undefined) out[key] = v;
  }
  return out;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly jwtService: JwtService,
  ) {}

  // Seed: create a default admin if there is none.
  // Online, set ADMIN_PASSWORD: the default one is public because it is in this code.
  async onModuleInit() {
    const password = process.env.ADMIN_PASSWORD;

    if (await this.userModel.exists({ role: 'admin' })) {
      if (!password) return;
      // The admin may have been created earlier with another password
      const admin = await this.userModel.findOne({ email: 'admin@campus.edu', role: 'admin' });
      if (!admin || (await bcrypt.compare(password, admin.passwordHash))) return;
      admin.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await admin.save();
      this.logger.log('Admin password updated from ADMIN_PASSWORD');
      return;
    }

    await this.userModel.create({
      name: 'Admin',
      email: 'admin@campus.edu',
      passwordHash: await bcrypt.hash(password || 'Admin123!', BCRYPT_ROUNDS),
      role: 'admin',
    });
    this.logger.log('Seeded admin user: admin@campus.edu');
  }

  async register(dto: RegisterDto) {
    const { password, ...fields } = dto;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      // role is not in the DTO (whitelist), so a new account is always a student
      const user = await this.userModel.create({ ...clean(fields), passwordHash });
      return this.buildAuthResponse(user);
    } catch (error: any) {
      // 11000 = MongoDB duplicate key (the unique email index)
      if (error.code === 11000) throw new ConflictException('Email already exists');
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return this.buildAuthResponse(user);
  }

  async findAllUsers() {
    const users = await this.userModel.find().sort({ createdAt: -1 }).limit(500);
    return users.map((user) => this.toPublicUser(user));
  }

  async me(userId: string) {
    return this.toPublicUser(await this.findUser(userId));
  }

  // Name and student fields. An empty value removes the field.
  // A new token is returned, because the name is inside the token.
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.findUser(userId);
    if (dto.name !== undefined) user.name = dto.name.trim();
    for (const key of PROFILE_FIELDS) {
      const value = dto[key];
      if (value === undefined) continue; // not sent: keep it
      const v = typeof value === 'string' ? value.trim() : value;
      user.set(key, v === '' || v === null ? undefined : v);
    }
    await user.save();
    return this.buildAuthResponse(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.findUser(userId);
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is wrong');
    }
    user.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await user.save();
    return { message: 'Password changed' };
  }

  private async findUser(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async buildAuthResponse(user: UserDocument) {
    const publicUser = this.toPublicUser(user);
    const { id, name, email, role } = publicUser;
    const accessToken = await this.jwtService.signAsync({ sub: id, name, email, role });
    return { accessToken, user: publicUser };
  }

  private toPublicUser(user: UserDocument) {
    return {
      id: user.id as string,
      name: user.name,
      email: user.email,
      role: user.role,
      studentId: user.studentId ?? null,
      faculty: user.faculty ?? null,
      major: user.major ?? null,
      year: user.year ?? null,
      phone: user.phone ?? null,
      bio: user.bio ?? null,
      createdAt: user.createdAt ?? null,
    };
  }
}
