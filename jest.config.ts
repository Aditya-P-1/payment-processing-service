import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testMatch: ['**/test/unit/**/*.spec.ts'],
  transform: {
    '^.+\.(t|j)s$': ['ts-jest', { tsconfig: 'tsconfig.spec.json' }],
    '^.+\.js$': 'ts-jest',
  },
  transformIgnorePatterns: ['/node_modules/(?!uuid)'],
  collectCoverageFrom: ['src/**/*.ts'],
  coverageDirectory: 'coverage',
  testEnvironment: 'node',
};

export default config;
