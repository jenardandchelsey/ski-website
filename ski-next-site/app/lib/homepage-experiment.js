export const HOME_COOKIE = 'ski_home_v1';
export const HOME_EXPERIMENT = 'homepage_v1';
export const HOME_MAX_AGE = 60 * 60 * 24 * 180;

export function validHomeVariant(value) {
  return value === 'current' || value === 'immersive' ? value : '';
}

export function chooseHomeVariant(existing, random) {
  return validHomeVariant(existing) || (random < 0.5 ? 'current' : 'immersive');
}

export function readHomeVariant(cookieHeader = '') {
  const pair = cookieHeader.split(';').map(value => value.trim()).find(value => value.startsWith(`${HOME_COOKIE}=`));
  return validHomeVariant(pair?.slice(HOME_COOKIE.length + 1));
}
