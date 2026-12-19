import {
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
import { User, UserDocument } from './schemas/user.schema';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly jwtService: JwtService,
  ) {}

  // Seed: create a default admin if there is none
  async onModuleInit() {
    if (await this.userModel.exists({ role: 'admin' })) return;
    await this.userModel.create({
      name: 'Admin',
      email: 'admin@campus.edu',
      passwordHash: await bcrypt.hash('Admin123!', BCRYPT_ROUNDS),
      role: 'admin',
    });
    this.logger.log('Seeded admin user: admin@campus.edu / Admin123!');
  }

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const user = await this.userModel.create({
        name: dto.name,
        email: dto.email,
        passwordHash,
      });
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

  async me(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return this.toPublicUser(user);
  }

  private async buildAuthResponse(user: UserDocument) {
    const publicUser = this.toPublicUser(user);
    const { id, name, email, role } = publicUser;
    const accessToken = await this.jwtService.signAsync({ sub: id, name, email, role });
    return { accessToken, user: publicUser };
  }

  private toPublicUser(user: UserDocument) {
    return { id: user.id as string, name: user.name, email: user.email, role: user.role };
  }
}
