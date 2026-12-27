export type AppBuildTarget = 'web' | 'android' | 'ios' | 'itch';

export const APP_TARGET: AppBuildTarget =
  typeof __APP_TARGET__ !== 'undefined' ? __APP_TARGET__ : 'web';

export const IS_WEB_BUILD: boolean =
  typeof __IS_WEB_BUILD__ !== 'undefined' ? __IS_WEB_BUILD__ : APP_TARGET === 'web';
