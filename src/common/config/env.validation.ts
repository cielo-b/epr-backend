/** Refuses to start with missing or weak secrets instead of running insecurely. */
export function validateEnv(config: Record<string, any>) {
  const errors: string[] = [];
  if (!config.DATABASE_URL) errors.push('DATABASE_URL is required');
  if (!config.JWT_SECRET || String(config.JWT_SECRET).length < 32) errors.push('JWT_SECRET must be set and at least 32 characters');
  if (config.SUPERADMIN_CREATION_KEY && String(config.SUPERADMIN_CREATION_KEY).length < 24) {
    errors.push('SUPERADMIN_CREATION_KEY must be at least 24 characters (or unset once the first admin exists)');
  }
  if (errors.length) throw new Error(`Invalid environment:\n - ${errors.join('\n - ')}`);
  return config;
}
