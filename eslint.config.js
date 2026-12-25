import tseslint from 'typescript-eslint';

const databaseClients = ['pg', 'redis', '@prisma/client'];

function boundaries(files, paths, folders) {
  return {
    files,
    rules: {
      'no-restricted-imports': ['error', {
        paths,
        patterns: folders.map(folder => ({
          group: [`**/${folder}/**`],
          message: `Keep ${folder} dependencies outside this layer.`,
        })),
      }],
    },
  };
}

export default tseslint.config(
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  boundaries(['src/routes/**/*.ts'], databaseClients, ['infrastructure', 'import']),
  boundaries(['src/services/**/*.ts'], ['pg', 'redis', 'fastify', { name: '@prisma/client', allowTypeImports: true }], ['routes', 'infrastructure']),
  boundaries(
    ['src/helpers/**/*.ts'],
    [...databaseClients, 'fastify'],
    ['routes', 'services', 'infrastructure'],
  ),
  boundaries(['src/plugins/**/*.ts'], [], ['routes', 'controllers', 'services', 'helpers']),
  boundaries(['src/{schemas,utils}/**/*.ts'], [...databaseClients, 'fastify', 'csv-parse/sync'],
    ['routes', 'services', 'infrastructure', 'import', 'plugins']),
);
