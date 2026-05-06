import {
  ConflictException, UnauthorizedException,
  BadRequestException, NotFoundException, ForbiddenException,
} from '@nestjs/common';


export class EmailAlreadyExistsException extends ConflictException {
  constructor() {
    super({
      statusCode: 409,
      error: 'EMAIL_ALREADY_EXISTS',
      message: 'This email address is already registered.',
    });
  }
}


export class InvalidCredentialsException extends UnauthorizedException {
  constructor() {
    super({
      statusCode: 401,
      error: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect.',
    });
  }
}

export class AccountDisabledException extends ForbiddenException {
  constructor() {
    super({
      statusCode: 403,
      error: 'ACCOUNT_DISABLED',
      message: 'Your account has been disabled. Please contact support.',
    });
  }
}


export class InvalidRefreshTokenException extends UnauthorizedException {
  constructor() {
    super({
      statusCode: 401,
      error: 'INVALID_REFRESH_TOKEN',
      message: 'Refresh token is invalid or has expired.',
    });
  }
}

export class MissingRefreshTokenException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'MISSING_REFRESH_TOKEN',
      message: 'Refresh token is required.',
    });
  }
}


export class UserNotFoundException extends NotFoundException {
  constructor() {
    super({
      statusCode: 404,
      error: 'USER_NOT_FOUND',
      message: 'User not found.',
    });
  }
}


export class WrongCurrentPasswordException extends UnauthorizedException {
  constructor() {
    super({
      statusCode: 401,
      error: 'WRONG_CURRENT_PASSWORD',
      message: 'Current password is incorrect.',
    });
  }
}

export class SamePasswordException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'SAME_PASSWORD',
      message: 'New password must be different from your current password.',
    });
  }
}