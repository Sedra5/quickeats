import { HttpStatus } from '@nestjs/common';
import { AllExceptionsFilter } from '../all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let mockResponse: any;
  let mockRequest: any;
  let mockHost: any;

  beforeEach(() => {
    filter = new AllExceptionsFilter();

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json:   jest.fn(),
    };
    mockRequest = { url: '/auth/login', method: 'POST' };
    mockHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest:  () => mockRequest,
      }),
    };
  });

  it('doit toujours retourner HTTP 500', () => {
    filter.catch(new Error('crash'), mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
  });

  it('doit retourner statusCode 500 et error INTERNAL_SERVER_ERROR', () => {
    filter.catch(new Error('oops'), mockHost);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.statusCode).toBe(500);
    expect(body.error).toBe('INTERNAL_SERVER_ERROR');
  });

  it('doit inclure path et timestamp dans la réponse', () => {
    filter.catch(new Error('oops'), mockHost);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.path).toBe('/auth/login');
    expect(body.timestamp).toBeDefined();
    expect(new Date(body.timestamp).getTime()).not.toBeNaN();
  });

  it('doit exposer le message réel en mode development', () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    filter.catch(new Error('DB connection refused'), mockHost);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.message).toContain('DB connection refused');

    process.env.NODE_ENV = original;
  });

  it('doit masquer le message en production (ne pas leaker les détails)', () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    filter.catch(new Error('Secret internal error'), mockHost);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.message).not.toContain('Secret internal error');
    expect(body.message).toContain('unexpected error');

    process.env.NODE_ENV = original;
  });

  it('doit gérer une exception non-Error (string)', () => {
    filter.catch('string thrown as error', mockHost);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.statusCode).toBe(500);
  });

  it('doit gérer une exception non-Error (objet)', () => {
    filter.catch({ code: 'ECONNREFUSED' }, mockHost);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.statusCode).toBe(500);
  });

  it('doit gérer une exception null', () => {
    expect(() => filter.catch(null, mockHost)).not.toThrow();
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });
});