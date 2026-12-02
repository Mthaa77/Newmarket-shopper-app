export const holdMinutes = 10;
export const maxPasses = 5000;
export const passCode = value => typeof value === 'string' && /^[A-F0-9]{12}$/.test(value);
export const formatPass = code => code.match(/.{4}/g).join('-');
export const readPassCode = value => value.trim().toUpperCase().replace(/[\s-]/g, '');
