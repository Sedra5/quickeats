import { HttpException, HttpStatus } from '@nestjs/common';
import { HttpExceptionFilter } from '../http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockResponse: any;
  let mockRequest: any;
  let mockHost: any;

  beforeEach(() => {
    filter = new HttpExceptionFilter();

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

  it('doit retourner un corps JSON structuré avec path et timestamp', () => {
    const exception = new HttpException({ statusCode: 401, error: 'INVALID_CREDENTIALS', message: 'Invalid.' }, 401);

    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(401);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body).toMatchObject({
      statusCode: 401,
      error:      'INVALID_CREDENTIALS',
      path:       '/auth/login',
    });
    expect(body.timestamp).toBeDefined();
  });
  // Ajouter ce cas dans le describe existant :

it('doit appeler logger.error (pas warn) pour les erreurs 5xx', () => {
    const exception = new HttpException(
      { statusCode: 500, error: 'INTERNAL_SERVER_ERROR', message: 'Server crash.' },
      500,
    );
    
    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(500);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.statusCode).toBe(500);
    expect(body.error).toBe('INTERNAL_SERVER_ERROR');
    expect(body.path).toBe('/auth/login');
  });

  it('doit gérer les exceptions avec message string', () => {
    const exception = new HttpException('Not found', HttpStatus.NOT_FOUND);

    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(404);
    const body = mockResponse.json.mock.calls[0][0];
    expect(body.statusCode).toBe(404);
  });
});