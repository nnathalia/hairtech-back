import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AuthController } from './auth.controller';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';

/**
 * Each handler of /auth with its route and whether it is public. Guards against decorators
 * ending up on the wrong method (it happened once: change-password became public and
 * first-access lost its route).
 */
describe('AuthController routes', () => {
  const route = (handler: keyof AuthController) => {
    const fn = AuthController.prototype[handler] as unknown as object;
    return {
      method: Reflect.getMetadata(METHOD_METADATA, fn) as RequestMethod,
      path: Reflect.getMetadata(PATH_METADATA, fn) as string,
      isPublic: Reflect.getMetadata(IS_PUBLIC_KEY, fn) === true,
    };
  };

  it.each<[keyof AuthController, RequestMethod, string, boolean]>([
    ['login', RequestMethod.POST, 'login', true],
    ['me', RequestMethod.GET, 'me', false],
    ['logout', RequestMethod.POST, 'logout', false],
    ['changePassword', RequestMethod.POST, 'change-password', false],
    ['firstAccess', RequestMethod.POST, 'first-access', true],
    ['forgotPassword', RequestMethod.POST, 'forgot-password', true],
    ['resetPassword', RequestMethod.POST, 'reset-password', true],
  ])('%s is %s /auth/%s (public: %s)', (handler, method, path, isPublic) => {
    expect(route(handler)).toEqual({ method, path, isPublic });
  });
});
